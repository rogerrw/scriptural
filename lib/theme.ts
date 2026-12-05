export const THEME_IDS = ['dark', 'paper'] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const THEME_OPTIONS: readonly { readonly id: ThemeId; readonly label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'paper', label: 'Paper' },
];

export function isThemeId(stored: string): stored is ThemeId {
  return (THEME_IDS as readonly string[]).includes(stored);
}

export function accountTheme(stored: string | null): ThemeId {
  if (stored !== null && isThemeId(stored)) {
    return stored;
  }
  return 'dark';
}

export function themeMarkers(theme: ThemeId): { darkClass: boolean; dataMode: 'dark' | 'light' } {
  if (theme === 'dark') {
    return { darkClass: true, dataMode: 'dark' };
  }
  return { darkClass: false, dataMode: 'light' };
}
