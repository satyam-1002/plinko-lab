import { sha256, prngFromHex, Xorshift32 } from './crypto';
export { ROWS, BINS, PAYOUT_TABLE, getPayoutMultiplier } from './constants';
import { ROWS, BINS } from './constants';

// ─── Peg map ──────────────────────────────────────────────────────────────────

export interface PegMap {
  rows: number[][];   // rows[r][p] = leftBias (6 dp)
  hash: string;
}

/**
 * Generate peg map from a shared PRNG.
 * Row r has r+1 pegs. leftBias = 0.5 + (rand() - 0.5) * 0.2, rounded to 6dp.
 * The PRNG state is advanced in-place so that path decisions continue from where
 * peg-map generation left off (same stream order every time).
 */
export function generatePegMap(prng: Xorshift32, rows: number = ROWS): PegMap {
  const pegRows: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const pegs: number[] = [];
    for (let p = 0; p <= r; p++) {
      const raw = 0.5 + (prng.rand() - 0.5) * 0.2;
      pegs.push(parseFloat(raw.toFixed(6)));
    }
    pegRows.push(pegs);
  }
  const hash = sha256(JSON.stringify(pegRows));
  return { rows: pegRows, hash };
}

// ─── Path computation ─────────────────────────────────────────────────────────

export type Decision = 'L' | 'R';

export interface PathResult {
  decisions: Decision[];
  binIndex: number;
}

/**
 * Simulate the Plinko drop.
 * dropColumn ∈ [0..12]; adj = (dropColumn - floor(ROWS/2)) * 0.01
 * At each row r, the peg index is min(pos, r) where pos = count of R moves so far.
 * bias' = clamp(leftBias + adj, 0, 1)
 * If rand() < bias' → Left, else Right (pos++)
 */
export function computePath(
  prng: Xorshift32,
  pegMap: PegMap,
  dropColumn: number,
  rows: number = ROWS,
): PathResult {
  const adj = (dropColumn - Math.floor(rows / 2)) * 0.01;
  let pos = 0;
  const decisions: Decision[] = [];

  for (let r = 0; r < rows; r++) {
    const pegIndex = Math.min(pos, r);
    const leftBias = pegMap.rows[r][pegIndex];
    const biasAdj = Math.max(0, Math.min(1, leftBias + adj));
    const rnd = prng.rand();
    if (rnd < biasAdj) {
      decisions.push('L');
    } else {
      decisions.push('R');
      pos++;
    }
  }

  return { decisions, binIndex: pos };
}

// ─── Full round engine ────────────────────────────────────────────────────────

export interface RoundResult {
  pegMap: PegMap;
  path: PathResult;
}

export function runRound(
  combinedSeed: string,
  dropColumn: number,
  rows: number = ROWS,
): RoundResult {
  const prng = prngFromHex(combinedSeed);
  const pegMap = generatePegMap(prng, rows);
  const path = computePath(prng, pegMap, dropColumn, rows);
  return { pegMap, path };
}


