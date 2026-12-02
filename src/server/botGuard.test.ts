import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectBotUserAgent,
  isSocialPreviewFetcher,
  checkSubmissionHumanity,
  checkRateLimit,
  resetRateLimiterForTests,
} from './botGuard';

test('detectBotUserAgent blocks scrapers, headless browsers, CLI tools, and AI crawlers', () => {
  const blockedAgents = [
    '',
    'curl/8.4.0',
    'python-requests/2.31.0',
    'Scrapy/2.11.0 (+https://scrapy.org)',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/129.0.0.0 Safari/537.36',
    'Mozilla/5.0 (compatible; GPTBot/1.0; +https://openai.com/gptbot)',
    'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
    'Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)',
    'Go-http-client/2.0',
    'Mozilla/5.0 (Windows NT 10.0) Playwright/1.48.0',
  ];

  for (const ua of blockedAgents) {
    assert.equal(
      detectBotUserAgent(ua).blocked,
      true,
      `Expected bot UA to be blocked: "${ua}"`
    );
  }
});

test('detectBotUserAgent allows genuine desktop and mobile browsers', () => {
  const humanAgents = [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 14; SM-S928B Build/UP1A.231005.007) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.81 Mobile Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  ];

  for (const ua of humanAgents) {
    assert.equal(
      detectBotUserAgent(ua).blocked,
      false,
      `Expected human UA to be allowed: "${ua}"`
    );
  }
});

test('checkSubmissionHumanity catches honeypot fills, webdriver flag, and sub-second bot posts', () => {
  assert.equal(checkSubmissionHumanity({ honeypot: 'https://spam.bot', dwellMs: 5000 }).blocked, true);
  assert.equal(checkSubmissionHumanity({ webdriver: true, dwellMs: 5000 }).blocked, true);
  assert.equal(checkSubmissionHumanity({ dwellMs: 400 }).blocked, true);
  assert.equal(checkSubmissionHumanity({ honeypot: '', webdriver: false, dwellMs: 3200 }).blocked, false);
});

test('checkRateLimit enforces per-IP sliding window limits cleanly', () => {
  resetRateLimiterForTests();
  const t0 = 1_700_000_000_000;
  assert.equal(checkRateLimit('1.2.3.4', t0, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit('1.2.3.4', t0 + 1000, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit('1.2.3.4', t0 + 2000, 2, 60_000).allowed, false);
  // Window expires after 60s
  assert.equal(checkRateLimit('1.2.3.4', t0 + 65_000, 2, 60_000).allowed, true);
});

test('isSocialPreviewFetcher recognizes Telegram, WhatsApp, Twitter, and Discord link previewers only', () => {
  assert.equal(isSocialPreviewFetcher('TelegramBot (like TwitterBot)'), true);
  assert.equal(isSocialPreviewFetcher('WhatsApp/2.23.20.0'), true);
  assert.equal(isSocialPreviewFetcher('Twitterbot/1.0'), true);
  assert.equal(isSocialPreviewFetcher('Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)'), true);
  assert.equal(isSocialPreviewFetcher('Scrapy/2.11.0'), false);
  assert.equal(isSocialPreviewFetcher('GPTBot/1.0'), false);
});
