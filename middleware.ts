import {
  detectBotUserAgent,
  isSocialPreviewFetcher,
} from './src/server/botGuard';

/**
 * Vercel Routing Middleware (Edge) — runs before serving pages, assets, or API routes.
 * Blocks scrapers, headless browsers, CLI HTTP clients, and search/AI crawlers with HTTP 403,
 * while allowing read-only social link-preview fetchers on GET requests.
 */
export default function middleware(request: Request): Response | undefined {
  const url = new URL(request.url);

  if (url.pathname === '/robots.txt' || url.pathname === '/og-preview.jpg') {
    return undefined;
  }

  const ua = request.headers.get('user-agent');
  if (request.method === 'GET' && isSocialPreviewFetcher(ua)) {
    return undefined;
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

  return undefined;
}

export const config = {
  matcher: ['/((?!robots\\.txt|og-preview\\.jpg).*)'],
};
