import { notFound, redirect } from 'next/navigation';

import { auth } from '@/auth';
import FriendButton from '@/component-library/friend-button';
import ProfileMark from '@/component-library/profile-mark';
import ProfileStats from '@/component-library/profile-stats';
import ProfileSummary from '@/component-library/profile-summary';
import { ReviewYearGrid } from '@/component-library/review-year-grid';
import { loadRelation } from '@/lib/friendship';
import { loadMemberProfile } from '@/lib/publicProfile';
import prisma from '@/prisma';

const UserPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const session = await auth();
  const viewerId = session?.user?.id;
  if (!viewerId) {
    redirect('/auth/signin');
  }
  if (id === viewerId) {
    redirect('/account');
  }

  const [profile, relation] = await Promise.all([
    loadMemberProfile(prisma, id, new Date()),
    loadRelation(prisma, viewerId, id),
  ]);
  if (!profile) {
    notFound();
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-8">
      <ProfileSummary
        username={profile.username}
        title={profile.title}
        memberSince={profile.memberSince}
        experience={profile.experience}
        mark={
          <ProfileMark
            name={profile.username}
            image={profile.image}
            frame={profile.frame}
            className="size-20 text-2xl md:size-24 md:text-3xl"
          />
        }
      >
        <div className="flex">
          <FriendButton userId={profile.id} name={profile.username} relation={relation} />
        </div>
      </ProfileSummary>
      <ProfileStats
        stats={profile.stats}
        friendCount={profile.friendCount}
        heatmap={<ReviewYearGrid year={profile.year} />}
      />
    </div>
  );
};

export default UserPage;
