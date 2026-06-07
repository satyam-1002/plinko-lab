// Client-safe constants - no Node.js dependencies

export const ROWS = 12;
export const BINS = ROWS + 1; // 13

// Symmetric multipliers for bins 0..12
export const PAYOUT_TABLE: number[] = [
  16, 9, 4, 2, 1.5, 1.2, 1.0, 1.2, 1.5, 2, 4, 9, 16,
];

export function getPayoutMultiplier(binIndex: number): number {
  return PAYOUT_TABLE[binIndex] ?? 1.0;
}
