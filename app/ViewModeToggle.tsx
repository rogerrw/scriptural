'use client';

import { useState } from 'react';
import { MoonIcon, SunIcon } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

import { updateAppearance } from '@/actions/theme';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/component-library/tooltip';
import { accountViewMode, themeMarkers, type ViewMode } from '@/lib/theme';
import { cn } from '@/lib/utils';

function applyViewMode(viewMode: ViewMode) {
  const markers = themeMarkers(viewMode);
  document.documentElement.classList.toggle('dark', markers.darkClass);
  document.body.dataset.mode = markers.dataMode;
}

export function ViewModeToggle({
  className,
  labeled = false,
}: {
  className?: string;
  labeled?: boolean;
}) {
  const router = useRouter();
  const { data: session, update } = useSession();
  const resolved = accountViewMode(session?.user?.viewMode ?? null);
  const [selected, setSelected] = useState(resolved);
  const [saved, setSaved] = useState(resolved);
  const [seen, setSeen] = useState(resolved);
  const [saving, setSaving] = useState(false);

  if (resolved !== seen) {
    setSeen(resolved);
    setSelected(resolved);
    setSaved(resolved);
  }

  if (!session?.user) {
    return null;
  }

  const choose = (viewMode: ViewMode) => {
    if (viewMode === saved || saving) {
      return;
    }

    const previous = saved;
    setSelected(viewMode);
    applyViewMode(viewMode);
    setSaving(true);

    void (async () => {
      try {
        const result = await updateAppearance({ viewMode });
        if ('error' in result) {
          setSelected(previous);
          applyViewMode(previous);
          return;
        }

        const nextSession = await update({ viewMode });
        if (!nextSession) {
          await updateAppearance({ viewMode: previous });
          setSelected(previous);
          applyViewMode(previous);
          return;
        }

        setSaved(viewMode);
        router.refresh();
      } catch {
        setSelected(previous);
        applyViewMode(previous);
      } finally {
        setSaving(false);
      }
    })();
  };

  const nextMode: ViewMode = selected === 'dark' ? 'light' : 'dark';
  const Icon = nextMode === 'light' ? SunIcon : MoonIcon;
  const label = nextMode === 'light' ? 'Toggle light mode' : 'Toggle dark mode';

  const button = (
    <button
      type="button"
      aria-label={label}
      disabled={saving}
      className={
        labeled ? className : cn('opacity-50 transition-opacity hover:opacity-100', className)
      }
      onClick={() => choose(nextMode)}
    >
      <Icon className="h-4 w-4" />
      {labeled ? label : null}
    </button>
  );

  if (labeled) {
    return button;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
