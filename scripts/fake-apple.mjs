// Test stand-in for https://appleid.apple.com: discovery, JWKS, and the token endpoint.
// Used by lib/appleSignInFlow.db.test.ts and by the manual end-to-end run:
//   FAKE_APPLE=1 NODE_OPTIONS="--import ./scripts/fake-apple.mjs" AUTH_APPLE_ID=… next start
// Plain JS with no dependencies: Node WebCrypto signs the id_token (RS256).

const ISSUER = 'https://appleid.apple.com';
const HOST = 'appleid.apple.com';
const KID = 'fake-apple-key';
const RELAY_DOMAIN = '@privaterelay.appleid.com';

const encoder = new TextEncoder();

function base64url(input) {
  const bytes = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input);
  return Buffer.from(bytes).toString('base64url');
}

function requestUrl(input) {
  if (input instanceof Request) return new URL(input.url);
  return new URL(String(input));
}

async function requestForm(input, init) {
  const body = input instanceof Request ? await input.clone().text() : init?.body;
  if (body instanceof URLSearchParams) return body;
  if (typeof body === 'string') return new URLSearchParams(body);
  return new URLSearchParams();
}

async function createKeys() {
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return {
    privateKey: pair.privateKey,
    jwks: { keys: [{ kty: jwk.kty, n: jwk.n, e: jwk.e, kid: KID, alg: 'RS256', use: 'sig' }] },
  };
}

async function signIdToken(privateKey, claims) {
  const header = base64url(JSON.stringify({ alg: 'RS256', kid: KID }));
  const payload = base64url(JSON.stringify(claims));
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    encoder.encode(`${header}.${payload}`),
  );
  return `${header}.${payload}.${base64url(signature)}`;
}

/**
 * The authorization code Apple would post back. The fake token endpoint never sees the
 * authorize request, so the code itself carries the subject, email, and nonce.
 * Omit `email` (or pass null) for an Apple response with no email.
 */
export function fakeAppleCode({ sub, email, nonce }) {
  return base64url(JSON.stringify({ sub, email: email ?? null, nonce }));
}

function decodeCode(code) {
  try {
    const parsed = JSON.parse(Buffer.from(code, 'base64url').toString('utf8'));
    return typeof parsed?.sub === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Wraps globalThis.fetch so requests to appleid.apple.com are answered locally.
 * Every other host passes through. Returns uninstall().
 */
export function installFakeApple({ clientId }) {
  const originalFetch = globalThis.fetch;
  const keys = createKeys();

  async function handle(url, input, init) {
    if (url.pathname === '/.well-known/openid-configuration') {
      // Real Apple has no userinfo_endpoint; the Auth.js Apple provider adds a fake one.
      return Response.json({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/auth/authorize`,
        token_endpoint: `${ISSUER}/auth/token`,
        jwks_uri: `${ISSUER}/auth/keys`,
        response_types_supported: ['code'],
        id_token_signing_alg_values_supported: ['RS256'],
      });
    }

    if (url.pathname === '/auth/keys') {
      return Response.json((await keys).jwks);
    }

    if (url.pathname === '/auth/token') {
      const method = input instanceof Request ? input.method : (init?.method ?? 'GET');
      if (method.toUpperCase() !== 'POST') {
        return Response.json({ error: 'invalid_request' }, { status: 400 });
      }
      const form = await requestForm(input, init);
      if (form.get('client_id') !== clientId || !form.get('client_secret')) {
        return Response.json({ error: 'invalid_client' }, { status: 400 });
      }
      if (form.get('grant_type') !== 'authorization_code') {
        return Response.json({ error: 'unsupported_grant_type' }, { status: 400 });
      }
      const code = decodeCode(form.get('code') ?? '');
      if (!code) {
        return Response.json({ error: 'invalid_grant' }, { status: 400 });
      }

      const now = Math.floor(Date.now() / 1000);
      const claims = {
        iss: ISSUER,
        aud: clientId,
        iat: now,
        exp: now + 600,
        sub: code.sub,
        nonce: code.nonce,
      };
      if (code.email) {
        claims.email = code.email;
        claims.email_verified = 'true';
        if (code.email.toLowerCase().endsWith(RELAY_DOMAIN)) {
          claims.is_private_email = 'true';
        }
      }

      return Response.json({
        access_token: `fake-access-${code.sub}`,
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: `fake-refresh-${code.sub}`,
        id_token: await signIdToken((await keys).privateKey, claims),
      });
    }

    return new Response('Not found', { status: 404 });
  }

  const fakeFetch = async (input, init) => {
    const url = requestUrl(input);
    if (url.host !== HOST) {
      return originalFetch(input, init);
    }
    return handle(url, input, init);
  };

  globalThis.fetch = fakeFetch;
  return function uninstall() {
    if (globalThis.fetch === fakeFetch) {
      globalThis.fetch = originalFetch;
    }
  };
}

if (process.env.FAKE_APPLE === '1') {
  if (!process.env.AUTH_APPLE_ID) {
    throw new Error('FAKE_APPLE=1 needs AUTH_APPLE_ID to be set');
  }
  installFakeApple({ clientId: process.env.AUTH_APPLE_ID });
}
