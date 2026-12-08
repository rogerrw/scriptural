import type { ComponentType } from 'react';
import { FileTextIcon, HandHeartIcon, InfoIcon, ShieldCheckIcon } from 'lucide-react';

export type SiteLink = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

export const siteLinks: readonly SiteLink[] = [
  { href: '/about', label: 'About', icon: InfoIcon },
  { href: '/support', label: 'Support', icon: HandHeartIcon },
  { href: '/terms', label: 'Terms', icon: FileTextIcon },
  { href: '/privacy', label: 'Privacy', icon: ShieldCheckIcon },
];
