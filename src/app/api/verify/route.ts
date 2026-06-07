import { NextRequest, NextResponse } from 'next/server';
import { computeCommit, computeCombinedSeed } from '@/lib/crypto';
import { runRound } from '@/lib/engine';
import { prisma } from '@/lib/db';

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const serverSeed = searchParams.get('serverSeed') ?? '';
  const clientSeed = searchParams.get('clientSeed') ?? '';
  const nonce = searchParams.get('nonce') ?? '';
  const dropColumnRaw = searchParams.get('dropColumn') ?? '6';
  const roundId = searchParams.get('roundId') ?? '';

  if (!serverSeed || !nonce) {
    return NextResponse.json({ error: 'serverSeed and nonce required' }, { status: 400 });
  }

  const dropColumn = parseInt(dropColumnRaw, 10);
  if (isNaN(dropColumn) || dropColumn < 0 || dropColumn > 12) {
    return NextResponse.json({ error: 'dropColumn must be 0-12' }, { status: 400 });
  }

  const commitHex = computeCommit(serverSeed, nonce);
  const combinedSeed = computeCombinedSeed(serverSeed, clientSeed, nonce);
  const { pegMap, path } = runRound(combinedSeed, dropColumn);

  let match: boolean | null = null;
  let storedRound = null;

  if (roundId) {
    try {
      const round = await prisma.round.findUnique({ where: { id: roundId } });
      if (round && round.status === 'REVEALED') {
        storedRound = {
          id: round.id,
          binIndex: round.binIndex,
          commitHex: round.commitHex,
          pegMapHash: round.pegMapHash,
        };
        match =
          round.commitHex === commitHex &&
          round.binIndex === path.binIndex &&
          round.pegMapHash === pegMap.hash;
      }
    } catch {
      // ignore db errors for verifier
    }
  }

  return NextResponse.json({
    commitHex,
    combinedSeed,
    pegMapHash: pegMap.hash,
    binIndex: path.binIndex,
    decisions: path.decisions,
    match,
    storedRound,
  });
}
