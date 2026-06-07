import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(req: NextRequest) {
  const limit = Math.min(
    parseInt(req.nextUrl.searchParams.get('limit') ?? '20', 10),
    50,
  );

  const rounds = await prisma.round.findMany({
    where: { status: 'REVEALED' },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      createdAt: true,
      nonce: true,
      commitHex: true,
      clientSeed: true,
      combinedSeed: true,
      pegMapHash: true,
      dropColumn: true,
      binIndex: true,
      payoutMultiplier: true,
      betCents: true,
    },
  });

  return NextResponse.json({ rounds });
}
