'use client';

import { useState, useTransition } from 'react';

import { acceptRequest, addFriend, cancelRequest, ignoreRequest } from '@/actions/friends';
import { Button } from '@/component-library/button';
import { toast } from '@/component-library/toast/use-toast';
import { announceFriendChange } from '@/lib/friendEvents';
import type { FriendResult, Relation } from '@/lib/friendship';

const FriendButton = ({
  userId,
  name,
  relation,
}: {
  userId: string;
  name: string;
  relation: Relation;
}) => {
  const [shown, setShown] = useState(relation);
  const [seen, setSeen] = useState(relation);
  const [pending, startTransition] = useTransition();
  if (relation !== seen) {
    setSeen(relation);
    setShown(relation);
  }

  const run = (action: (userId: string) => Promise<FriendResult>) => {
    startTransition(async () => {
      try {
        const result = await action(userId);
        setShown(result.relation);
        if (result.error) {
          toast({ variant: 'error', description: result.error });
        }
      } catch {
        toast({ variant: 'error', description: 'Something went wrong. Try again.' });
      }
      announceFriendChange();
    });
  };

  if (shown === 'friends') {
    return <span className="shrink-0 text-sm text-muted-foreground">Friends</span>;
  }

  if (shown === 'sent') {
    return (
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        <span className="text-sm text-muted-foreground">Request sent</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          aria-label={`Cancel friend request to ${name}`}
          onClick={() => run(cancelRequest)}
        >
          Cancel
        </Button>
      </div>
    );
  }

  if (shown === 'received') {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={pending}
          aria-label={`Accept friend request from ${name}`}
          onClick={() => run(acceptRequest)}
        >
          Accept
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          aria-label={`Ignore friend request from ${name}`}
          onClick={() => run(ignoreRequest)}
        >
          Ignore
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      className="shrink-0"
      disabled={pending}
      aria-label={`Add ${name} as a friend`}
      onClick={() => run(addFriend)}
    >
      Add friend
    </Button>
  );
};

export default FriendButton;
