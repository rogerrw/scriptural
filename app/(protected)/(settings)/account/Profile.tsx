'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3Icon, SlidersHorizontalIcon, UsersIcon } from 'lucide-react';

import ProfileMark from '@/component-library/profile-mark';
import ProfileSummary from '@/component-library/profile-summary';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/component-library/tabs';
import {
  accountTabHref,
  rememberAccountTab,
  rememberSettingsSection,
  settingsSectionHref,
} from '@/lib/settingsSection';
import type { CosmeticValue } from '@/lib/unlocks';
import ProfileImageEditor from './ProfileImageEditor';
import type { SettingsSection } from './SettingsPanel';

export type ProfileTab = 'settings' | 'stats' | 'friends';

const tabTriggerClass =
  'h-full flex-col gap-1 data-[state=active]:text-primary md:flex-row md:gap-2 md:px-8';

const Profile = ({
  tab,
  tabSpecified,
  section,
  sectionSpecified,
  username,
  memberSince,
  image,
  experience,
  title,
  frame,
  children,
}: {
  tab: ProfileTab;
  tabSpecified: boolean;
  section: SettingsSection;
  sectionSpecified: boolean;
  username: string;
  memberSince: string;
  image: string | null;
  experience: number;
  title: string | null;
  frame: CosmeticValue<'profileFrame'>;
  children: ReactNode;
}) => {
  const router = useRouter();
  const [shownImage, setShownImage] = useState(image);
  const [seenImage, setSeenImage] = useState(image);
  if (image !== seenImage) {
    setSeenImage(image);
    setShownImage(image);
  }

  useEffect(() => {
    rememberAccountTab(tab);
    if (tab === 'settings') {
      rememberSettingsSection(section);
    }
    const addressIsExplicit = tabSpecified && (tab !== 'settings' || sectionSpecified);
    if (addressIsExplicit) {
      return;
    }
    const href = accountTabHref(tab, section);
    if (`${window.location.pathname}${window.location.search}` !== href) {
      router.replace(href);
    }
  }, [router, section, sectionSpecified, tab, tabSpecified]);

  const chooseTab = (value: string) => {
    if (value !== 'settings' && value !== 'stats' && value !== 'friends') {
      return;
    }
    rememberAccountTab(value);
    if (value === 'settings') {
      router.replace(settingsSectionHref(section));
      return;
    }
    router.replace(`/account?tab=${value}`);
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-8">
      <ProfileSummary
        username={username}
        title={title}
        memberSince={memberSince}
        experience={experience}
        mark={
          <>
            <ProfileMark
              name={username}
              image={shownImage}
              frame={frame}
              className="size-20 text-2xl md:size-24 md:text-3xl"
            />
            <ProfileImageEditor onSaved={setShownImage} />
          </>
        }
      />
      <Tabs value={tab} onValueChange={chooseTab} className="min-w-0">
        <TabsList className="grid h-16 w-full grid-cols-3 md:mx-auto md:h-11 md:max-w-2xl">
          <TabsTrigger value="stats" className={tabTriggerClass}>
            <BarChart3Icon className="size-4" />
            Stats
          </TabsTrigger>
          <TabsTrigger value="friends" className={tabTriggerClass}>
            <UsersIcon className="size-4" />
            Friends
          </TabsTrigger>
          <TabsTrigger value="settings" className={tabTriggerClass}>
            <SlidersHorizontalIcon className="size-4" />
            Settings
          </TabsTrigger>
        </TabsList>
        <TabsContent value="stats">{tab === 'stats' ? children : null}</TabsContent>
        <TabsContent value="friends">{tab === 'friends' ? children : null}</TabsContent>
        <TabsContent value="settings">{tab === 'settings' ? children : null}</TabsContent>
      </Tabs>
    </div>
  );
};

export default Profile;
