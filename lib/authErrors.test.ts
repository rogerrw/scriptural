import assert from 'node:assert/strict';
import test from 'node:test';
import { authErrorText, signInErrorRedirect } from './authErrors.ts';

const TEXT = 'This email already has an account. Log in the way you did before.';

test('an account collision shows the account-exists text', () => {
  assert.equal(authErrorText('OAuthAccountNotLinked'), TEXT);
  assert.equal(authErrorText(['OAuthAccountNotLinked']), TEXT);
});

test('other errors keep the generic page', () => {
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

test('the sign-in page forwards an error to the error page', () => {
  assert.equal(
    signInErrorRedirect('OAuthAccountNotLinked'),
    '/auth/error?error=OAuthAccountNotLinked',
  );
  assert.equal(signInErrorRedirect('OAuthCallbackError'), '/auth/error?error=OAuthCallbackError');
});

test('the sign-in page renders normally without an error', () => {
  assert.equal(signInErrorRedirect(undefined), null);
  assert.equal(signInErrorRedirect(''), null);
  assert.equal(signInErrorRedirect([]), null);
  assert.equal(signInErrorRedirect(['']), null);
});

test('a repeated error param uses the first value', () => {
  assert.equal(
    signInErrorRedirect(['OAuthAccountNotLinked', 'Configuration']),
    '/auth/error?error=OAuthAccountNotLinked',
  );
});

test('the forwarded error is URL-encoded and stays on the error page', () => {
  assert.equal(signInErrorRedirect('a b&c=d'), '/auth/error?error=a%20b%26c%3Dd');
  assert.equal(
    signInErrorRedirect('https://evil.example/x'),
    '/auth/error?error=https%3A%2F%2Fevil.example%2Fx',
  );
});
