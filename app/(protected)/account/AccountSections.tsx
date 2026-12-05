'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { updateReviewSettings } from '@/actions/reviewSettings';
import { updateTheme } from '@/actions/theme';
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
import { REVIEW_LIMIT_MAX, REVIEW_LIMIT_MIN } from '@/lib/reviewSettings';
import { isThemeId, THEME_OPTIONS, themeMarkers, type ThemeId } from '@/lib/theme';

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

type AccountSectionsProps = ReviewSectionProps & {
  theme: ThemeId;
};

function applyDocumentTheme(theme: ThemeId) {
  const markers = themeMarkers(theme);
  document.documentElement.classList.toggle('dark', markers.darkClass);
  document.body.dataset.mode = markers.dataMode;
}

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

const AppearanceSection = ({ theme }: { theme: ThemeId }) => {
  const router = useRouter();
  const { update } = useSession();
  const [selected, setSelected] = useState(theme);
  const [saved, setSaved] = useState(theme);
  const [seen, setSeen] = useState(theme);
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  if (theme !== seen) {
    setSeen(theme);
    setSelected(theme);
    setSaved(theme);
  }

  const chooseTheme = (value: string) => {
    if (!isThemeId(value) || saving) {
      return;
    }

    const previous = saved;
    setSelected(value);
    setError(undefined);
    setSuccess(undefined);
    applyDocumentTheme(value);
    setSaving(true);

    void (async () => {
      try {
        const result = await updateTheme(value);
        if ('error' in result) {
          setSelected(previous);
          applyDocumentTheme(previous);
          setError(result.error);
          return;
        }

        const nextSession = await update({ theme: value });
        if (!nextSession) {
          await updateTheme(previous);
          setSelected(previous);
          applyDocumentTheme(previous);
          setError('Theme could not be saved.');
          return;
        }

        setSaved(value);
        setSuccess(result.success);
        router.refresh();
      } catch {
        applyDocumentTheme(previous);
        setSelected(previous);
        setError('Theme could not be saved.');
      } finally {
        setSaving(false);
      }
    })();
  };

  return (
    <div id="appearance-settings" className="flex flex-col gap-4">
      <FormError message={error} />
      <FormSuccess message={success} />
      <div>
        <Label htmlFor="theme">Theme</Label>
        <Select value={selected} disabled={saving} onValueChange={chooseTheme}>
          <SelectTrigger id="theme" className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {THEME_OPTIONS.map((option) => (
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

const AccountSections = ({ reviewLimit, timezone, theme }: AccountSectionsProps) => {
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
          <AppearanceSection theme={theme} />
        ) : (
          <p>This setting is not available yet.</p>
        )}
      </div>
    </div>
  );
};

export default AccountSections;
