import { redirect } from 'next/navigation';

const PreferencesPage = () => {
  redirect('/account?tab=settings');
};

export default PreferencesPage;
