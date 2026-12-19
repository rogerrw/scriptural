export const VIEW_MODES = ['light', 'dark'] as const;

export type ViewMode = (typeof VIEW_MODES)[number];

export const LIGHT_THEME_IDS = ['sumi-e', 'galilee'] as const;

export type LightThemeId = (typeof LIGHT_THEME_IDS)[number];

export const DARK_THEME_IDS = ['dark', 'gethsemane'] as const;

export type DarkThemeId = (typeof DARK_THEME_IDS)[number];

export const LIGHT_THEME_OPTIONS: readonly { readonly id: LightThemeId; readonly label: string }[] =
  [
    { id: 'sumi-e', label: 'Sumi-e' },
    { id: 'galilee', label: 'Galilee' },
  ];

export const DARK_THEME_OPTIONS: readonly { readonly id: DarkThemeId; readonly label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'gethsemane', label: 'Gethsemane' },
];

export function isViewMode(stored: string): stored is ViewMode {
  return (VIEW_MODES as readonly string[]).includes(stored);
}

export function isLightThemeId(stored: string): stored is LightThemeId {
  return (LIGHT_THEME_IDS as readonly string[]).includes(stored);
}

export function isDarkThemeId(stored: string): stored is DarkThemeId {
  return (DARK_THEME_IDS as readonly string[]).includes(stored);
}

export function accountViewMode(stored: string | null): ViewMode {
  if (stored !== null && isViewMode(stored)) {
    return stored;
  }
  return 'dark';
}

export function accountLightTheme(stored: string | null): LightThemeId {
  if (stored !== null && isLightThemeId(stored)) {
    return stored;
  }
  return 'sumi-e';
}

export function accountDarkTheme(stored: string | null): DarkThemeId {
  if (stored !== null && isDarkThemeId(stored)) {
    return stored;
  }
  return 'dark';
}

export function themeMarkers(viewMode: ViewMode): { darkClass: boolean; dataMode: ViewMode } {
  if (viewMode === 'light') {
    return { darkClass: false, dataMode: 'light' };
  }
  return { darkClass: true, dataMode: 'dark' };
}
