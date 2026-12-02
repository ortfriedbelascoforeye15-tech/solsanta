import {
  isOfficialReferralCode,
  normalizeReferralCode,
} from '../utils/giveawayLogic';

export interface ClientDeviceHints {
  model?: string;
  platform?: string;
  platformVersion?: string;
  mobile?: boolean;
  userAgent?: string;
}

export interface GiveawayNotifyPayload {
  type?: 'visit' | 'submit';
  domain?: string;
  path?: string;
  referrer?: string;
  prizeName?: string;
  prizeSol?: string;
  ticketId?: string;
  ticketWeight?: number;
  displayName?: string;
  email?: string;
  solanaAddress?: string;
  xHandle?: string;
  referralCode?: string;
  clientHints?: ClientDeviceHints;
  antiBot?: {
    honeypot?: string;
    dwellMs?: number;
    webdriver?: boolean;
  };
}

export interface ParsedDeviceInfo {
  deviceType: 'Mobile' | 'Tablet' | 'Desktop';
  os: string;
  model: string;
  browser: string;
}

export interface GeoInfo {
  ip: string;
  country: string;
  countryCode: string;
  flag: string;
  region: string;
  city: string;
}

/**
 * Converts a 2-letter ISO 3166-1 alpha-2 country code (e.g. "US") into its flag emoji ("🇺🇸").
 */
export function countryCodeToFlag(countryCode: string): string {
  const clean = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌍';
  const codePoints = [...clean].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65);
  return String.fromCodePoint(...codePoints);
}

/**
 * Only the 10 official tracked referral codes are reported to Telegram.
 * User-generated referral codes still work on-site, but return null here.
 */
export function getTrackedReferralForReport(code?: string): string | null {
  if (!code) return null;
  const norm = normalizeReferralCode(code);
  return isOfficialReferralCode(norm) ? norm : null;
}

/**
 * Parses User-Agent + optional Client Hints (Sec-CH-UA / navigator.userAgentData)
 * into device type, OS (iOS / Android / Windows / macOS / Linux), device model, and browser.
 */
export function parseDeviceInfo(
  ua: string,
  hints?: ClientDeviceHints
): ParsedDeviceInfo {
  const s = ua || '';
  const hintModel = hints?.model?.trim();
  const hintPlatform = hints?.platform?.trim();
  const hintPlatformVersion = hints?.platformVersion?.trim();

  // 1. OS & Device Model
  let os = 'Unknown OS';
  let model = hintModel || 'Desktop / Unknown';
  let deviceType: ParsedDeviceInfo['deviceType'] = hints?.mobile ? 'Mobile' : 'Desktop';

  if (/iPhone/i.test(s)) {
    deviceType = 'Mobile';
    const ver = s.match(/OS (\d+[_.\d]*)/i)?.[1]?.replace(/_/g, '.');
    os = ver ? `iOS ${ver}` : 'iOS';
    model = hintModel || 'Apple iPhone';
  } else if (/iPad/i.test(s) || (/Macintosh/i.test(s) && /Mobile/i.test(s))) {
    deviceType = 'Tablet';
    const ver = s.match(/OS (\d+[_.\d]*)/i)?.[1]?.replace(/_/g, '.');
    os = ver ? `iPadOS ${ver}` : 'iPadOS';
    model = hintModel || 'Apple iPad';
  } else if (/Android/i.test(s)) {
    const isMobile = /Mobile/i.test(s) || hints?.mobile === true;
    deviceType = isMobile ? 'Mobile' : 'Tablet';
    const ver = s.match(/Android\s+([0-9.]+)/i)?.[1];
    os = ver ? `Android ${ver}` : 'Android';
    if (hintModel) {
      model = hintModel;
    } else {
      // Standard Android UA format: "Android 14; SM-S928B Build/..." or "Android 14; Pixel 8 Pro)"
      const modelMatch = s.match(/Android\s+[0-9.]+;\s*(?:[^;)]+;\s*)?([^;)]+?)(?:\s+Build\/|\))/i);
      const extracted = modelMatch?.[1]?.trim();
      model = extracted && extracted !== 'K' ? extracted : 'Android Device';
    }
  } else if (/Windows NT/i.test(s) || hintPlatform === 'Windows') {
    deviceType = 'Desktop';
    const nt = s.match(/Windows NT ([0-9.]+)/i)?.[1];
    if (nt === '10.0') {
      const majorVer = Number(hintPlatformVersion?.split('.')[0] || 0);
      os = majorVer >= 13 ? 'Windows 11' : 'Windows 10/11';
    } else {
      os = nt ? `Windows NT ${nt}` : 'Windows';
    }
    model = hintModel || 'Windows PC';
  } else if (/Mac OS X|Macintosh/i.test(s) || hintPlatform === 'macOS') {
    deviceType = 'Desktop';
    const ver = s.match(/Mac OS X ([0-9_]+)/i)?.[1]?.replace(/_/g, '.');
    os = ver ? `macOS ${ver}` : 'macOS';
    model = hintModel || 'Apple Mac';
  } else if (/Linux/i.test(s) || hintPlatform === 'Linux') {
    deviceType = 'Desktop';
    os = 'Linux';
    model = hintModel || 'Linux PC';
  }

  // 2. Browser detection (order matters — Edge, Opera, Samsung, CriOS, Chrome, Firefox, Safari)
  let browser = 'Unknown Browser';
  const edg = s.match(/Edg(?:A|iOS)?\/([0-9.]+)/i);
  const opr = s.match(/(?:OPR|Opera)\/([0-9.]+)/i);
  const samsung = s.match(/SamsungBrowser\/([0-9.]+)/i);
  const crios = s.match(/CriOS\/([0-9.]+)/i);
  const fxios = s.match(/FxiOS\/([0-9.]+)/i);
  const firefox = s.match(/Firefox\/([0-9.]+)/i);
  const chrome = s.match(/Chrome\/([0-9.]+)/i);
  const safari = s.match(/Version\/([0-9.]+).*Safari/i);

  if (edg) {
    browser = `Edge ${edg[1].split('.')[0]}`;
  } else if (opr) {
    browser = `Opera ${opr[1].split('.')[0]}`;
  } else if (samsung) {
    browser = `Samsung Internet ${samsung[1].split('.')[0]}`;
  } else if (crios) {
    browser = `Chrome (iOS) ${crios[1].split('.')[0]}`;
  } else if (fxios) {
    browser = `Firefox (iOS) ${fxios[1].split('.')[0]}`;
  } else if (firefox) {
    browser = `Firefox ${firefox[1].split('.')[0]}`;
  } else if (chrome) {
    browser = `Chrome ${chrome[1].split('.')[0]}`;
  } else if (safari) {
    browser = `Safari ${safari[1].split('.')[0]}`;
  } else if (/Safari/i.test(s)) {
    browser = 'Safari';
  }

  return { deviceType, os, model, browser };
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/, '').trim();
  return (
    !clean ||
    clean === '::1' ||
    clean === '127.0.0.1' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)
  );
}

export async function lookupIpGeo(
  rawIp: string,
  options?: { allowSelfLookup?: boolean }
): Promise<GeoInfo> {
  const cleanIp = rawIp.split(',')[0].replace(/^::ffff:/, '').trim();
  const isLocal = isPrivateOrLoopbackIp(cleanIp);

  // On cloud servers (Netlify/Vercel), NEVER fall back to an IP-less lookup because that
  // resolves the server's own AWS data center (e.g. Frankfurt, Germany) instead of the visitor!
  if (isLocal && !options?.allowSelfLookup) {
    return {
      ip: cleanIp || 'Unknown',
      country: 'Unknown',
      countryCode: '',
      flag: '🌍',
      region: '',
      city: '',
    };
  }

  const fetchWithTimeout = async (url: string, ms = 3000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  };

  // Primary: ipwho.is (HTTPS, accurate global & African ISP routing, no API key)
  try {
    const primaryUrl = isLocal
      ? 'https://ipwho.is/'
      : `https://ipwho.is/${encodeURIComponent(cleanIp)}`;
    const res = await fetchWithTimeout(primaryUrl, 3000);
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        ip?: string;
        country?: string;
        country_code?: string;
        region?: string;
        city?: string;
      };
      if (data.success && data.country_code) {
        return {
          ip: data.ip || cleanIp || 'Unknown',
          country: data.country || 'Unknown',
          countryCode: data.country_code,
          flag: countryCodeToFlag(data.country_code),
          region: data.region || '',
          city: data.city || '',
        };
      }
    }
  } catch {
    // Try secondary provider
  }

  // Secondary fallback: ipapi.co (HTTPS)
  try {
    const fallbackUrl = isLocal
      ? 'https://ipapi.co/json/'
      : `https://ipapi.co/${encodeURIComponent(cleanIp)}/json/`;
    const res = await fetchWithTimeout(fallbackUrl, 3000);
    if (res.ok) {
      const data = (await res.json()) as {
        error?: boolean;
        ip?: string;
        country_name?: string;
        country_code?: string;
        region?: string;
        city?: string;
      };
      if (!data.error && data.country_code) {
        return {
          ip: data.ip || cleanIp || 'Unknown',
          country: data.country_name || 'Unknown',
          countryCode: data.country_code,
          flag: countryCodeToFlag(data.country_code),
          region: data.region || '',
          city: data.city || '',
        };
      }
    }
  } catch {
    // Graceful fallback
  }

  return {
    ip: cleanIp || 'Unknown',
    country: 'Unknown',
    countryCode: '',
    flag: '🌍',
    region: '',
    city: '',
  };
}

export function formatTelegramReport(params: {
  domain: string;
  payload: GiveawayNotifyPayload;
  geo: GeoInfo;
  device: ParsedDeviceInfo;
}): string {
  const { domain, payload, geo, device } = params;
  const trackedRef = getTrackedReferralForReport(payload.referralCode);
  const locationParts = [geo.city, geo.region].filter(Boolean).join(', ');
  const countryDisplay = locationParts
    ? `${geo.flag} ${geo.country} (${locationParts})`
    : `${geo.flag} ${geo.country}`;

  if (payload.type === 'visit') {
    const visitLines = [
      '👀 New Site Visit',
      `🌐 Domain: ${domain}`,
    ];
    if (payload.path && payload.path !== '/') {
      visitLines.push(`📄 Page: ${payload.path}`);
    }
    if (payload.referrer?.trim()) {
      visitLines.push(`↩️ From: ${payload.referrer.trim()}`);
    }
    visitLines.push(
      `🔗 Referral: ${trackedRef ? `${trackedRef} (Official Tracked)` : 'None'}`,
      `📍 Location: ${countryDisplay}`,
      `🛰 IP: ${geo.ip}`,
      `📱 Device: ${device.deviceType} · ${device.os} (${device.model})`,
      `🧭 Browser: ${device.browser}`
    );
    return visitLines.join('\n');
  }

  const weight = payload.ticketWeight ?? 1;
  const ticketLabel = `${payload.ticketId || 'N/A'} (${weight} ${
    weight === 1 ? 'ticket' : 'tickets'
  })`;

  const lines = [
    '🎄 New Giveaway Entry',
    `🌐 Domain: ${domain}`,
    `🎁 Prize: ${payload.prizeName || 'Unknown'} (${payload.prizeSol || ''})`,
    `🎫 Ticket: ${ticketLabel}`,
    `👤 Name: ${payload.displayName || 'Unknown'}`,
    `📧 Email: ${payload.email || 'Unknown'}`,
    `💳 Solana: ${payload.solanaAddress || 'Unknown'}`,
  ];

  if (payload.xHandle?.trim()) {
    lines.push(`𝕏 Handle: ${payload.xHandle.trim()}`);
  }

  lines.push(
    `🔗 Referral: ${trackedRef ? `${trackedRef} (Official Tracked)` : 'None'}`,
    `📍 Location: ${countryDisplay}`,
    `🛰 IP: ${geo.ip}`,
    `📱 Device: ${device.deviceType} · ${device.os} (${device.model})`,
    `🧭 Browser: ${device.browser}`
  );

  return lines.join('\n');
}

export async function sendTelegramReport(params: {
  botToken: string;
  chatId: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { botToken, chatId, text } = params;
  if (!botToken || !chatId) {
    return { ok: false, error: 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID' };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: true,
        }),
      }
    );

    const body = (await res.json()) as { ok?: boolean; description?: string };
    if (!res.ok || !body.ok) {
      return { ok: false, error: body.description || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error sending to Telegram',
    };
  }
}
