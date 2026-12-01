import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import Link from 'next/link';
import { FormError } from '@/app/ui/formMessage';
import { authErrorText } from '@/lib/authErrors';

const AuthErrorPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) => {
  const params = await searchParams;
  const text = authErrorText(params.error);

  return (
    <div className="fadein flex justify-center">
      <Card className="w-[350px]">
        <CardHeader>
          <CardTitle>An error occurred</CardTitle>
        </CardHeader>
        {text && (
          <CardContent>
            <FormError message={text} />
          </CardContent>
        )}
        <CardContent>
          <Link href="/auth/signin">Return to login page</Link>
        </CardContent>
      </Card>
    </div>
  );
};

export default AuthErrorPage;
