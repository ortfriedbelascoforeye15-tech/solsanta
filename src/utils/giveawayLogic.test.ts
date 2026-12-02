import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidSolanaAddress,
  validateGiveawayForm,
  hasValidationErrors,
  generateTicketId,
  generateReferralCode,
  OFFICIAL_REFERRAL_CODES,
  isOfficialReferralCode,
  computeTotalTicketWeight,
  buildReferralShareUrl,
  shortenWallet,
  findEntriesByWallet,
  type GiveawayEntry,
} from './giveawayLogic';

const VALID_SOL_WALLET = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';
const VALID_SOL_WALLET_2 = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';

test('isValidSolanaAddress accepts genuine Base58 Solana public keys', () => {
  assert.equal(isValidSolanaAddress(VALID_SOL_WALLET), true);
  assert.equal(isValidSolanaAddress(VALID_SOL_WALLET_2), true);
  assert.equal(isValidSolanaAddress(`  ${VALID_SOL_WALLET}  `), true);
});

test('isValidSolanaAddress rejects invalid formats, Ethereum 0x addresses, and forbidden Base58 chars', () => {
  assert.equal(isValidSolanaAddress(''), false);
  assert.equal(isValidSolanaAddress('short123'), false);
  assert.equal(
    isValidSolanaAddress('0x742d35Cc6634C0532925a3b844Bc454e4438f44e'),
    false
  );
  assert.equal(
    isValidSolanaAddress('0xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'),
    false
  );
  assert.equal(
    isValidSolanaAddress('OxKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'),
    false
  );
  assert.equal(
    isValidSolanaAddress('IxKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'),
    false
  );
  assert.equal(
    isValidSolanaAddress('lxKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'),
    false
  );
});

test('validateGiveawayForm flags all missing/invalid fields and blocks self-referral', () => {
  const errors = validateGiveawayForm(
    {
      displayName: 'A',
      email: 'not-an-email',
      solanaAddress: '0x123456',
      xHandle: '',
      referralCode: 'SANTA-SELF',
      myOwnReferralCode: 'SANTA-SELF',
      variantId: 'santa',
      boxSlots: 1,
      agreedToRules: false,
    },
    []
  );
  assert.equal(hasValidationErrors(errors), true);
  assert.ok(errors.displayName);
  assert.ok(errors.email);
  assert.ok(errors.solanaAddress?.includes('Ethereum'));
  assert.ok(errors.referralCode?.includes('own referral'));
  assert.ok(errors.agreedToRules);
});

test('validateGiveawayForm passes valid submission with friend referral code and blocks duplicate wallet on same prize drop', () => {
  const existing: GiveawayEntry[] = [
    {
      ticketId: 'SOL-SNT-4421',
      displayName: 'Alex Rivera',
      email: 'alex@example.com',
      solanaAddress: VALID_SOL_WALLET,
      bonusEntries: 3,
      referredBy: 'SANTA-8K2P',
      variantId: 'santa',
      variantName: 'Santa Claus',
      prizeSol: '250 SOL',
      boxSlots: 1,
      createdAt: '2026-12-01T12:00:00.000Z',
    },
  ];

  const dupErrors = validateGiveawayForm(
    {
      displayName: 'Alex Rivera',
      email: 'alex@example.com',
      solanaAddress: VALID_SOL_WALLET,
      xHandle: '@alexsol',
      referralCode: 'SANTA-8K2P',
      myOwnReferralCode: 'SANTA-MINE',
      variantId: 'santa',
      boxSlots: 1,
      agreedToRules: true,
    },
    existing
  );
  assert.ok(dupErrors.duplicate);

  const validErrors = validateGiveawayForm(
    {
      displayName: 'Alex Rivera',
      email: 'alex@example.com',
      solanaAddress: VALID_SOL_WALLET,
      xHandle: '@alexsol',
      referralCode: 'SANTA-8K2P',
      myOwnReferralCode: 'SANTA-MINE',
      variantId: 'vault',
      boxSlots: 2,
      agreedToRules: true,
    },
    existing
  );
  assert.equal(hasValidationErrors(validErrors), false);
});

test('referral code generation, share URL, and ticket weight calculations are deterministic', () => {
  const refCode = generateReferralCode(VALID_SOL_WALLET);
  assert.match(refCode, /^SANTA-[A-Z2-9]{4}$/);
  assert.equal(refCode, generateReferralCode(VALID_SOL_WALLET));
  assert.equal(
    buildReferralShareUrl(refCode, 'https://solsanta.app'),
    `https://solsanta.app/?ref=${refCode}`
  );

  const id = generateTicketId(VALID_SOL_WALLET, 'santa', 0);
  assert.match(id, /^SOL-SNT-\d{4}$/);
  assert.equal(shortenWallet(VALID_SOL_WALLET), '7xKX…gAsU');

  const sample: GiveawayEntry[] = [
    {
      ticketId: id,
      displayName: 'Alex',
      email: 'alex@example.com',
      solanaAddress: VALID_SOL_WALLET,
      bonusEntries: 3,
      referredBy: 'SANTA-FRND',
      variantId: 'santa',
      variantName: 'Santa Claus',
      prizeSol: '250 SOL',
      boxSlots: 2,
      createdAt: '2026-12-01T12:00:00.000Z',
    },
  ];
  // 2 boxSlots + 3 incoming referral bonus + 2 referred friends * 3 = 11 total draw tickets
  assert.equal(computeTotalTicketWeight(sample, 2), 11);
  assert.equal(findEntriesByWallet(sample, VALID_SOL_WALLET).length, 1);
  assert.equal(findEntriesByWallet(sample, VALID_SOL_WALLET_2).length, 0);
});

test('10 official referral codes are defined, unique, and recognized case-insensitively', () => {
  assert.equal(OFFICIAL_REFERRAL_CODES.length, 10);
  assert.equal(new Set(OFFICIAL_REFERRAL_CODES).size, 10);
  for (const code of OFFICIAL_REFERRAL_CODES) {
    assert.equal(isOfficialReferralCode(code), true);
    assert.equal(isOfficialReferralCode(code.toLowerCase()), true);
  }
  assert.equal(isOfficialReferralCode('NOT-OFFICIAL'), false);
});
