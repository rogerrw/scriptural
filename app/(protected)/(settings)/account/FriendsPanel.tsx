import { auth } from '@/auth';
import MemberRow from '@/component-library/member-row';
import { loadFriendLists, type Member, type Relation } from '@/lib/friendship';
import prisma from '@/prisma';
import FriendSearch from './FriendSearch';

const MemberSection = ({
  title,
  members,
  relation,
  empty,
}: {
  title: string;
  members: Member[];
  relation: Relation;
  empty?: string;
}) => {
  if (members.length === 0 && !empty) {
    return null;
  }
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {members.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {members.map((member) => (
            <MemberRow key={member.id} member={member} relation={relation} />
          ))}
        </ul>
      )}
    </section>
  );
};

const FriendsPanel = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Friends rendered without session.user.id');
  }
  const { received, sent, friends } = await loadFriendLists(prisma, userId);

  return (
    <div className="flex w-full min-w-0 flex-col gap-8 pt-4 md:mx-auto md:max-w-2xl">
      <FriendSearch />
      <MemberSection title="Friend requests" members={received} relation="received" />
      <MemberSection title="Sent requests" members={sent} relation="sent" />
      <MemberSection
        title="Your friends"
        members={friends}
        relation="friends"
        empty="You have no friends here yet. Search for a username to add one."
      />
    </div>
  );
};

export default FriendsPanel;
