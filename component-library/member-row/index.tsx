'use client';

import Link from 'next/link';

import FriendButton from '@/component-library/friend-button';
import ProfileMark from '@/component-library/profile-mark';
import type { Member, Relation } from '@/lib/friendship';

const MemberRow = ({
  member,
  relation,
  onOpen,
}: {
  member: Member;
  relation: Relation;
  onOpen?: () => void;
}) => (
  <li className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2">
    <Link
      href={`/users/${member.id}`}
      onClick={onOpen}
      className="flex min-h-11 min-w-32 flex-1 items-center gap-3 hover:underline"
    >
      <ProfileMark name={member.name} image={member.image} className="size-9 text-sm" />
      <span className="min-w-0 truncate text-sm">{member.name}</span>
    </Link>
    <FriendButton userId={member.id} name={member.name} relation={relation} />
  </li>
);

export default MemberRow;
