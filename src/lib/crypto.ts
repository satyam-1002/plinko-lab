import { createHash, randomBytes } from 'crypto';

// ─── SHA-256 ─────────────────────────────────────────────────────────────────

export function sha256(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

// ─── xorshift32 PRNG ─────────────────────────────────────────────────────────
// Seeded from the first 4 bytes (big-endian) of a hex combinedSeed.
// Returns values in [0, 1) matching the spec.

export class Xorshift32 {
  private state: number;

  constructor(seed: number) {
    // Ensure non-zero seed (xorshift32 fails with 0)
    this.state = seed >>> 0 || 1;
  }

  /** Single xorshift32 step; returns updated 32-bit unsigned integer */
  next(): number {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state;
  }

  /** Returns a float in [0, 1) */
  rand(): number {
    return this.next() / 0x100000000; // divide by 2^32
  }
}

/** Build an Xorshift32 seeded from the first 4 bytes (big-endian) of a hex string */
export function prngFromHex(hexSeed: string): Xorshift32 {
  const seed = parseInt(hexSeed.slice(0, 8), 16);
  return new Xorshift32(seed);
}

// ─── Commit-Reveal ────────────────────────────────────────────────────────────

export function generateServerSeed(): string {
  return randomBytes(32).toString('hex');
}

export function generateNonce(): string {
  return Math.floor(Math.random() * 1_000_000).toString();
}

export function computeCommit(serverSeed: string, nonce: string): string {
  return sha256(`${serverSeed}:${nonce}`);
}

export function computeCombinedSeed(
  serverSeed: string,
  clientSeed: string,
  nonce: string,
): string {
  return sha256(`${serverSeed}:${clientSeed}:${nonce}`);
}
