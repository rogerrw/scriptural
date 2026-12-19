import { NextResponse } from 'next/server';

import { auth } from '@/auth';
import { loadReceivedRequests } from '@/lib/friendship';
import prisma from '@/prisma';

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return new NextResponse(null, { status: 401 });
  }

  return NextResponse.json(
    { requests: await loadReceivedRequests(prisma, userId) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
