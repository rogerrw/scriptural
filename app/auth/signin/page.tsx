import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import LoginForm from './loginForm';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import GoogleLogin from '../googleLogin';
import AppleLogin from '../appleLogin';
import { isAppleConfigured } from '@/lib/appleSignIn';
import { signInErrorRedirect } from '@/lib/authErrors';

const SignInPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) => {
  const params = await searchParams;
  const target = signInErrorRedirect(params.error);
  if (target) {
    redirect(target);
  }

  return (
    <div className="fadein flex justify-center">
      <Card className="w-[350px]">
        <CardHeader>
          <CardTitle>Log in to your account</CardTitle>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
        <CardContent>
          <Link href="/auth/register">Don't have an account yet?</Link>
        </CardContent>
        <CardContent>
          <div className="space-y-2">
            <GoogleLogin />
            {isAppleConfigured(process.env) && <AppleLogin />}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SignInPage;
