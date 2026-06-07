import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const round = await prisma.round.findUnique({ where: { id: params.id } });
    if (!round) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const { serverSeed, ...safeRound } = round;
    return NextResponse.json({
      ...safeRound,
      serverSeed: round.status === 'REVEALED' ? serverSeed : undefined,
      pathJson: JSON.parse(round.pathJson || '[]'),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
