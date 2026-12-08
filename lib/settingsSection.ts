export const SETTINGS_SECTIONS = ['account', 'review', 'appearance', 'notifications'] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export const PROFILE_TABS = ['settings', 'stats', 'friends'] as const;

export type ProfileTab = (typeof PROFILE_TABS)[number];

export const SETTINGS_SECTION_COOKIE = 'settings-section';

export const ACCOUNT_TAB_COOKIE = 'account-tab';

export function parseSettingsSection(value: string | null | undefined): SettingsSection | null {
  if (
    value === 'account' ||
    value === 'review' ||
    value === 'appearance' ||
    value === 'notifications'
  ) {
    return value;
  }
  return null;
}

export function settingsSectionHref(section: SettingsSection): string {
  return `/account?tab=settings&section=${section}`;
}

export function parseAccountTab(value: string | null | undefined): ProfileTab | null {
  if (value === 'settings' || value === 'stats' || value === 'friends') {
    return value;
  }
  return null;
}

export function accountTabHref(tab: ProfileTab, section: SettingsSection): string {
  if (tab === 'settings') {
    return settingsSectionHref(section);
  }
  return `/account?tab=${tab}`;
}

export function settingsSectionCookie(section: SettingsSection): string {
  return `${SETTINGS_SECTION_COOKIE}=${section}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function rememberSettingsSection(section: SettingsSection) {
  document.cookie = settingsSectionCookie(section);
}

export function accountTabCookie(tab: ProfileTab): string {
  return `${ACCOUNT_TAB_COOKIE}=${tab}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function rememberAccountTab(tab: ProfileTab) {
  document.cookie = accountTabCookie(tab);
}
