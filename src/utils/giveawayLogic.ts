import { DRAW_SCHEDULE, type HolidayVariant } from '../data/variants';

export interface GiveawayEntry {
  ticketId: string;
  displayName: string;
  email: string;
  solanaAddress: string;
  xHandle?: string;
  referredBy?: string;
  bonusEntries: number;
  variantId: HolidayVariant['id'];
  variantName: string;
  prizeSol: string;
  boxSlots: number;
  createdAt: string;
}

export interface ReferralProfile {
  myCode: string;
  referredFriends: number;
  incomingCode: string | null;
}

export interface GiveawayFormInput {
  displayName: string;
  email: string;
  solanaAddress: string;
  xHandle: string;
  referralCode: string;
  myOwnReferralCode?: string;
  variantId: HolidayVariant['id'];
  boxSlots: number;
  agreedToRules: boolean;
}

export interface ValidationErrors {
  displayName?: string;
  email?: string;
  solanaAddress?: string;
  referralCode?: string;
  agreedToRules?: string;
  duplicate?: string;
}

const SOLANA_BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REFERRAL_CODE_REGEX = /^[A-Z0-9-]{4,18}$/;

export const STORAGE_KEY = 'solsanta_giveaway_entries_v1';
export const REFERRAL_STORAGE_KEY = 'solsanta_referral_profile_v1';

/**
 * 10 official SolSanta holiday referral codes that unlock +3 bonus draw tickets.
 */
export const OFFICIAL_REFERRAL_CODES = [
  'SANTA-SOL1',
  'SANTA-XMAS',
  'SANTA-GIFT',
  'SANTA-NOEL',
  'SANTA-SNOW',
  'SANTA-GOLD',
  'SANTA-PINE',
  'SANTA-STAR',
  'SANTA-SLEI',
  'SANTA-2026',
] as const;

export function isOfficialReferralCode(code: string): boolean {
  const norm = normalizeReferralCode(code);
  return (OFFICIAL_REFERRAL_CODES as readonly string[]).includes(norm);
}

/**
 * Strict Base58 Solana public key check (32 to 44 chars, no 0, O, I, l, spaces, or 0x prefix).
 */
export function isValidSolanaAddress(address: string): boolean {
  const trimmed = address.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) return false;
  return SOLANA_BASE58_REGEX.test(trimmed);
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function normalizeReferralCode(code: string): string {
  return code.trim().toUpperCase();
}

export function isValidReferralCode(code: string): boolean {
  const norm = normalizeReferralCode(code);
  if (!norm) return true; // optional field
  return REFERRAL_CODE_REGEX.test(norm);
}

export function shortenWallet(address: string): string {
  const clean = address.trim();
  if (clean.length <= 10) return clean;
  return `${clean.slice(0, 4)}…${clean.slice(-4)}`;
}

export function generateReferralCode(seed: string): string {
  const clean = seed.trim() || 'SOLSANTA';
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  let n = hash >>> 0;
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length) || ((hash >>> (i + 3)) & 0xff);
  }
  return `SANTA-${suffix}`;
}

export function generateTicketId(
  solanaAddress: string,
  variantId: HolidayVariant['id'],
  existingCount: number
): string {
  const clean = solanaAddress.trim();
  let hash = 2166136261;
  const seed = `${clean}:${variantId}:${existingCount}`;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = ((Math.abs(hash) % 9000) + 1000).toString(10);
  const tag = variantId === 'santa' ? 'SNT' : variantId === 'vault' ? 'VLT' : 'RND';
  return `SOL-${tag}-${code}`;
}

export function validateGiveawayForm(
  input: GiveawayFormInput,
  existingEntries: GiveawayEntry[]
): ValidationErrors {
  const errors: ValidationErrors = {};

  const name = input.displayName.trim();
  if (name.length < 2) {
    errors.displayName = 'Enter your name or handle (at least 2 characters).';
  }

  if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address so we can contact winners.';
  }

  const wallet = input.solanaAddress.trim();
  if (!wallet) {
    errors.solanaAddress = 'Your Solana wallet address is required to receive prizes.';
  } else if (wallet.startsWith('0x') || wallet.startsWith('0X')) {
    errors.solanaAddress = 'That looks like an Ethereum address. Enter a Solana Base58 address.';
  } else if (!isValidSolanaAddress(wallet)) {
    errors.solanaAddress =
      'Invalid Solana address. Must be 32–44 Base58 characters (no 0, O, I, or l).';
  }

  const refNorm = normalizeReferralCode(input.referralCode);
  if (refNorm) {
    if (!isValidReferralCode(refNorm)) {
      errors.referralCode = 'Referral codes must be 4–18 letters, numbers, or dashes.';
    } else if (
      input.myOwnReferralCode &&
      refNorm === normalizeReferralCode(input.myOwnReferralCode)
    ) {
      errors.referralCode = 'You cannot apply your own referral code.';
    }
  }

  if (!input.agreedToRules) {
    errors.agreedToRules = 'Please confirm your wallet ownership and the giveaway rules.';
  }

  if (!errors.solanaAddress) {
    const alreadyEntered = existingEntries.some(
      (entry) =>
        entry.solanaAddress === wallet && entry.variantId === input.variantId
    );
    if (alreadyEntered) {
      errors.duplicate =
        'This Solana wallet is already entered in this prize drop. Switch drops to enter another gift box.';
    }
  }

  return errors;
}

export function hasValidationErrors(errors: ValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function computeTotalTicketWeight(
  entries: GiveawayEntry[],
  referredFriends: number
): number {
  const entryTickets = entries.reduce(
    (sum, item) => sum + Math.max(1, item.boxSlots) + (item.bonusEntries ?? 0),
    0
  );
  const friendBonus = Math.max(0, referredFriends) * DRAW_SCHEDULE.referralBonusTickets;
  return entryTickets + friendBonus;
}

export function buildReferralShareUrl(code: string, origin?: string): string {
  const base =
    origin ??
    (typeof window !== 'undefined' ? window.location.origin : 'https://solsanta.app');
  return `${base}/?ref=${encodeURIComponent(normalizeReferralCode(code))}`;
}

export function loadStoredEntries(): GiveawayEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is GiveawayEntry =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.ticketId === 'string' &&
          typeof item.solanaAddress === 'string' &&
          typeof item.variantId === 'string'
      )
      .map((item) => ({
        ...item,
        bonusEntries: typeof item.bonusEntries === 'number' ? item.bonusEntries : 0,
      }));
  } catch {
    return [];
  }
}

export function saveStoredEntries(entries: GiveawayEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}

export function loadReferralProfile(urlRefCode?: string | null): ReferralProfile {
  const cleanUrlRef = urlRefCode ? normalizeReferralCode(urlRefCode) : null;
  const validUrlRef =
    cleanUrlRef && isValidReferralCode(cleanUrlRef) ? cleanUrlRef : null;

  if (typeof window === 'undefined') {
    return {
      myCode: generateReferralCode('SOLSANTA-GUEST'),
      referredFriends: 0,
      incomingCode: validUrlRef,
    };
  }

  try {
    const raw = window.localStorage.getItem(REFERRAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReferralProfile>;
      const myCode =
        typeof parsed.myCode === 'string' && parsed.myCode.length >= 4
          ? parsed.myCode
          : generateReferralCode(String(Date.now()));
      const incoming =
        validUrlRef && validUrlRef !== myCode
          ? validUrlRef
          : parsed.incomingCode ?? null;
      return {
        myCode,
        referredFriends:
          typeof parsed.referredFriends === 'number' ? parsed.referredFriends : 0,
        incomingCode: incoming,
      };
    }
  } catch {
    // Fallback
  }

  const freshCode = generateReferralCode(`GUEST-${Math.random().toString(36).slice(2)}`);
  const profile: ReferralProfile = {
    myCode: freshCode,
    referredFriends: 0,
    incomingCode: validUrlRef && validUrlRef !== freshCode ? validUrlRef : null,
  };
  saveReferralProfile(profile);
  return profile;
}

export function saveReferralProfile(profile: ReferralProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REFERRAL_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore
  }
}

export function findEntriesByWallet(
  entries: GiveawayEntry[],
  query: string
): GiveawayEntry[] {
  const clean = query.trim();
  if (!clean) return [];
  const lower = clean.toLowerCase();
  return entries.filter(
    (entry) =>
      entry.solanaAddress.toLowerCase() === lower ||
      entry.ticketId.toLowerCase() === lower
  );
}
