import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import LoginForm from './registerForm';
import Link from 'next/link';
import { connection } from 'next/server';
import GoogleLogin from '../googleLogin';
import AppleLogin from '../appleLogin';
import { isAppleConfigured } from '@/lib/appleSignIn';

const RegisterPage = async () => {
  // Read the Apple env per request instead of at build time.
  await connection();

  return (
    <div className="fadein flex justify-center">
      <Card className="w-[350px]">
        <CardHeader>
          <CardTitle>Create a new account</CardTitle>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
        <CardContent>
          <Link href="/auth/signin">Already have an account?</Link>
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

export default RegisterPage;
