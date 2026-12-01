'use client';

import { signIn } from 'next-auth/react';
import { Button } from '@/component-library/button';

import { DEFAULT_LOGIN_REDIRECT } from '@/routes';

const ProviderButton = ({
  provider,
  children,
}: {
  provider: 'google' | 'apple';
  children: React.ReactNode;
}) => {
  return (
    <Button
      className="w-full"
      onClick={() =>
        signIn(provider, {
          callbackUrl: DEFAULT_LOGIN_REDIRECT,
        })
      }
    >
      {children}
    </Button>
  );
};

export default ProviderButton;
