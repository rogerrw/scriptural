import { cookies } from 'next/headers';

import { auth } from '@/auth';
import { publicProfile } from '@/lib/profile';
import { punctuationRequired } from '@/lib/reviewSettings';
import {
  ACCOUNT_TAB_COOKIE,
  parseAccountTab,
  parseSettingsSection,
  SETTINGS_SECTION_COOKIE,
} from '@/lib/settingsSection';
import { accountDarkTheme, accountLightTheme, accountViewMode } from '@/lib/theme';
import { achievementById } from '@/lib/achievements';
import { experienceLevel } from '@/lib/experience';
import { accountCosmetics } from '@/lib/unlocks';
import prisma from '@/prisma';
import AccountStats from './AccountStats';
import FriendsPanel from './FriendsPanel';
import Profile from './Profile';
import SettingsPanel from './SettingsPanel';

type SearchParams = { [key: string]: string | string[] | undefined };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const AccountPage = async ({ searchParams }: { searchParams: Promise<SearchParams> }) => {
  const params = await searchParams;
  const requestedTab = parseAccountTab(first(params.tab));
  const requestedSection = parseSettingsSection(first(params.section));
  const cookieStore = await cookies();
  const rememberedTab = parseAccountTab(cookieStore.get(ACCOUNT_TAB_COOKIE)?.value);
  const rememberedSection = parseSettingsSection(cookieStore.get(SETTINGS_SECTION_COOKIE)?.value);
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
      experience: true,
      lightTheme: true,
      darkTheme: true,
      viewMode: true,
      punctuationRequired: true,
      firstCharacter: true,
      caretStyle: true,
      typingFont: true,
      completionEffect: true,
      profileFrame: true,
      title: true,
      achievements: { select: { achievementId: true } },
    },
  });
  if (!account) {
    throw new Error('Account settings rendered without an account');
  }

  const cosmetics = accountCosmetics(account);
  const profile = publicProfile(account);
  const tab = requestedTab ?? rememberedTab ?? 'settings';
  const section = requestedSection ?? rememberedSection ?? 'account';

  return (
    <div className="fadein flex w-full min-w-0 flex-col gap-4">
      <Profile
        tab={tab}
        tabSpecified={requestedTab !== null}
        section={section}
        sectionSpecified={requestedSection !== null}
        username={profile.username}
        memberSince={profile.memberSince}
        image={account.image}
        experience={account.experience}
        title={achievementById(account.title)?.name ?? null}
        frame={cosmetics.profileFrame}
      >
        {tab === 'stats' ? <AccountStats /> : null}
        {tab === 'friends' ? <FriendsPanel /> : null}
        {tab === 'settings' ? (
          <SettingsPanel
            section={section}
            reviewLimit={account.reviewLimit}
            email={account.email}
            timezone={account.timezone}
            punctuationRequired={punctuationRequired(account.punctuationRequired)}
            lightTheme={accountLightTheme(account.lightTheme)}
            darkTheme={accountDarkTheme(account.darkTheme)}
            viewMode={accountViewMode(account.viewMode)}
            level={experienceLevel(account.experience).level}
            firstCharacter={account.firstCharacter}
            cosmetics={cosmetics}
            title={account.title}
            achievements={account.achievements.map(({ achievementId }) => achievementId)}
          />
        ) : null}
      </Profile>
    </div>
  );
};

export default AccountPage;
