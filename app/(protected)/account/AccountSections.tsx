'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { updateReviewSettings } from '@/actions/reviewSettings';
import { updateAppearance } from '@/actions/theme';
import { FormError, FormSuccess } from '@/app/ui/formMessage';
import { Button } from '@/component-library/button';
import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/component-library/select';
import type { PublicProfile } from '@/lib/profile';
import { REVIEW_LIMIT_MAX, REVIEW_LIMIT_MIN } from '@/lib/reviewSettings';
import {
  DARK_THEME_OPTIONS,
  isDarkThemeId,
  isLightThemeId,
  LIGHT_THEME_OPTIONS,
  type DarkThemeId,
  type LightThemeId,
} from '@/lib/theme';

const accountOptions = [
  'Review',
  'Appearance',
  'Profile',
  'Email',
  'Password',
  'Notifications',
] as const;

type AccountOption = (typeof accountOptions)[number];

type ReviewSectionProps = {
  reviewLimit: number;
  timezone: string | null;
};

type AccountSectionsProps = ReviewSectionProps &
  PublicProfile & {
    lightTheme: LightThemeId;
    darkTheme: DarkThemeId;
  };

const ReviewSection = ({ reviewLimit, timezone }: ReviewSectionProps) => {
  const [limit, setLimit] = useState(String(reviewLimit));
  const [zone, setZone] = useState(timezone ?? '');
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  return (
    <div id="review-settings" className="flex flex-col gap-4">
      <FormError message={error} />
      <FormSuccess message={success} />
      <div>
        <Label htmlFor="reviewLimit">Verses per review session</Label>
        <Input
          id="reviewLimit"
          type="number"
          min={REVIEW_LIMIT_MIN}
          max={REVIEW_LIMIT_MAX}
          value={limit}
          onChange={(event) => setLimit(event.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="timezone">Timezone</Label>
        <Input
          id="timezone"
          value={zone}
          onChange={(event) => setZone(event.target.value)}
          placeholder="America/Los_Angeles"
        />
      </div>
      <Button
        className="self-start"
        disabled={saving}
        onClick={() => {
          setSaving(true);
          void updateReviewSettings({
            reviewLimit: Number(limit),
            timezone: zone === '' ? undefined : zone,
          }).then((result) => {
            setSaving(false);
            setError('error' in result ? result.error : undefined);
            setSuccess('success' in result ? result.success : undefined);
          });
        }}
      >
        Save
      </Button>
    </div>
  );
};

const AppearanceSection = ({
  lightTheme,
  darkTheme,
}: {
  lightTheme: LightThemeId;
  darkTheme: DarkThemeId;
}) => {
  const router = useRouter();
  const { update } = useSession();
  const [lightSelected, setLightSelected] = useState(lightTheme);
  const [lightSaved, setLightSaved] = useState(lightTheme);
  const [lightSeen, setLightSeen] = useState(lightTheme);
  const [darkSelected, setDarkSelected] = useState(darkTheme);
  const [darkSaved, setDarkSaved] = useState(darkTheme);
  const [darkSeen, setDarkSeen] = useState(darkTheme);
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  if (lightTheme !== lightSeen) {
    setLightSeen(lightTheme);
    setLightSelected(lightTheme);
    setLightSaved(lightTheme);
  }

  if (darkTheme !== darkSeen) {
    setDarkSeen(darkTheme);
    setDarkSelected(darkTheme);
    setDarkSaved(darkTheme);
  }

  const persist = <T extends string>(
    field: 'lightTheme' | 'darkTheme',
    value: T,
    previous: T,
    setSelected: (next: T) => void,
    setSaved: (next: T) => void,
  ) => {
    setSelected(value);
    setError(undefined);
    setSuccess(undefined);
    setSaving(true);

    void (async () => {
      try {
        const result = await updateAppearance({ [field]: value });
        if ('error' in result) {
          setSelected(previous);
          setError(result.error);
          return;
        }

        const nextSession = await update({ [field]: value });
        if (!nextSession) {
          await updateAppearance({ [field]: previous });
          setSelected(previous);
          setError('Theme could not be saved.');
          return;
        }

        setSaved(value);
        setSuccess(result.success);
        router.refresh();
      } catch {
        setSelected(previous);
        setError('Theme could not be saved.');
      } finally {
        setSaving(false);
      }
    })();
  };

  const chooseLight = (value: string) => {
    if (!isLightThemeId(value) || saving) {
      return;
    }
    persist('lightTheme', value, lightSaved, setLightSelected, setLightSaved);
  };

  const chooseDark = (value: string) => {
    if (!isDarkThemeId(value) || saving) {
      return;
    }
    persist('darkTheme', value, darkSaved, setDarkSelected, setDarkSaved);
  };

  return (
    <div id="appearance-settings" className="flex flex-col gap-4">
      <FormError message={error} />
      <FormSuccess message={success} />
      <div>
        <Label htmlFor="light-theme">Light theme</Label>
        <Select value={lightSelected} disabled={saving} onValueChange={chooseLight}>
          <SelectTrigger id="light-theme" className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LIGHT_THEME_OPTIONS.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="dark-theme">Dark theme</Label>
        <Select value={darkSelected} disabled={saving} onValueChange={chooseDark}>
          <SelectTrigger id="dark-theme" className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DARK_THEME_OPTIONS.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

const ProfileSection = ({ username, memberSince }: PublicProfile) => {
  return (
    <div id="profile-settings" className="flex flex-col gap-4">
      <p>This is how your account appears to other people.</p>
      <div>
        <Label>Username</Label>
        <p className="whitespace-pre-wrap">{username}</p>
      </div>
      <div>
        <Label>Member since</Label>
        <p>{memberSince}</p>
      </div>
    </div>
  );
};

const AccountSections = ({
  reviewLimit,
  timezone,
  lightTheme,
  darkTheme,
  username,
  memberSince,
}: AccountSectionsProps) => {
  const [selected, setSelected] = useState<AccountOption>('Review');

  return (
    <div className="fadein flex gap-8">
      <nav className="flex w-48 flex-col gap-1">
        {accountOptions.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setSelected(option)}
            className={`px-3 py-2 text-left ${selected === option ? 'font-medium' : 'opacity-60'}`}
          >
            {option}
          </button>
        ))}
      </nav>
      <div className="flex flex-col gap-4">
        <p>{selected}</p>
        {selected === 'Review' ? (
          <ReviewSection reviewLimit={reviewLimit} timezone={timezone} />
        ) : selected === 'Appearance' ? (
          <AppearanceSection lightTheme={lightTheme} darkTheme={darkTheme} />
        ) : selected === 'Profile' ? (
          <ProfileSection username={username} memberSince={memberSince} />
        ) : (
          <p>This setting is not available yet.</p>
        )}
      </div>
    </div>
  );
};

export default AccountSections;
