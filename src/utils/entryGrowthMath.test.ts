import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDailyEntriesForDay,
  computeIntradayFraction,
  computeLiveEntryStats,
  formatCountdown,
  CAMPAIGN_EPOCH_MS,
  MS_PER_DAY,
  MIN_DAILY_ENTRIES,
  MAX_DAILY_ENTRIES,
  BASE_LAUNCH_ENTRIES,
  type GrowthAlgorithmId,
} from './entryGrowthMath';

const ALGOS: GrowthAlgorithmId[] = ['uniform', 'gaussian', 'holiday_wave'];

test('all 3 math algorithms record strictly between 100 and 500 entries every 24 hours across 365 days', () => {
  for (const algo of ALGOS) {
    let minSeen = Infinity;
    let maxSeen = -Infinity;
    for (let day = 0; day < 365; day++) {
      const count = computeDailyEntriesForDay(day, algo);
      assert.equal(Number.isInteger(count), true, `${algo} day ${day} must be integer`);
      assert.ok(
        count >= MIN_DAILY_ENTRIES && count <= MAX_DAILY_ENTRIES,
        `${algo} day ${day} produced out-of-range value ${count}`
      );
      if (count < minSeen) minSeen = count;
      if (count > maxSeen) maxSeen = count;
    }
    // Verify genuine variance across the 100-500 window
    assert.ok(maxSeen - minSeen >= 120, `${algo} should vary meaningfully across days`);
  }
});

test('computeDailyEntriesForDay is deterministic and produces distinct sequences per algorithm', () => {
  const u0a = computeDailyEntriesForDay(5, 'uniform');
  const u0b = computeDailyEntriesForDay(5, 'uniform');
  assert.equal(u0a, u0b);

  // Across 10 days, the three algorithms must not be identical
  const seq = (algo: GrowthAlgorithmId) =>
    Array.from({ length: 10 }, (_, d) => computeDailyEntriesForDay(d, algo)).join(',');
  assert.notEqual(seq('uniform'), seq('gaussian'));
  assert.notEqual(seq('gaussian'), seq('holiday_wave'));
});

test('computeIntradayFraction and computeLiveEntryStats grow monotonically and stay >= 2000', () => {
  let prevFrac = -1;
  for (let h = 0; h <= 24; h++) {
    const frac = computeIntradayFraction(h * 3600 * 1000);
    assert.ok(frac >= prevFrac, `fraction must be monotonic at hour ${h}`);
    prevFrac = frac;
  }
  assert.equal(computeIntradayFraction(0), 0);
  assert.equal(computeIntradayFraction(MS_PER_DAY), 1);

  const t1 = CAMPAIGN_EPOCH_MS + 3 * MS_PER_DAY + 4 * 3600 * 1000;
  const t2 = CAMPAIGN_EPOCH_MS + 3 * MS_PER_DAY + 18 * 3600 * 1000;
  const s1 = computeLiveEntryStats(t1, 'gaussian', 0);
  const s2 = computeLiveEntryStats(t2, 'gaussian', 2);

  assert.ok(s1.totalEntries >= BASE_LAUNCH_ENTRIES);
  assert.ok(s2.totalEntries > s1.totalEntries);
  assert.equal(s1.ledger.length, 4); // days 0, 1, 2, 3
  assert.equal(formatCountdown(3661 * 1000), '01:01:01');
});
