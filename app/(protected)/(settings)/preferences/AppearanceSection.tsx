'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { MoonIcon, SunIcon } from 'lucide-react';
import { updateAppearance } from '@/actions/theme';
import { Label } from '@/component-library/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/component-library/select';
import { toast } from '@/component-library/toast/use-toast';
import { ToggleGroup, ToggleGroupItem } from '@/component-library/toggle-group';
import {
  DARK_THEME_OPTIONS,
  isDarkThemeId,
  isLightThemeId,
  LIGHT_THEME_OPTIONS,
  themeMarkers,
  type DarkThemeId,
  type LightThemeId,
  type ViewMode,
} from '@/lib/theme';
import { themeLevel } from '@/lib/unlocks';

function applyViewMode(viewMode: ViewMode) {
  const markers = themeMarkers(viewMode);
  document.documentElement.classList.toggle('dark', markers.darkClass);
  document.body.dataset.mode = markers.dataMode;
}

const stackedToggleClass =
  'h-auto min-h-10 w-full flex-col gap-1 whitespace-normal px-2 py-2 text-center md:h-10 md:w-auto md:flex-row md:gap-2 md:whitespace-nowrap md:px-3';

const AppearanceSection = ({
  lightTheme,
  darkTheme,
  viewMode,
  level,
}: {
  lightTheme: LightThemeId;
  darkTheme: DarkThemeId;
  viewMode: ViewMode;
  level: number;
}) => {
  const router = useRouter();
  const { update } = useSession();
  const [lightSelected, setLightSelected] = useState(lightTheme);
  const [lightSaved, setLightSaved] = useState(lightTheme);
  const [lightSeen, setLightSeen] = useState(lightTheme);
  const [darkSelected, setDarkSelected] = useState(darkTheme);
  const [darkSaved, setDarkSaved] = useState(darkTheme);
  const [darkSeen, setDarkSeen] = useState(darkTheme);
  const [modeSelected, setModeSelected] = useState(viewMode);
  const [modeSaved, setModeSaved] = useState(viewMode);
  const [modeSeen, setModeSeen] = useState(viewMode);
  const [saving, setSaving] = useState(false);

  if (viewMode !== modeSeen) {
    setModeSeen(viewMode);
    setModeSelected(viewMode);
    setModeSaved(viewMode);
  }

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
    setSaving(true);

    void (async () => {
      try {
        const result = await updateAppearance({ [field]: value });
        if ('error' in result) {
          setSelected(previous);
          toast({ variant: 'error', description: result.error });
          return;
        }

        const nextSession = await update({ [field]: value });
        if (!nextSession) {
          await updateAppearance({ [field]: previous });
          setSelected(previous);
          toast({ variant: 'error', description: 'Theme could not be saved.' });
          return;
        }

        setSaved(value);
        router.refresh();
      } catch {
        setSelected(previous);
        toast({ variant: 'error', description: 'Theme could not be saved.' });
      } finally {
        setSaving(false);
      }
    })();
  };

  const chooseMode = (value: string) => {
    if (value !== 'light' && value !== 'dark') {
      return;
    }
    if (value === modeSaved || saving) {
      return;
    }

    const previous = modeSaved;
    setModeSelected(value);
    applyViewMode(value);
    setSaving(true);

    void (async () => {
      try {
        const result = await updateAppearance({ viewMode: value });
        if ('error' in result) {
          setModeSelected(previous);
          applyViewMode(previous);
          toast({ variant: 'error', description: result.error });
          return;
        }

        const nextSession = await update({ viewMode: value });
        if (!nextSession) {
          await updateAppearance({ viewMode: previous });
          setModeSelected(previous);
          applyViewMode(previous);
          toast({ variant: 'error', description: 'Theme could not be saved.' });
          return;
        }

        setModeSaved(value);
        router.refresh();
      } catch {
        setModeSelected(previous);
        applyViewMode(previous);
        toast({ variant: 'error', description: 'Theme could not be saved.' });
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
      <h2 className="text-lg font-semibold">Appearance</h2>
      <div>
        <Label id="view-mode-label">View mode</Label>
        <ToggleGroup
          type="single"
          variant="outline"
          className="mt-2 grid w-full grid-cols-2 items-stretch gap-2 md:flex md:w-auto md:items-center md:justify-start"
          value={modeSelected}
          disabled={saving}
          aria-labelledby="view-mode-label"
          onValueChange={chooseMode}
        >
          <ToggleGroupItem value="light" className={stackedToggleClass}>
            <SunIcon />
            Light
          </ToggleGroupItem>
          <ToggleGroupItem value="dark" className={stackedToggleClass}>
            <MoonIcon />
            Dark
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="flex flex-col gap-4">
        <h3 className="text-base font-semibold">Themes</h3>
        <div>
          <Label htmlFor="light-theme">Light theme</Label>
          <Select value={lightSelected} disabled={saving} onValueChange={chooseLight}>
            <SelectTrigger id="light-theme" className="w-full md:max-w-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LIGHT_THEME_OPTIONS.map((option) => (
                <SelectItem
                  key={option.id}
                  value={option.id}
                  disabled={themeLevel(option.id) > level}
                >
                  {option.label}
                  {themeLevel(option.id) > level ? ` (level ${themeLevel(option.id)})` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="dark-theme">Dark theme</Label>
          <Select value={darkSelected} disabled={saving} onValueChange={chooseDark}>
            <SelectTrigger id="dark-theme" className="w-full md:max-w-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DARK_THEME_OPTIONS.map((option) => (
                <SelectItem
                  key={option.id}
                  value={option.id}
                  disabled={themeLevel(option.id) > level}
                >
                  {option.label}
                  {themeLevel(option.id) > level ? ` (level ${themeLevel(option.id)})` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
};

export default AppearanceSection;
