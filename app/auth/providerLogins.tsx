import { connection } from 'next/server';
import { FaApple } from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { isAppleConfigured } from '@/lib/appleSignIn';
import ProviderButton from './providerButton';

const ProviderLogins = async () => {
  // Otherwise a page with no request-time API is prerendered with the build-time Apple env.
  await connection();

  return (
    <div className="space-y-2">
      <ProviderButton provider="google">
        <FcGoogle />
        Log in with Google
      </ProviderButton>
      {isAppleConfigured(process.env) && (
        <ProviderButton provider="apple">
          <FaApple />
          Sign in with Apple
        </ProviderButton>
      )}
    </div>
  );
};

export default ProviderLogins;
