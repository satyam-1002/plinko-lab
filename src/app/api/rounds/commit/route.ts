import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateServerSeed, generateNonce, computeCommit } from '@/lib/crypto';

export async function POST(_req: NextRequest) {
  try {
    const serverSeed = generateServerSeed();
    const nonce = generateNonce();
    const commitHex = computeCommit(serverSeed, nonce);

    const round = await prisma.round.create({
      data: {
        status: 'CREATED',
        nonce,
        commitHex,
        serverSeed, // stored server-side, NOT returned here
      },
    });

    return NextResponse.json({
      roundId: round.id,
      commitHex: round.commitHex,
      nonce: round.nonce,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
