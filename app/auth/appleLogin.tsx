'use client';

import { signIn } from 'next-auth/react';
import { FaApple } from 'react-icons/fa';
import { Button } from '@/component-library/button';

import { DEFAULT_LOGIN_REDIRECT } from '@/routes';

const AppleLogin = () => {
  return (
    <Button
      className="w-full"
      onClick={() =>
        signIn('apple', {
          callbackUrl: DEFAULT_LOGIN_REDIRECT,
        })
      }
    >
      <FaApple />
      Sign in with Apple
    </Button>
  );
};

export default AppleLogin;
