import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import fs from 'fs';
import type { IncomingMessage, ServerResponse } from 'http';
import path from 'path';
import { defineConfig } from 'vite';
import {
  checkRateLimit,
  checkSubmissionHumanity,
  detectBotUserAgent,
} from './src/server/botGuard';
import {
  formatTelegramReport,
  lookupIpGeo,
  parseDeviceInfo,
  sendTelegramReport,
  type GiveawayNotifyPayload,
} from './src/server/telegramNotify';

dotenv.config();

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'solsanta-telegram-notify-api',
        configureServer(server) {
          server.middlewares.use(
            '/api/notify',
            async (req: IncomingMessage, res: ServerResponse, next) => {
              if (req.method !== 'POST') {
                return next();
              }

              res.setHeader('Content-Type', 'application/json');
              try {
                const payload = (await readJsonBody(req)) as GiveawayNotifyPayload;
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

                const forwardedFor = req.headers['x-forwarded-for'];
                const cfIp = req.headers['cf-connecting-ip'];
                const rawIp =
                  (Array.isArray(cfIp) ? cfIp[0] : cfIp) ||
                  (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor) ||
                  req.socket?.remoteAddress ||
                  '';

                const ua =
                  (req.headers['user-agent'] as string | undefined) ||
                  payload.clientHints?.userAgent ||
                  '';

                const uaCheck = detectBotUserAgent(ua);
                if (uaCheck.blocked) {
                  res.statusCode = 403;
                  res.end(JSON.stringify({ ok: false, error: 'Forbidden' }));
                  return;
                }

                const humanityCheck = checkSubmissionHumanity({
                  honeypot: payload.antiBot?.honeypot,
                  dwellMs: isVisit ? undefined : payload.antiBot?.dwellMs,
                  webdriver: payload.antiBot?.webdriver,
                });
                if (humanityCheck.blocked) {
                  res.statusCode = 200;
                  res.end(JSON.stringify({ ok: true }));
                  return;
                }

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
                const chPlatform = (
                  req.headers['sec-ch-ua-platform'] as string | undefined
                )?.replace(/^"|"$/g, '');

                const [geo] = await Promise.all([
                  lookupIpGeo(rawIp, { allowSelfLookup: true }),
                ]);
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
          );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
