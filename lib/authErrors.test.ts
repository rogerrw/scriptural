import assert from 'node:assert/strict';
import test from 'node:test';

const TEXT = 'This email already has an account. Log in the way you did before.';

type AuthErrorsModule = {
  ACCOUNT_EXISTS_TEXT: string;
  authErrorText(error: string | string[] | undefined): string | null;
  signInErrorRedirect(error: string | string[] | undefined): string | null;
};

async function load(): Promise<AuthErrorsModule> {
  return (await import('./authErrors.ts')) as unknown as AuthErrorsModule;
}

test('the account-exists text is the product text', async () => {
  const { ACCOUNT_EXISTS_TEXT } = await load();
  assert.equal(ACCOUNT_EXISTS_TEXT, TEXT);
});

test('an account collision shows the account-exists text', async () => {
  const { authErrorText } = await load();
  assert.equal(authErrorText('OAuthAccountNotLinked'), TEXT);
  assert.equal(authErrorText(['OAuthAccountNotLinked']), TEXT);
});

test('other errors keep the generic page', async () => {
  const { authErrorText } = await load();
  for (const error of [
    'Configuration',
    'AccessDenied',
    'OAuthCallbackError',
    'Verification',
    'oauthaccountnotlinked',
    '',
    undefined,
  ]) {
    assert.equal(authErrorText(error), null, String(error));
  }
  assert.equal(authErrorText([]), null);
  assert.equal(authErrorText(['Configuration', 'OAuthAccountNotLinked']), null);
});

test('the sign-in page forwards an account collision to the error page', async () => {
  const { signInErrorRedirect } = await load();
  assert.equal(
    signInErrorRedirect('OAuthAccountNotLinked'),
    '/auth/error?error=OAuthAccountNotLinked',
  );
});

test('the sign-in page forwards an Apple cancel or error to the error page', async () => {
  const { signInErrorRedirect } = await load();
  assert.equal(signInErrorRedirect('OAuthCallbackError'), '/auth/error?error=OAuthCallbackError');
});

test('the sign-in page renders normally without an error', async () => {
  const { signInErrorRedirect } = await load();
  assert.equal(signInErrorRedirect(undefined), null);
  assert.equal(signInErrorRedirect(''), null);
  assert.equal(signInErrorRedirect([]), null);
  assert.equal(signInErrorRedirect(['']), null);
});

test('a repeated error param uses the first value', async () => {
  const { signInErrorRedirect } = await load();
  assert.equal(
    signInErrorRedirect(['OAuthAccountNotLinked', 'Configuration']),
    '/auth/error?error=OAuthAccountNotLinked',
  );
});

test('the forwarded error is URL-encoded and stays on the error page', async () => {
  const { signInErrorRedirect } = await load();
  assert.equal(signInErrorRedirect('a b&c=d'), '/auth/error?error=a%20b%26c%3Dd');
  assert.equal(
    signInErrorRedirect('https://evil.example/x'),
    '/auth/error?error=https%3A%2F%2Fevil.example%2Fx',
  );
});
