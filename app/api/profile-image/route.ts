import { NextResponse } from 'next/server';

import { auth } from '@/auth';
import { profileImageResponse } from './image';

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return new NextResponse(null, { status: 401 });
  }

  return profileImageResponse(userId);
}
