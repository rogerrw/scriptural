'use client';

import { useEffect, useState } from 'react';
import { useDebounce } from 'use-debounce';

import { searchUsers } from '@/actions/friends';
import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import MemberRow from '@/component-library/member-row';
import { onFriendChange } from '@/lib/friendEvents';
import type { MemberWithRelation } from '@/lib/friendship';

const MIN_LENGTH = 2;

type Results = { query: string; members: MemberWithRelation[] | null };

const FriendSearch = () => {
  const [text, setText] = useState('');
  const [debounced] = useDebounce(text.trim(), 300);
  const [results, setResults] = useState<Results | null>(null);

  useEffect(() => {
    if (debounced.length < MIN_LENGTH) {
      return;
    }
    let latest = 0;
    const search = () => {
      const request = (latest += 1);
      searchUsers(debounced)
        .then((members) => {
          if (request === latest) setResults({ query: debounced, members });
        })
        .catch(() => {
          if (request === latest) setResults({ query: debounced, members: null });
        });
    };
    search();
    const stop = onFriendChange(search);
    return () => {
      latest = -1;
      stop();
    };
  }, [debounced]);

  const query = text.trim();
  const shown = query.length >= MIN_LENGTH && results?.query === query ? results : null;

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <Label htmlFor="friend-search">Find people</Label>
      <Input
        id="friend-search"
        type="search"
        autoComplete="off"
        maxLength={100}
        placeholder="Search by username"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div aria-live="polite">
        {shown?.members === null ? (
          <p className="text-sm text-destructive">The search failed. Try again.</p>
        ) : null}
        {shown?.members?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one matches that username.</p>
        ) : null}
      </div>
      {shown?.members?.length ? (
        <ul className="divide-y">
          {shown.members.map((member) => (
            <MemberRow key={member.id} member={member} relation={member.relation} />
          ))}
        </ul>
      ) : null}
    </section>
  );
};

export default FriendSearch;
