'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { updateAppearance } from '@/actions/theme';
import { FormError, FormSuccess } from '@/app/ui/formMessage';
import { Label } from '@/component-library/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/component-library/select';
import {
  DARK_THEME_OPTIONS,
  isDarkThemeId,
  isLightThemeId,
  LIGHT_THEME_OPTIONS,
  type DarkThemeId,
  type LightThemeId,
} from '@/lib/theme';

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
      <h1 className="text-2xl font-bold">Appearance</h1>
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

export default AppearanceSection;
