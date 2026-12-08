'use server';

import { auth } from '@/auth';
import { profileThumbnailError } from '@/lib/profileImage';
import { profileImagePath } from '@/lib/profile';
import prisma from '@/prisma';

export async function updateProfileImage(
  formData: FormData,
): Promise<{ image: string } | { error: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }

  const file = formData.get('image');
  if (!(file instanceof File)) {
    return { error: 'Choose an image.' };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const error = profileThumbnailError(bytes);
  if (error) {
    return { error };
  }

  const image = profileImagePath(Date.now());
  await prisma.user.update({
    where: { id: userId },
    data: { image, imageData: Buffer.from(bytes) },
  });

  return { image };
}
