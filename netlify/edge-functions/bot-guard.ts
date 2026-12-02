import { detectBotUserAgent } from '../../src/server/botGuard.ts';

interface NetlifyEdgeContext {
  next: () => Promise<Response>;
}

/**
 * Netlify Edge Function — blocks scrapers, headless browsers, CLI clients, and crawlers
 * before serving HTML, assets, or API endpoints.
 */
export default async function handler(
  request: Request,
  context: NetlifyEdgeContext
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/robots.txt') {
    return context.next();
  }

  const ua = request.headers.get('user-agent');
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
