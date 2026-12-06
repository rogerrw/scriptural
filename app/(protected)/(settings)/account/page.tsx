import { auth } from '@/auth';
import { publicProfile } from '@/lib/profile';
import prisma from '@/prisma';
import AccountSection from './AccountSection';

const AccountPage = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Account settings rendered without session.user.id');
  }

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, created_at: true, timezone: true, reviewLimit: true },
  });
  if (!account) {
    throw new Error('Account settings rendered without an account');
  }

  const profile = publicProfile(account);

  return (
    <div className="fadein flex w-full flex-col gap-4">
      <h1 className="text-2xl font-bold">{profile.username}</h1>
      <AccountSection
        username={profile.username}
        memberSince={profile.memberSince}
        reviewLimit={account.reviewLimit}
        timezone={account.timezone}
      />
    </div>
  );
};

export default AccountPage;
