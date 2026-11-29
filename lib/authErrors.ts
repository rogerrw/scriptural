export const ACCOUNT_EXISTS_TEXT =
  'This email already has an account. Log in the way you did before.';

function firstValue(error: string | string[] | undefined): string | undefined {
  return Array.isArray(error) ? error[0] : error;
}

export function authErrorText(error: string | string[] | undefined): string | null {
  return firstValue(error) === 'OAuthAccountNotLinked' ? ACCOUNT_EXISTS_TEXT : null;
}

// Auth.js sends sign-in errors (account collisions, Apple cancels) to the sign-in page,
// which would otherwise show the login form again with no explanation.
export function signInErrorRedirect(error: string | string[] | undefined): string | null {
  const value = firstValue(error);
  return value ? `/auth/error?error=${encodeURIComponent(value)}` : null;
}
