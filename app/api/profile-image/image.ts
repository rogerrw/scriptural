import { NextResponse } from 'next/server';

import prisma from '@/prisma';

export async function profileImageResponse(userId: string) {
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
