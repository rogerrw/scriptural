import { auth } from '@/auth';
import { publicProfile } from '@/lib/profile';
import { punctuationRequired } from '@/lib/reviewSettings';
import { accountDarkTheme, accountLightTheme, accountViewMode } from '@/lib/theme';
import prisma from '@/prisma';
import Profile, { type ProfileTab } from './Profile';
import { type SettingsSection } from './SettingsPanel';

type SearchParams = { [key: string]: string | string[] | undefined };

function profileTab(value: string | string[] | undefined): ProfileTab {
  const tab = Array.isArray(value) ? value[0] : value;
  if (tab === 'stats') {
    return 'stats';
  }
  return 'settings';
}

function settingsSection(value: string | string[] | undefined): SettingsSection {
  const section = Array.isArray(value) ? value[0] : value;
  if (section === 'review' || section === 'appearance' || section === 'notifications') {
    return section;
  }
  return 'account';
}

const AccountPage = async ({ searchParams }: { searchParams: Promise<SearchParams> }) => {
  const params = await searchParams;
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Account settings rendered without session.user.id');
  }

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      created_at: true,
      timezone: true,
      reviewLimit: true,
      image: true,
      lightTheme: true,
      darkTheme: true,
      viewMode: true,
      punctuationRequired: true,
    },
  });
  if (!account) {
    throw new Error('Account settings rendered without an account');
  }

  const profile = publicProfile(account);

  return (
    <div className="fadein flex w-full flex-col gap-4">
      <Profile
        tab={profileTab(params.tab)}
        section={settingsSection(params.section)}
        username={profile.username}
        memberSince={profile.memberSince}
        image={account.image}
        email={account.email}
        reviewLimit={account.reviewLimit}
        timezone={account.timezone}
        punctuationRequired={punctuationRequired(account.punctuationRequired)}
        lightTheme={accountLightTheme(account.lightTheme)}
        darkTheme={accountDarkTheme(account.darkTheme)}
        viewMode={accountViewMode(account.viewMode)}
      />
    </div>
  );
};

export default AccountPage;
