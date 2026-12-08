import { accountTimeZone } from './reviewSettings.ts';

export type PublicProfile = {
  username: string;
  memberSince: string;
};

export function profileInitial(name: string | null | undefined): string {
  const trimmed = name?.trim() ?? '';
  const first = Array.from(trimmed)[0];
  if (!first) {
    return '?';
  }
  return first.toUpperCase();
}

export function profileImageUrl(image: string | null | undefined): string | null {
  if (typeof image !== 'string') {
    return null;
  }

  const trimmed = image.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function publicProfile(account: {
  name: string;
  created_at: Date;
  timezone: string | null;
}): PublicProfile {
  const memberSince = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: accountTimeZone(account.timezone),
  }).format(account.created_at);

  return {
    username: account.name,
    memberSince,
  };
}
