'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { BellIcon } from 'lucide-react';

import { Button } from '@/component-library/button';
import MemberRow from '@/component-library/member-row';
import { Popover, PopoverContent, PopoverTrigger } from '@/component-library/popover';
import { onFriendChange } from '@/lib/friendEvents';
import type { Member } from '@/lib/friendship';

export function NotificationBell() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState<Member[]>([]);
  const latest = useRef(0);

  const refresh = useCallback(() => {
    const request = (latest.current += 1);
    fetch('/api/notifications')
      .then(async (response) => {
        if (!response.ok || response.redirected) return;
        const body = (await response.json()) as { requests: Member[] };
        if (request === latest.current) setRequests(body.requests);
      })
      // Keep the last list. The next page change or focus tries again.
      .catch(() => {});
  }, []);

  useEffect(refresh, [pathname, refresh]);

  useEffect(() => {
    window.addEventListener('focus', refresh);
    const stop = onFriendChange(refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      stop();
    };
  }, [refresh]);

  const hasRequests = requests.length > 0;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) refresh();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          aria-label={hasRequests ? 'Notifications, new friend requests' : 'Notifications'}
          className="group size-11 shrink-0 px-0 hover:bg-transparent hover:text-foreground"
        >
          <span className="relative">
            <BellIcon className="opacity-50 transition-opacity group-hover:opacity-100" />
            {hasRequests ? (
              <span
                data-testid="notification-dot"
                className="absolute -right-1 -top-1 size-2 rounded-full bg-primary ring-2 ring-background"
              />
            ) : null}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={16} className="w-80 max-w-[calc(100vw-2rem)]">
        <h2 className="text-sm font-semibold">Notifications</h2>
        {hasRequests ? (
          <>
            <p className="mt-2 text-xs text-muted-foreground">Friend requests</p>
            <ul className="max-h-80 divide-y overflow-y-auto">
              {requests.map((member) => (
                <MemberRow
                  key={member.id}
                  member={member}
                  relation="received"
                  onOpen={() => setOpen(false)}
                />
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No notifications</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
