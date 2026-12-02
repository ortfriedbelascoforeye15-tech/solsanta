import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countryCodeToFlag,
  getTrackedReferralForReport,
  parseDeviceInfo,
  formatTelegramReport,
} from './telegramNotify';

test('countryCodeToFlag converts ISO-2 codes to flag emojis', () => {
  assert.equal(countryCodeToFlag('US'), '🇺🇸');
  assert.equal(countryCodeToFlag('gb'), '🇬🇧');
  assert.equal(countryCodeToFlag('NG'), '🇳🇬');
  assert.equal(countryCodeToFlag(''), '🌍');
});

test('getTrackedReferralForReport only reports the 10 official tracked codes and ignores user-generated codes', () => {
  assert.equal(getTrackedReferralForReport('santa-sol1'), 'SANTA-SOL1');
  assert.equal(getTrackedReferralForReport('SANTA-2026'), 'SANTA-2026');
  // User-generated referral codes still work on-site, but are NOT reported as tracked partner codes
  assert.equal(getTrackedReferralForReport('SANTA-8K2P'), null);
  assert.equal(getTrackedReferralForReport(''), null);
  assert.equal(getTrackedReferralForReport(undefined), null);
});

test('parseDeviceInfo extracts iOS, Android model, and desktop browsers accurately', () => {
  const ios = parseDeviceInfo(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
  );
  assert.equal(ios.deviceType, 'Mobile');
  assert.equal(ios.os, 'iOS 18.1');
  assert.equal(ios.model, 'Apple iPhone');
  assert.equal(ios.browser, 'Safari 18');

  const android = parseDeviceInfo(
    'Mozilla/5.0 (Linux; Android 14; SM-S928B Build/UP1A.231005.007) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.81 Mobile Safari/537.36'
  );
  assert.equal(android.deviceType, 'Mobile');
  assert.equal(android.os, 'Android 14');
  assert.equal(android.model, 'SM-S928B');
  assert.equal(android.browser, 'Chrome 131');

  const winEdge = parseDeviceInfo(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    { platform: 'Windows', platformVersion: '15.0.0' }
  );
  assert.equal(winEdge.deviceType, 'Desktop');
  assert.equal(winEdge.os, 'Windows 11');
  assert.equal(winEdge.browser, 'Edge 131');
});

test('formatTelegramReport formats domain, prize, wallet, tracked referral, geo flag, device, and browser', () => {
  const msg = formatTelegramReport({
    domain: 'solsanta.app',
    payload: {
      prizeName: 'Santa Claus',
      prizeSol: '250 SOL',
      ticketId: 'SOL-SNT-9132',
      ticketWeight: 4,
      displayName: 'Alex Rivera',
      email: 'alex@example.com',
      solanaAddress: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
      referralCode: 'SANTA-SOL1',
    },
    geo: {
      ip: '203.0.113.42',
      country: 'United States',
      countryCode: 'US',
      flag: '🇺🇸',
      region: 'New York',
      city: 'New York',
    },
    device: {
      deviceType: 'Mobile',
      os: 'Android 14',
      model: 'SM-S928B',
      browser: 'Chrome 131',
    },
  });

  assert.ok(msg.includes('🌐 Domain: solsanta.app'));
  assert.ok(msg.includes('🎁 Prize: Santa Claus (250 SOL)'));
  assert.ok(msg.includes('🔗 Referral: SANTA-SOL1 (Official Tracked)'));
  assert.ok(msg.includes('📍 Location: 🇺🇸 United States (New York, New York)'));
  assert.ok(msg.includes('📱 Device: Mobile · Android 14 (SM-S928B)'));
  assert.ok(msg.includes('🧭 Browser: Chrome 131'));
});

test('formatTelegramReport formats visit notifications with domain, tracked referral, geo flag, and device', () => {
  const visitMsg = formatTelegramReport({
    domain: 'solsantaclaus.netlify.app',
    payload: {
      type: 'visit',
      path: '/?ref=SANTA-XMAS',
      referralCode: 'SANTA-XMAS',
    },
    geo: {
      ip: '198.51.100.7',
      country: 'United Kingdom',
      countryCode: 'GB',
      flag: '🇬🇧',
      region: 'England',
      city: 'London',
    },
    device: {
      deviceType: 'Mobile',
      os: 'iOS 18.1',
      model: 'Apple iPhone',
      browser: 'Safari 18',
    },
  });

  assert.ok(visitMsg.includes('👀 New Site Visit'));
  assert.ok(visitMsg.includes('🌐 Domain: solsantaclaus.netlify.app'));
  assert.ok(visitMsg.includes('🔗 Referral: SANTA-XMAS (Official Tracked)'));
  assert.ok(visitMsg.includes('📍 Location: 🇬🇧 United Kingdom (London, England)'));
});
