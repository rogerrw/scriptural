'use client';
import { useState, useTransition } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';

import {
  Calendar1Icon,
  ChevronDownIcon,
  ListIcon,
  LogOutIcon,
  MenuIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';

import { logout } from '@/actions/auth';
import { siteLinks } from '@/app/siteLinks';
import { ViewModeToggle } from '@/app/ViewModeToggle';
import { Logo } from './Logo';

import { Button } from '@/component-library/button';
import ProfileMark from '@/component-library/profile-mark';
import {
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@/component-library/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/component-library/dropdown-menu';
import { Separator } from '@/component-library/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/component-library/tooltip';

const menuLinkClass =
  'flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-3 text-left text-sm text-foreground hover:bg-accent';
const logoutControlClass =
  'bg-destructive/10 flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-3 text-left text-sm text-destructive hover:bg-accent';

export function MobileHeaderMenu({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();

  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="z-10 h-11 w-11 shrink-0 px-0 md:hidden"
          aria-label="Open menu"
        >
          <MenuIcon className="h-5 w-5" />
        </Button>
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex h-full w-72 max-w-[80vw] flex-col gap-1 overflow-y-auto border-r bg-background p-4 shadow-lg duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left">
          <div className="mb-2 flex items-center justify-between">
            <DialogTitle className="text-foreground">
              <Logo className="h-6 w-auto" />
              <span className="sr-only">Menu</span>
            </DialogTitle>
            <DialogPrimitive.Close
              className="rounded-sm p-2 opacity-70 hover:opacity-100"
              aria-label="Close menu"
            >
              <XIcon className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <DialogDescription className="sr-only">Site links and account actions</DialogDescription>
          {signedIn ? <ViewModeToggle labeled className={menuLinkClass} /> : null}
          <div className="mt-auto flex flex-col gap-1">
            <Separator className="my-2 bg-border" />
            {siteLinks.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={menuLinkClass} onClick={close}>
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
            {signedIn ? (
              <button
                type="button"
                className={logoutControlClass}
                onClick={() => {
                  close();
                  startTransition(logout);
                }}
              >
                <LogOutIcon className="h-4 w-4" />
                Logout
              </button>
            ) : null}
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

export function DesktopDailyReview() {
  return (
    <Button asChild className="z-10 hidden md:inline-flex">
      <Link href="/review" className="flex items-center gap-2">
        <Calendar1Icon className="h-4 w-4" />
        Daily Review
      </Link>
    </Button>
  );
}

export function DesktopNavLinks() {
  return (
    <div className="hidden items-center md:flex lg:gap-2">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/search"
              className="rounded-full p-4 opacity-50 transition-opacity hover:opacity-100"
            >
              <SearchIcon className="h-4 w-4" />
            </Link>
          </TooltipTrigger>
          <TooltipContent>
            <p>Search for a verse</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/verse_sets"
              className="rounded-full p-4 opacity-50 transition-opacity hover:opacity-100"
            >
              <ListIcon className="h-4 w-4" />
            </Link>
          </TooltipTrigger>
          <TooltipContent>
            <p>Verse sets</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}

export function DesktopAccountMenu({ name, image }: { name: string; image: string | null }) {
  const [, startTransition] = useTransition();

  return (
    <div className="hidden md:block">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            aria-label="Account menu"
            className="text-foreground opacity-50 transition-opacity hover:bg-transparent hover:text-foreground hover:opacity-100"
          >
            <ProfileMark name={name} image={image} className="size-8 text-sm" />
            <ChevronDownIcon className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>
            <Link href="/account" className="flex w-full cursor-pointer items-center gap-2">
              Account
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer text-destructive"
            onSelect={() => startTransition(logout)}
          >
            <LogOutIcon className="h-4 w-4" />
            Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
