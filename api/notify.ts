import type { IncomingMessage, ServerResponse } from 'http';
import {
  checkRateLimit,
  checkSubmissionHumanity,
  detectBotUserAgent,
} from '../src/server/botGuard';
import {
  formatTelegramReport,
  lookupIpGeo,
  parseDeviceInfo,
  sendTelegramReport,
  type GiveawayNotifyPayload,
} from '../src/server/telegramNotify';

interface ServerlessReq extends IncomingMessage {
  body?: GiveawayNotifyPayload | string;
}

export default async function handler(req: ServerlessReq, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  try {
    const payload: GiveawayNotifyPayload =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as GiveawayNotifyPayload)
        : (req.body as GiveawayNotifyPayload);

    const isVisit = payload?.type === 'visit';

    if (!isVisit && (!payload?.solanaAddress || !payload?.ticketId)) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, error: 'Missing required fields' }));
      return;
    }

    const forwardedHost = req.headers['x-forwarded-host'];
    const hostHeader = Array.isArray(forwardedHost)
      ? forwardedHost[0]
      : forwardedHost || req.headers.host || '';
    const domain = payload.domain?.trim() || hostHeader || 'solsanta.app';

    const cfIp = req.headers['cf-connecting-ip'];
    const forwardedFor = req.headers['x-forwarded-for'];
    const rawIp =
      (Array.isArray(cfIp) ? cfIp[0] : cfIp) ||
      (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor) ||
      req.socket?.remoteAddress ||
      '';

    const ua =
      (req.headers['user-agent'] as string | undefined) ||
      payload.clientHints?.userAgent ||
      '';

    // 1. Block known bots, scrapers, headless browsers, and CLI tools
    const uaCheck = detectBotUserAgent(ua);
    if (uaCheck.blocked) {
      res.statusCode = 403;
      res.end(JSON.stringify({ ok: false, error: 'Forbidden' }));
      return;
    }

    // 2. Honeypot, webdriver, and human dwell-time check
    const humanityCheck = checkSubmissionHumanity({
      honeypot: payload.antiBot?.honeypot,
      dwellMs: isVisit ? undefined : payload.antiBot?.dwellMs,
      webdriver: payload.antiBot?.webdriver,
    });
    if (humanityCheck.blocked) {
      // Silently drop bot submissions without alerting Telegram
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    // 3. Per-IP sliding-window rate limit (separate buckets for visit vs submit)
    const rateKey = `${isVisit ? 'visit' : 'submit'}:${rawIp.split(',')[0].trim() || 'unknown'}`;
    const rate = checkRateLimit(rateKey, Date.now(), isVisit ? 10 : 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      res.statusCode = 429;
      res.end(JSON.stringify({ ok: false, error: 'Too many requests' }));
      return;
    }

    const chModel = (req.headers['sec-ch-ua-model'] as string | undefined)?.replace(
      /^"|"$/g,
      ''
    );
    const chPlatform = (req.headers['sec-ch-ua-platform'] as string | undefined)?.replace(
      /^"|"$/g,
      ''
    );

    const geo = await lookupIpGeo(rawIp);
    const device = parseDeviceInfo(ua, {
      ...payload.clientHints,
      model: payload.clientHints?.model || chModel,
      platform: payload.clientHints?.platform || chPlatform,
    });

    const text = formatTelegramReport({ domain, payload, geo, device });
    const result = await sendTelegramReport({
      botToken: process.env.TELEGRAM_BOT_TOKEN || '',
      chatId: process.env.TELEGRAM_CHAT_ID || '',
      text,
    });

    res.statusCode = result.ok ? 200 : 502;
    res.end(JSON.stringify(result));
  } catch (err) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Server error',
      })
    );
  }
}
