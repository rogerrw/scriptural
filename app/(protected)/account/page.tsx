import { auth } from '@/auth';
import { publicProfile } from '@/lib/profile';
import { accountDarkTheme, accountLightTheme } from '@/lib/theme';
import prisma from '@/prisma';
import AccountSections from './AccountSections';

const AccountPage = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Account settings rendered without session.user.id');
  }

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      reviewLimit: true,
      timezone: true,
      lightTheme: true,
      darkTheme: true,
      name: true,
      created_at: true,
    },
  });
  if (!account) {
    throw new Error('Account settings rendered without an account');
  }

  const profile = publicProfile(account);

  return (
    <AccountSections
      reviewLimit={account.reviewLimit}
      timezone={account.timezone}
      lightTheme={accountLightTheme(account.lightTheme)}
      darkTheme={accountDarkTheme(account.darkTheme)}
      username={profile.username}
      memberSince={profile.memberSince}
    />
  );
};

export default AccountPage;
