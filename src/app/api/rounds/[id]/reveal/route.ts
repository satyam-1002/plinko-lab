import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const round = await prisma.round.findUnique({ where: { id: params.id } });
    if (!round) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (round.status !== 'STARTED') {
      return NextResponse.json({ error: 'Round not in STARTED state' }, { status: 400 });
    }

    const updated = await prisma.round.update({
      where: { id: params.id },
      data: {
        status: 'REVEALED',
        revealedAt: new Date(),
      },
    });

    return NextResponse.json({ serverSeed: updated.serverSeed });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
