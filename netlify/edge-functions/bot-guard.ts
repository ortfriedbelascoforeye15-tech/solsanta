import {
  detectBotUserAgent,
  isSocialPreviewFetcher,
} from '../../src/server/botGuard.ts';

interface NetlifyEdgeContext {
  next: () => Promise<Response>;
}

/**
 * Netlify Edge Function — blocks scrapers, headless browsers, CLI clients, and crawlers
 * while allowing read-only social link-preview fetchers (Telegram, WhatsApp, X, Discord)
 * to load Open Graph preview cards.
 */
export default async function handler(
  request: Request,
  context: NetlifyEdgeContext
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/robots.txt' || url.pathname === '/og-preview.jpg') {
    return context.next();
  }

  const ua = request.headers.get('user-agent');
  if (request.method === 'GET' && isSocialPreviewFetcher(ua)) {
    return context.next();
  }

  const check = detectBotUserAgent(ua);
  const secChUa = request.headers.get('sec-ch-ua') || '';
  const isHeadlessHint = /HeadlessChrome/i.test(secChUa);

  if (check.blocked || isHeadlessHint) {
    return new Response('Access Denied', {
      status: 403,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      },
    });
  }

  return context.next();
}
