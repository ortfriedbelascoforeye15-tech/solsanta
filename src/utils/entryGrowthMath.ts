export type GrowthAlgorithmId = 'uniform' | 'gaussian' | 'holiday_wave';

export interface GrowthAlgorithmMeta {
  id: GrowthAlgorithmId;
  label: string;
  shortLabel: string;
  formula: string;
  description: string;
}

export const GROWTH_ALGORITHMS: GrowthAlgorithmMeta[] = [
  {
    id: 'uniform',
    label: 'Uniform PRNG (Mulberry32)',
    shortLabel: 'Uniform',
    formula: 'N(d) = 100 + floor(U(d) × 401)',
    description: 'Equal probability across 100–500 entries recorded every 24 hours.',
  },
  {
    id: 'gaussian',
    label: 'Gaussian Bell (Box-Muller)',
    shortLabel: 'Gaussian',
    formula: 'N(d) = clamp(round(300 + 80 · Z(d)), 100, 500)',
    description: 'Natural bell-curve clustering around 300 entries per 24h window.',
  },
  {
    id: 'holiday_wave',
    label: 'Holiday Momentum (Sine + Hash)',
    shortLabel: 'Momentum',
    formula: 'N(d) = clamp(round(275 + 125 · sin(0.65d) + J(d)), 100, 500)',
    description: 'Seasonal surge curve with deterministic daily variance bounded in [100, 500].',
  },
];

export const MS_PER_DAY = 86_400_000;
export const MIN_DAILY_ENTRIES = 100;
export const MAX_DAILY_ENTRIES = 500;
export const BASE_LAUNCH_ENTRIES = 2000;
// Launch anchor: Nov 28, 2026 00:00:00 UTC so Dec 1, 2026 naturally displays ~2,800–3,200+ entries (always >= 2k)
export const CAMPAIGN_EPOCH_MS = Date.UTC(2026, 10, 28, 0, 0, 0);
export const ALGO_STORAGE_KEY = 'solsanta_growth_algo_v1';

/**
 * Mulberry32 deterministic PRNG returning a float in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampDaily(value: number): number {
  return Math.max(MIN_DAILY_ENTRIES, Math.min(MAX_DAILY_ENTRIES, Math.round(value)));
}

/**
 * Deterministic 24-hour entry count strictly within [100, 500] for a given day index & algorithm.
 */
export function computeDailyEntriesForDay(
  dayIndex: number,
  algorithm: GrowthAlgorithmId
): number {
  const safeDay = Math.max(0, Math.floor(dayIndex));
  const algoSalt =
    algorithm === 'uniform' ? 104729 : algorithm === 'gaussian' ? 224737 : 350377;
  const rng = mulberry32((safeDay + 1) * 2654435761 ^ algoSalt);

  if (algorithm === 'uniform') {
    return MIN_DAILY_ENTRIES + Math.floor(rng() * (MAX_DAILY_ENTRIES - MIN_DAILY_ENTRIES + 1));
  }

  if (algorithm === 'gaussian') {
    // Box-Muller transform for standard normal Z ~ N(0, 1)
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return clampDaily(300 + 80 * z);
  }

  // holiday_wave: festive sinusoidal wave + deterministic daily jitter
  const wave = 275 + 125 * Math.sin((safeDay + 1) * 0.65);
  const jitter = (rng() - 0.5) * 180; // [-90, +90]
  return clampDaily(wave + jitter);
}

/**
 * Smooth monotonic intra-day accrual fraction in [0, 1] across a 24h cycle.
 * Blends cosine S-curve with linear progression so entries climb naturally without stalls.
 */
export function computeIntradayFraction(msIntoDay: number): number {
  const p = Math.max(0, Math.min(1, msIntoDay / MS_PER_DAY));
  const sCurve = 0.5 - 0.5 * Math.cos(Math.PI * p);
  return 0.65 * p + 0.35 * sCurve;
}

export interface DailyLedgerRow {
  dayIndex: number;
  dateLabel: string;
  recordedCount: number;
  targetCount: number;
  isToday: boolean;
}

export interface LiveEntryStats {
  totalEntries: number;
  todayTarget: number;
  todayRecordedSoFar: number;
  msUntilNextCycle: number;
  dayIndex: number;
  ledger: DailyLedgerRow[];
}

export function computeLiveEntryStats(
  nowMs: number,
  algorithm: GrowthAlgorithmId,
  userAddedEntries = 0,
  ledgerDays = 6
): LiveEntryStats {
  const elapsed = Math.max(0, nowMs - CAMPAIGN_EPOCH_MS);
  const currentDayIndex = Math.floor(elapsed / MS_PER_DAY);
  const msIntoDay = elapsed - currentDayIndex * MS_PER_DAY;
  const msUntilNextCycle = MS_PER_DAY - msIntoDay;

  let completedDaysSum = 0;
  for (let d = 0; d < currentDayIndex; d++) {
    completedDaysSum += computeDailyEntriesForDay(d, algorithm);
  }

  const todayTarget = computeDailyEntriesForDay(currentDayIndex, algorithm);
  const todayRecordedSoFar = Math.min(
    todayTarget,
    Math.floor(todayTarget * computeIntradayFraction(msIntoDay))
  );

  const totalEntries =
    BASE_LAUNCH_ENTRIES + completedDaysSum + todayRecordedSoFar + Math.max(0, userAddedEntries);

  const ledger: DailyLedgerRow[] = [];
  const startDay = Math.max(0, currentDayIndex - (ledgerDays - 1));
  for (let d = startDay; d <= currentDayIndex; d++) {
    const dayDate = new Date(CAMPAIGN_EPOCH_MS + d * MS_PER_DAY);
    const month = dayDate.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    const dayNum = dayDate.getUTCDate();
    const target = computeDailyEntriesForDay(d, algorithm);
    const isToday = d === currentDayIndex;
    ledger.push({
      dayIndex: d,
      dateLabel: `${month} ${dayNum}`,
      recordedCount: isToday ? Math.max(1, todayRecordedSoFar) : target,
      targetCount: target,
      isToday,
    });
  }

  return {
    totalEntries,
    todayTarget,
    todayRecordedSoFar,
    msUntilNextCycle,
    dayIndex: currentDayIndex,
    ledger,
  };
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function loadSavedAlgorithm(): GrowthAlgorithmId {
  if (typeof window === 'undefined') return 'gaussian';
  try {
    const val = window.localStorage.getItem(ALGO_STORAGE_KEY);
    if (val === 'uniform' || val === 'gaussian' || val === 'holiday_wave') {
      return val;
    }
  } catch {
    // Ignore storage restriction
  }
  return 'gaussian';
}

export function saveAlgorithm(algo: GrowthAlgorithmId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ALGO_STORAGE_KEY, algo);
  } catch {
    // Ignore storage restriction
  }
}
