'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3Icon, SlidersHorizontalIcon, UsersIcon } from 'lucide-react';

import ProfileMark from '@/component-library/profile-mark';
import { Progress } from '@/component-library/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/component-library/tabs';
import {
  accountTabHref,
  rememberAccountTab,
  rememberSettingsSection,
  settingsSectionHref,
} from '@/lib/settingsSection';
import type { DarkThemeId, LightThemeId, ViewMode } from '@/lib/theme';
import ProfileImageEditor from './ProfileImageEditor';
import SettingsPanel, { type SettingsSection } from './SettingsPanel';

const PLACEHOLDER_LEVEL = 1;
const PLACEHOLDER_EXPERIENCE = 0;
const PLACEHOLDER_NEXT_LEVEL = 100;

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
  email,
  reviewLimit,
  timezone,
  punctuationRequired,
  lightTheme,
  darkTheme,
  viewMode,
}: {
  tab: ProfileTab;
  tabSpecified: boolean;
  section: SettingsSection;
  sectionSpecified: boolean;
  username: string;
  memberSince: string;
  image: string | null;
  email: string;
  reviewLimit: number;
  timezone: string | null;
  punctuationRequired: boolean;
  lightTheme: LightThemeId;
  darkTheme: DarkThemeId;
  viewMode: ViewMode;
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
    <div className="flex w-full flex-col gap-8">
      <div className="flex w-full items-center gap-4 md:mx-auto md:max-w-2xl md:gap-8">
        <div className="flex shrink-0 flex-col items-center">
          <ProfileMark
            name={username}
            image={shownImage}
            className="size-20 text-2xl md:size-24 md:text-3xl"
          />
          <ProfileImageEditor onSaved={setShownImage} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <h1 className="whitespace-pre-wrap text-xl font-semibold">{username}</h1>
            <p className="text-sm text-muted-foreground">Member since {memberSince}</p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-sm">Level {PLACEHOLDER_LEVEL}</p>
            <Progress
              value={(PLACEHOLDER_EXPERIENCE / PLACEHOLDER_NEXT_LEVEL) * 100}
              aria-label={`Level ${PLACEHOLDER_LEVEL}, ${PLACEHOLDER_EXPERIENCE} of ${PLACEHOLDER_NEXT_LEVEL} experience`}
            />
            <p className="text-xs text-muted-foreground">
              {PLACEHOLDER_EXPERIENCE} / {PLACEHOLDER_NEXT_LEVEL} XP to level{' '}
              {PLACEHOLDER_LEVEL + 1}
            </p>
          </div>
        </div>
      </div>
      <Tabs value={tab} onValueChange={chooseTab}>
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
        <TabsContent value="stats" />
        <TabsContent value="friends" />
        <TabsContent value="settings">
          <SettingsPanel
            section={section}
            reviewLimit={reviewLimit}
            email={email}
            timezone={timezone}
            punctuationRequired={punctuationRequired}
            lightTheme={lightTheme}
            darkTheme={darkTheme}
            viewMode={viewMode}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Profile;
