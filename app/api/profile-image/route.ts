import { NextResponse } from 'next/server';

import { auth } from '@/auth';
import prisma from '@/prisma';

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return new NextResponse(null, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { imageData: true },
  });
  if (!user?.imageData || user.imageData.byteLength === 0) {
    return new NextResponse(null, { status: 404 });
  }

  return new NextResponse(Buffer.from(user.imageData), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}
