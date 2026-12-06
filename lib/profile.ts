import { accountTimeZone } from './reviewSettings.ts';

export type PublicProfile = {
  username: string;
  memberSince: string;
};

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
