'use server';

import { z } from 'zod';
import { auth } from '@/auth';
import { THEME_IDS } from '@/lib/theme';
import prisma from '@/prisma';

const ThemeSchema = z.enum(THEME_IDS);

export async function updateTheme(theme: string): Promise<{ success: string } | { error: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }

  const parsed = ThemeSchema.safeParse(theme);
  if (!parsed.success) {
    return { error: 'Choose Dark or Paper.' };
  }

  await prisma.user.update({
    where: { id: userId },
    data: { theme: parsed.data },
  });

  return { success: 'Theme saved.' };
}
