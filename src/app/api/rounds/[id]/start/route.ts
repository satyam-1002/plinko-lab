import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computeCombinedSeed } from '@/lib/crypto';
import { runRound, getPayoutMultiplier, ROWS } from '@/lib/engine';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const body = await req.json();
    const { clientSeed, betCents, dropColumn } = body;

    if (typeof clientSeed !== 'string' || clientSeed.trim() === '') {
      return NextResponse.json({ error: 'clientSeed required' }, { status: 400 });
    }
    if (typeof betCents !== 'number' || betCents <= 0) {
      return NextResponse.json({ error: 'betCents must be positive' }, { status: 400 });
    }
    if (typeof dropColumn !== 'number' || dropColumn < 0 || dropColumn > 12) {
      return NextResponse.json({ error: 'dropColumn must be 0-12' }, { status: 400 });
    }

    const round = await prisma.round.findUnique({ where: { id: params.id } });
    if (!round) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (round.status !== 'CREATED') {
      return NextResponse.json({ error: 'Round already started' }, { status: 400 });
    }
    if (!round.serverSeed) {
      return NextResponse.json({ error: 'Server seed missing' }, { status: 500 });
    }

    const combinedSeed = computeCombinedSeed(round.serverSeed, clientSeed, round.nonce);
    const { pegMap, path } = runRound(combinedSeed, dropColumn);
    const payoutMultiplier = getPayoutMultiplier(path.binIndex);

    const updated = await prisma.round.update({
      where: { id: params.id },
      data: {
        status: 'STARTED',
        clientSeed: clientSeed.trim(),
        combinedSeed,
        pegMapHash: pegMap.hash,
        dropColumn,
        binIndex: path.binIndex,
        payoutMultiplier,
        betCents,
        pathJson: JSON.stringify(path.decisions),
        rows: ROWS,
      },
    });

    return NextResponse.json({
      roundId: updated.id,
      pegMapHash: updated.pegMapHash,
      rows: updated.rows,
      binIndex: path.binIndex,
      payoutMultiplier,
      decisions: path.decisions,
      pegMap: pegMap.rows,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
