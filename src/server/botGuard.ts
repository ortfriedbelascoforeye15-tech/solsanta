/**
 * Pure anti-bot, anti-scraper, honeypot, and sliding-window rate-limiter module.
 * Shared by Vercel Edge Middleware, /api/notify serverless function, and Vite dev middleware.
 */

const BLOCKED_BOT_PATTERNS: RegExp[] = [
  // Headless & browser automation frameworks
  /HeadlessChrome/i,
  /PhantomJS/i,
  /Puppeteer/i,
  /Playwright/i,
  /Selenium/i,
  /WebDriver/i,
  /SlimerJS/i,
  /CasperJS/i,
  /Nightmare/i,
  /Cypress/i,

  // CLI & scripting HTTP libraries / scrapers
  /\bcurl\b/i,
  /\bwget\b/i,
  /python-requests/i,
  /python-urllib/i,
  /\bhttpx\b/i,
  /\baiohttp\b/i,
  /\bscrapy\b/i,
  /Go-http-client/i,
  /Java\/\d/i,
  /Apache-HttpClient/i,
  /okhttp/i,
  /\baxios\b/i,
  /node-fetch/i,
  /\bundici\b/i,
  /libwww-perl/i,
  /Mechanize/i,
  /HTTrack/i,
  /PostmanRuntime/i,
  /Insomnia/i,
  /PowerShell/i,

  // Search crawlers, SEO scrapers & AI harvesters
  /GPTBot/i,
  /ChatGPT-User/i,
  /OAI-SearchBot/i,
  /CCBot/i,
  /ClaudeBot/i,
  /anthropic-ai/i,
  /Google-Extended/i,
  /Googlebot/i,
  /Bingbot/i,
  /Slurp/i,
  /DuckDuckBot/i,
  /Baiduspider/i,
  /YandexBot/i,
  /Sogou/i,
  /Bytespider/i,
  /PetalBot/i,
  /AhrefsBot/i,
  /SemrushBot/i,
  /MJ12bot/i,
  /DotBot/i,
  /BLEXBot/i,
  /DataForSeoBot/i,
  /ZoominfoBot/i,
  /SeznamBot/i,
  /Screaming Frog/i,
  /SiteAuditBot/i,
  /Archive\.org_bot/i,
  /ia_archiver/i,
  /crawler/i,
  /spider/i,
  /scraper/i,
];

export interface BotCheckResult {
  blocked: boolean;
  reason?: string;
}

const SOCIAL_PREVIEW_PATTERNS: RegExp[] = [
  /TelegramBot/i,
  /WhatsApp/i,
  /Twitterbot/i,
  /Discordbot/i,
  /facebookexternalhit/i,
  /Facebot/i,
  /Slackbot/i,
  /LinkedInBot/i,
  /iMessage/i,
];

/**
 * Identifies read-only social link-preview fetchers (Telegram, WhatsApp, X, Discord, iMessage)
 * so OG preview cards render when sharing links, while still blocking them from POST /api/notify.
 */
export function isSocialPreviewFetcher(userAgent?: string | null): boolean {
  const ua = (userAgent || '').trim();
  if (!ua) return false;
  return SOCIAL_PREVIEW_PATTERNS.some((p) => p.test(ua));
}

export function detectBotUserAgent(userAgent?: string | null): BotCheckResult {
  const ua = (userAgent || '').trim();
  if (!ua || ua.length < 16) {
    return { blocked: true, reason: 'missing_or_short_user_agent' };
  }

  for (const pattern of BLOCKED_BOT_PATTERNS) {
    if (pattern.test(ua)) {
      return { blocked: true, reason: `blocked_ua:${pattern.source}` };
    }
  }

  // Real modern browsers always include Mozilla/5.0 or Opera/
  if (!/^(Mozilla\/5\.0|Opera\/)/i.test(ua)) {
    return { blocked: true, reason: 'non_browser_user_agent' };
  }

  return { blocked: false };
}

export function checkSubmissionHumanity(params: {
  honeypot?: string;
  dwellMs?: number;
  webdriver?: boolean;
  minDwellMs?: number;
}): BotCheckResult {
  if (params.honeypot && params.honeypot.trim().length > 0) {
    return { blocked: true, reason: 'honeypot_filled' };
  }
  if (params.webdriver === true) {
    return { blocked: true, reason: 'webdriver_detected' };
  }
  const minDwell = params.minDwellMs ?? 1500;
  if (typeof params.dwellMs === 'number' && params.dwellMs < minDwell) {
    return { blocked: true, reason: 'submitted_too_fast' };
  }
  return { blocked: false };
}

// Sliding-window in-memory IP rate limiter for /api/notify
const rateBucket = new Map<string, number[]>();

export function checkRateLimit(
  ipKey: string,
  nowMs = Date.now(),
  maxRequests = 5,
  windowMs = 10 * 60 * 1000
): { allowed: boolean; remaining: number } {
  const key = ipKey.trim() || 'unknown';
  const cutoff = nowMs - windowMs;
  const timestamps = (rateBucket.get(key) || []).filter((ts) => ts > cutoff);

  if (timestamps.length >= maxRequests) {
    rateBucket.set(key, timestamps);
    return { allowed: false, remaining: 0 };
  }

  timestamps.push(nowMs);
  rateBucket.set(key, timestamps);

  // Prevent unbounded memory growth in long-lived servers
  if (rateBucket.size > 2000) {
    for (const [k, list] of rateBucket.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) rateBucket.delete(k);
      else rateBucket.set(k, fresh);
    }
  }

  return { allowed: true, remaining: Math.max(0, maxRequests - timestamps.length) };
}

export function resetRateLimiterForTests(): void {
  rateBucket.clear();
}
