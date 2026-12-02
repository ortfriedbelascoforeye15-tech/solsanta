import {
  checkRateLimit,
  checkSubmissionHumanity,
  detectBotUserAgent,
} from '../../src/server/botGuard';
import {
  countryCodeToFlag,
  formatTelegramReport,
  lookupIpGeo,
  parseDeviceInfo,
  sendTelegramReport,
  type GeoInfo,
  type GiveawayNotifyPayload,
} from '../../src/server/telegramNotify';

interface NetlifyFunctionContext {
  ip?: string;
  geo?: {
    city?: string;
    country?: {
      code?: string;
      name?: string;
    };
    subdivision?: {
      code?: string;
      name?: string;
    };
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(
  req: Request,
  context?: NetlifyFunctionContext
): Promise<Response> {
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

    // Netlify Functions v2 passes the real visitor IP in context.ip and x-nf-client-connection-ip
    const rawIp =
      context?.ip ||
      req.headers.get('x-nf-client-connection-ip') ||
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for') ||
      req.headers.get('client-ip') ||
      '';
    const visitorIp = rawIp.split(',')[0].replace(/^::ffff:/, '').trim();

    const rateKey = `${isVisit ? 'visit' : 'submit'}:${visitorIp || 'unknown'}`;
    const rate = checkRateLimit(rateKey, Date.now(), isVisit ? 10 : 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      return jsonResponse({ ok: false, error: 'Too many requests' }, 429);
    }

    const hostHeader =
      req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
    const domain = payload.domain?.trim() || hostHeader || 'solsantaclaus.netlify.app';

    const chModel = (req.headers.get('sec-ch-ua-model') || '').replace(/^"|"$/g, '');
    const chPlatform = (req.headers.get('sec-ch-ua-platform') || '').replace(/^"|"$/g, '');

    // Prefer Netlify's native edge geolocation (accurate visitor country/city, never server DC)
    let geo: GeoInfo;
    if (context?.geo?.country?.code) {
      const cc = context.geo.country.code.toUpperCase();
      geo = {
        ip: visitorIp || 'Unknown',
        country: context.geo.country.name || cc,
        countryCode: cc,
        flag: countryCodeToFlag(cc),
        region: context.geo.subdivision?.name || '',
        city: context.geo.city || '',
      };
    } else {
      // Fall back to HTTPS IP geolocation using ONLY the visitor's real IP (never server self-IP)
      geo = await lookupIpGeo(visitorIp, { allowSelfLookup: false });
    }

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
