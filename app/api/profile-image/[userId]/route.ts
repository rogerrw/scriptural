import { NextResponse } from 'next/server';

import { auth } from '@/auth';
import { profileImageResponse } from '../image';

export async function GET(_request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse(null, { status: 401 });
  }

  return profileImageResponse((await params).userId);
}
