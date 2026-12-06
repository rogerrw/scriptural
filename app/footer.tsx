'use client';
import React, { useState } from 'react';
import {
  FileTextIcon,
  HandHeartIcon,
  InfoIcon,
  MoonIcon,
  ShieldCheckIcon,
  SunIcon,
} from 'lucide-react';
import { useSession } from 'next-auth/react';

import { updateAppearance } from '@/actions/theme';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/component-library/tooltip';
import { accountViewMode, themeMarkers, type ViewMode } from '@/lib/theme';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

function applyViewMode(viewMode: ViewMode) {
  const markers = themeMarkers(viewMode);
  document.documentElement.classList.toggle('dark', markers.darkClass);
  document.body.dataset.mode = markers.dataMode;
}

const ViewModeToggle = () => {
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

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label}
            disabled={saving}
            className="ml-auto opacity-50 transition-opacity hover:opacity-100"
            onClick={() => choose(nextMode)}
          >
            <Icon className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

const Footer = () => {
  const currentPath = usePathname();

  const renderFooterLink = (path: string, label: string, icon: React.ReactNode) => {
    const linkStyles = `
      hover:opacity-100 ${path === currentPath ? 'opacity-100' : 'opacity-50'} 
      transition-opacity
      text-sm
    `;
    return (
      <Link className={linkStyles} href={path}>
        <div className="flex items-center gap-2">
          {icon}
          {label}
        </div>
      </Link>
    );
  };

  return (
    <footer className="fadein mx-8 flex flex-wrap items-center gap-8 px-8 py-2">
      {renderFooterLink('/about', 'About', <InfoIcon className="h-4 w-4" />)}
      {renderFooterLink('/support', 'Support', <HandHeartIcon className="h-4 w-4" />)}
      {renderFooterLink('/terms', 'Terms', <FileTextIcon className="h-4 w-4" />)}
      {renderFooterLink('/privacy', 'Privacy', <ShieldCheckIcon className="h-4 w-4" />)}
      <ViewModeToggle />
    </footer>
  );
};

export default Footer;
