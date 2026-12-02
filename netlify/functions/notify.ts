import {
  checkRateLimit,
  checkSubmissionHumanity,
  detectBotUserAgent,
} from '../../src/server/botGuard';
import {
  formatTelegramReport,
  lookupIpGeo,
  parseDeviceInfo,
  sendTelegramReport,
  type GiveawayNotifyPayload,
} from '../../src/server/telegramNotify';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  try {
    const payload = (await req.json()) as GiveawayNotifyPayload;
    const isVisit = payload?.type === 'visit';

    if (!isVisit && (!payload?.solanaAddress || !payload?.ticketId)) {
      return jsonResponse({ ok: false, error: 'Missing required fields' }, 400);
    }

    const ua = req.headers.get('user-agent') || payload.clientHints?.userAgent || '';
    const uaCheck = detectBotUserAgent(ua);
    if (uaCheck.blocked) {
      return jsonResponse({ ok: false, error: 'Forbidden' }, 403);
    }

    const humanityCheck = checkSubmissionHumanity({
      honeypot: payload.antiBot?.honeypot,
      dwellMs: isVisit ? undefined : payload.antiBot?.dwellMs,
      webdriver: payload.antiBot?.webdriver,
    });
    if (humanityCheck.blocked) {
      return jsonResponse({ ok: true }, 200);
    }

    const rawIp =
      req.headers.get('x-nf-client-connection-ip') ||
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for') ||
      '';

    const rateKey = `${isVisit ? 'visit' : 'submit'}:${rawIp.split(',')[0].trim() || 'unknown'}`;
    const rate = checkRateLimit(rateKey, Date.now(), isVisit ? 10 : 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      return jsonResponse({ ok: false, error: 'Too many requests' }, 429);
    }

    const hostHeader =
      req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
    const domain = payload.domain?.trim() || hostHeader || 'solsantaclaus.netlify.app';

    const chModel = (req.headers.get('sec-ch-ua-model') || '').replace(/^"|"$/g, '');
    const chPlatform = (req.headers.get('sec-ch-ua-platform') || '').replace(/^"|"$/g, '');

    const geo = await lookupIpGeo(rawIp);
    const device = parseDeviceInfo(ua, {
      ...payload.clientHints,
      model: payload.clientHints?.model || chModel || undefined,
      platform: payload.clientHints?.platform || chPlatform || undefined,
    });

    const text = formatTelegramReport({ domain, payload, geo, device });
    const result = await sendTelegramReport({
      botToken: process.env.TELEGRAM_BOT_TOKEN || '',
      chatId: process.env.TELEGRAM_CHAT_ID || '',
      text,
    });

    return jsonResponse(result, result.ok ? 200 : 502);
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Server error',
      },
      500
    );
  }
}
