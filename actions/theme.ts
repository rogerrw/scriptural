'use server';

import { z } from 'zod';
import { auth } from '@/auth';
import { DARK_THEME_IDS, LIGHT_THEME_IDS, VIEW_MODES } from '@/lib/theme';
import { experienceLevel } from '@/lib/experience';
import { themeLevel } from '@/lib/unlocks';
import prisma from '@/prisma';

const LightThemeSchema = z.enum(LIGHT_THEME_IDS);
const DarkThemeSchema = z.enum(DARK_THEME_IDS);
const ViewModeSchema = z.enum(VIEW_MODES);

export async function updateAppearance(input: {
  lightTheme?: string;
  darkTheme?: string;
  viewMode?: string;
}): Promise<{ success: string } | { error: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }

  const data: {
    lightTheme?: (typeof LIGHT_THEME_IDS)[number];
    darkTheme?: (typeof DARK_THEME_IDS)[number];
    viewMode?: (typeof VIEW_MODES)[number];
  } = {};

  if (input.lightTheme !== undefined) {
    const parsed = LightThemeSchema.safeParse(input.lightTheme);
    if (!parsed.success) {
      return { error: 'Choose a light theme.' };
    }
    data.lightTheme = parsed.data;
  }

  if (input.darkTheme !== undefined) {
    const parsed = DarkThemeSchema.safeParse(input.darkTheme);
    if (!parsed.success) {
      return { error: 'Choose a dark theme.' };
    }
    data.darkTheme = parsed.data;
  }

  if (input.viewMode !== undefined) {
    const parsed = ViewModeSchema.safeParse(input.viewMode);
    if (!parsed.success) {
      return { error: 'Choose light or dark.' };
    }
    data.viewMode = parsed.data;
  }

  if (
    data.lightTheme === undefined &&
    data.darkTheme === undefined &&
    data.viewMode === undefined
  ) {
    return { error: 'Choose a theme.' };
  }

  const needed = Math.max(themeLevel(data.lightTheme ?? ''), themeLevel(data.darkTheme ?? ''));
  if (needed > 1) {
    const account = await prisma.user.findUnique({
      where: { id: userId },
      select: { experience: true },
    });
    if (experienceLevel(account?.experience ?? 0).level < needed) {
      return { error: `Unlocks at level ${needed}.` };
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data,
  });

  return { success: 'Theme saved.' };
}
