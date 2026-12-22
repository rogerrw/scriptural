'use client';

import { useRouter } from 'next/navigation';

import { Button } from '@/component-library/button';
import { cn } from '@/lib/utils';
import {
  rememberAccountTab,
  rememberSettingsSection,
  settingsSectionHref,
  type SettingsSection,
} from '@/lib/settingsSection';
import type { DarkThemeId, LightThemeId, ViewMode } from '@/lib/theme';
import type { Cosmetics } from '@/lib/unlocks';
import AccountSection from './AccountSection';
import AppearanceSection from '../preferences/AppearanceSection';
import ReviewSection from '../preferences/ReviewSection';
import RewardsSection from '../preferences/RewardsSection';

export type { SettingsSection };

const SECTIONS: { id: SettingsSection; label: string }[] = [
  { id: 'account', label: 'Account' },
  { id: 'review', label: 'Review' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'notifications', label: 'Notifications' },
];

const SettingsPanel = ({
  section,
  reviewLimit,
  email,
  timezone,
  punctuationRequired,
  lightTheme,
  darkTheme,
  viewMode,
  level,
  firstCharacter,
  cosmetics,
  title,
  achievements,
}: {
  section: SettingsSection;
  reviewLimit: number;
  email: string;
  timezone: string | null;
  punctuationRequired: boolean;
  lightTheme: LightThemeId;
  darkTheme: DarkThemeId;
  viewMode: ViewMode;
  level: number;
  firstCharacter: boolean;
  cosmetics: Cosmetics;
  title: string | null;
  achievements: readonly string[];
}) => {
  const router = useRouter();

  const chooseSection = (value: SettingsSection) => {
    if (value === section) {
      return;
    }
    rememberAccountTab('settings');
    rememberSettingsSection(value);
    router.replace(settingsSectionHref(value));
  };

  return (
    <div className="flex w-full flex-col md:mx-auto md:max-w-2xl md:flex-row md:items-start">
      <nav
        aria-label="Settings sections"
        className="hidden w-52 shrink-0 flex-col gap-1 border-r pr-2 md:flex"
      >
        {SECTIONS.map((item) => {
          const selected = item.id === section;
          return (
            <Button
              key={item.id}
              type="button"
              variant="ghost"
              aria-current={selected ? 'true' : undefined}
              className={cn(
                'w-full justify-start',
                selected && 'bg-accent text-primary hover:bg-accent hover:text-primary',
              )}
              onClick={() => chooseSection(item.id)}
            >
              {item.label}
            </Button>
          );
        })}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-10 pt-4 md:gap-0 md:pl-6 md:pt-0">
        <div className={cn(section !== 'account' && 'md:hidden')}>
          <AccountSection email={email} timezone={timezone} />
        </div>
        <div className={cn(section !== 'review' && 'md:hidden')}>
          <ReviewSection
            reviewLimit={reviewLimit}
            punctuationRequired={punctuationRequired}
            firstCharacter={firstCharacter}
            level={level}
          />
        </div>
        <div className={cn(section !== 'appearance' && 'md:hidden')}>
          <AppearanceSection
            lightTheme={lightTheme}
            darkTheme={darkTheme}
            viewMode={viewMode}
            level={level}
          />
          <RewardsSection
            level={level}
            cosmetics={cosmetics}
            title={title}
            achievements={achievements}
          />
        </div>
        <div className={cn(section !== 'notifications' && 'md:hidden')}>
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Notifications</h2>
            <p>This setting is not available yet.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPanel;
