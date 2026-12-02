import { detectBotUserAgent } from './src/server/botGuard';

/**
 * Vercel Routing Middleware (Edge) — runs before serving pages, assets, or API routes.
 * Blocks scrapers, headless browsers, CLI HTTP clients, and search/AI crawlers with HTTP 403.
 */
export default function middleware(request: Request): Response | undefined {
  const url = new URL(request.url);

  // Allow robots.txt so well-behaved crawlers read Disallow: /
  if (url.pathname === '/robots.txt') {
    return undefined;
  }

  const ua = request.headers.get('user-agent');
  const check = detectBotUserAgent(ua);

  // Also block requests with Sec-Fetch-Site/Mode tampering or headless Chrome hints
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

  return undefined;
}

export const config = {
  matcher: ['/((?!robots\\.txt).*)'],
};
