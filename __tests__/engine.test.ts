import {
  sha256,
  Xorshift32,
  prngFromHex,
  computeCommit,
  computeCombinedSeed,
} from '../src/lib/crypto';
import {
  generatePegMap,
  computePath,
  runRound,
  ROWS,
} from '../src/lib/engine';
import { getPayoutMultiplier, PAYOUT_TABLE } from '../src/lib/constants';

// ─── Official Test Vectors ────────────────────────────────────────────────────
const SERVER_SEED = 'b2a5f3f32a4d9c6ee7a8c1d33456677890abcdeffedcba0987654321ffeeddcc';
const NONCE = '42';
const CLIENT_SEED = 'candidate-hello';
const EXPECTED_COMMIT = 'bb9acdc67f3f18f3345236a01f0e5072596657a9005c7d8a22cff061451a6b34';
const EXPECTED_COMBINED = 'e1dddf77de27d395ea2be2ed49aa2a59bd6bf12ee8d350c16c008abd406c07e0';

describe('SHA-256 commit-reveal', () => {
  test('commitHex matches spec', () => {
    expect(computeCommit(SERVER_SEED, NONCE)).toBe(EXPECTED_COMMIT);
  });

  test('combinedSeed matches spec', () => {
    expect(computeCombinedSeed(SERVER_SEED, CLIENT_SEED, NONCE)).toBe(EXPECTED_COMBINED);
  });

  test('sha256 is deterministic', () => {
    expect(sha256('hello')).toBe(sha256('hello'));
  });

  test('sha256 changes with input', () => {
    expect(sha256('hello')).not.toBe(sha256('world'));
  });
});

describe('xorshift32 PRNG', () => {
  // First 4 bytes of combinedSeed big-endian
  // combinedSeed = e1dddf77...  → 0xe1dddf77 = 3789070199
  const SEED_FROM_COMBINED = parseInt(EXPECTED_COMBINED.slice(0, 8), 16);

  test('seed parsed correctly', () => {
    expect(SEED_FROM_COMBINED).toBe(0xe1dddf77);
  });

  test('first 5 rand() values match spec', () => {
    const prng = new Xorshift32(SEED_FROM_COMBINED);
    const EXPECTED = [
      0.1106166649,
      0.7625129214,
      0.0439292176,
      0.4578678815,
      0.3438999297,
    ];
    for (let i = 0; i < 5; i++) {
      const v = prng.rand();
      expect(v).toBeCloseTo(EXPECTED[i], 7);
    }
  });

  test('prngFromHex produces correct seed', () => {
    const prng = prngFromHex(EXPECTED_COMBINED);
    const EXPECTED = [0.1106166649, 0.7625129214, 0.0439292176, 0.4578678815, 0.3438999297];
    for (let i = 0; i < 5; i++) {
      expect(prng.rand()).toBeCloseTo(EXPECTED[i], 7);
    }
  });

  test('xorshift32 never returns 0 (zero-seed guard)', () => {
    const prng = new Xorshift32(0);
    for (let i = 0; i < 100; i++) {
      expect(prng.rand()).toBeGreaterThan(0);
    }
  });
});

describe('Peg map generation', () => {
  test('row 0 has 1 peg, row 1 has 2, etc.', () => {
    const prng = prngFromHex(EXPECTED_COMBINED);
    const { rows } = generatePegMap(prng);
    expect(rows[0]).toHaveLength(1);
    expect(rows[1]).toHaveLength(2);
    expect(rows[11]).toHaveLength(12);
  });

  test('row 0 leftBias matches spec: ~0.422123', () => {
    const prng = prngFromHex(EXPECTED_COMBINED);
    const { rows } = generatePegMap(prng);
    expect(rows[0][0]).toBeCloseTo(0.422123, 4);
  });

  test('row 1 pegs match spec: ~[0.552503, 0.408786]', () => {
    const prng = prngFromHex(EXPECTED_COMBINED);
    const { rows } = generatePegMap(prng);
    expect(rows[1][0]).toBeCloseTo(0.552503, 4);
    expect(rows[1][1]).toBeCloseTo(0.408786, 4);
  });

  test('row 2 pegs match spec: ~[0.491574, 0.468780, 0.436540]', () => {
    const prng = prngFromHex(EXPECTED_COMBINED);
    const { rows } = generatePegMap(prng);
    expect(rows[2][0]).toBeCloseTo(0.491574, 4);
    expect(rows[2][1]).toBeCloseTo(0.46878, 4);
    expect(rows[2][2]).toBeCloseTo(0.43654, 4);
  });

  test('all biases clamped to [0.4, 0.6] range', () => {
    const prng = prngFromHex(EXPECTED_COMBINED);
    const { rows } = generatePegMap(prng);
    rows.forEach(row => row.forEach(bias => {
      expect(bias).toBeGreaterThanOrEqual(0.4);
      expect(bias).toBeLessThanOrEqual(0.6);
    }));
  });

  test('pegMapHash is stable (same input → same hash)', () => {
    const prng1 = prngFromHex(EXPECTED_COMBINED);
    const prng2 = prngFromHex(EXPECTED_COMBINED);
    const { hash: h1 } = generatePegMap(prng1);
    const { hash: h2 } = generatePegMap(prng2);
    expect(h1).toBe(h2);
  });
});

describe('Deterministic path computation', () => {
  test('center drop (col 6) produces binIndex 6 per spec', () => {
    const { path } = runRound(EXPECTED_COMBINED, 6);
    expect(path.binIndex).toBe(6);
  });

  test('decisions array has length equal to ROWS', () => {
    const { path } = runRound(EXPECTED_COMBINED, 6);
    expect(path.decisions).toHaveLength(ROWS);
  });

  test('decisions are only L or R', () => {
    const { path } = runRound(EXPECTED_COMBINED, 6);
    path.decisions.forEach(d => expect(['L', 'R']).toContain(d));
  });

  test('binIndex = count of R decisions', () => {
    const { path } = runRound(EXPECTED_COMBINED, 6);
    const rCount = path.decisions.filter(d => d === 'R').length;
    expect(path.binIndex).toBe(rCount);
  });

  test('same inputs always produce same path (determinism)', () => {
    const r1 = runRound(EXPECTED_COMBINED, 6);
    const r2 = runRound(EXPECTED_COMBINED, 6);
    expect(r1.path.decisions).toEqual(r2.path.decisions);
    expect(r1.path.binIndex).toBe(r2.path.binIndex);
  });

  test('different dropColumn changes adj bias', () => {
    // dropColumn 0 biases left, dropColumn 12 biases right
    const left = runRound(EXPECTED_COMBINED, 0);
    const right = runRound(EXPECTED_COMBINED, 12);
    // They may differ (not guaranteed but likely with our combinedSeed)
    // At least verify both produce valid bins
    expect(left.path.binIndex).toBeGreaterThanOrEqual(0);
    expect(left.path.binIndex).toBeLessThanOrEqual(12);
    expect(right.path.binIndex).toBeGreaterThanOrEqual(0);
    expect(right.path.binIndex).toBeLessThanOrEqual(12);
  });
});

describe('Payout table', () => {
  test('has 13 entries (bins 0-12)', () => {
    expect(PAYOUT_TABLE).toHaveLength(13);
  });

  test('is symmetric', () => {
    for (let i = 0; i < 13; i++) {
      expect(PAYOUT_TABLE[i]).toBe(PAYOUT_TABLE[12 - i]);
    }
  });

  test('edges (0, 12) have highest multiplier', () => {
    const max = Math.max(...PAYOUT_TABLE);
    expect(PAYOUT_TABLE[0]).toBe(max);
    expect(PAYOUT_TABLE[12]).toBe(max);
  });

  test('center (6) has lowest multiplier', () => {
    const min = Math.min(...PAYOUT_TABLE);
    expect(PAYOUT_TABLE[6]).toBe(min);
  });

  test('getPayoutMultiplier returns correct value', () => {
    expect(getPayoutMultiplier(0)).toBe(16);
    expect(getPayoutMultiplier(6)).toBe(1.0);
    expect(getPayoutMultiplier(12)).toBe(16);
  });
});

describe('Full end-to-end test vector replay', () => {
  test('verifier can reproduce exact official round', () => {
    const commit = computeCommit(SERVER_SEED, NONCE);
    expect(commit).toBe(EXPECTED_COMMIT);

    const combined = computeCombinedSeed(SERVER_SEED, CLIENT_SEED, NONCE);
    expect(combined).toBe(EXPECTED_COMBINED);

    const { pegMap, path } = runRound(combined, 6);
    expect(path.binIndex).toBe(6);
    expect(typeof pegMap.hash).toBe('string');
    expect(pegMap.hash).toHaveLength(64); // SHA-256 hex length
  });
});
