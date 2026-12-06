import { auth } from '@/auth';
import { punctuationRequired } from '@/lib/reviewSettings';
import { accountDarkTheme, accountLightTheme } from '@/lib/theme';
import prisma from '@/prisma';
import AppearanceSection from './AppearanceSection';
import ReviewSection from './ReviewSection';

const PreferencesPage = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Account settings rendered without session.user.id');
  }

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { reviewLimit: true, lightTheme: true, darkTheme: true, punctuationRequired: true },
  });
  if (!account) {
    throw new Error('Account settings rendered without an account');
  }

  return (
    <div className="fadein flex w-full flex-col gap-4">
      <h1 className="text-2xl font-bold">Review settings</h1>
      <ReviewSection
        reviewLimit={account.reviewLimit}
        punctuationRequired={punctuationRequired(account.punctuationRequired)}
      />
      <hr />
      <AppearanceSection
        lightTheme={accountLightTheme(account.lightTheme)}
        darkTheme={accountDarkTheme(account.darkTheme)}
      />
      <hr />
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">Notifications</h1>
        <p>This setting is not available yet.</p>
      </div>
    </div>
  );
};

export default PreferencesPage;
