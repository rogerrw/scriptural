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

const STORED_PROFILE_IMAGE = /^\/api\/profile-image(\/[\w-]+)?\?v=\d{1,16}$/;

export function profileImagePath(version: number): string {
  if (!Number.isSafeInteger(version) || version < 0) {
    throw new Error('Profile image version must be a non-negative integer.');
  }
  return `/api/profile-image?v=${version}`;
}

export function profileImageUrl(image: string | null | undefined): string | null {
  if (typeof image !== 'string') {
    return null;
  }

  const trimmed = image.trim();
  if (!trimmed) {
    return null;
  }

  if (STORED_PROFILE_IMAGE.test(trimmed)) {
    return trimmed;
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

// A stored upload path serves the signed-in person's own picture, so name the owner in it.
export function memberImageUrl(userId: string, image: string | null | undefined): string | null {
  const url = profileImageUrl(image);
  return url?.startsWith('/api/profile-image?')
    ? url.replace('/api/profile-image?', `/api/profile-image/${encodeURIComponent(userId)}?`)
    : url;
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
