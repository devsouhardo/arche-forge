import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

// auth.ts imports the "astro:actions" virtual module, which only exists inside
// Astro's Vite pipeline. This self-check runs under plain node, so stub it.
// It also imports sibling .ts files by extensionless specifier (TS/bundler
// resolution), which plain node's ESM resolver rejects — retry with ".ts".
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'astro:actions') return { url: 'astro-actions-stub:', shortCircuit: true };
    if (specifier.startsWith('.')) {
      try {
        return nextResolve(specifier, context);
      } catch {
        return nextResolve(`${specifier}.ts`, context);
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'astro-actions-stub:') {
      return {
        format: 'module',
        shortCircuit: true,
        source:
          'export class ActionError extends Error { constructor(o) { super(o?.message ?? ""); this.code = o?.code; } }',
      };
    }
    return nextLoad(url, context);
  },
});

process.env.NEON_AUTH_URL = 'https://auth.example.com';
process.env.NEON_AUTH_JWKS_URL = 'https://auth.example.com/.well-known/jwks.json';
// auth.ts pulls in db/client.ts (for the profiles upsert), which requires this
// at module load time. No query ever runs in this self-check, so the value
// just needs to satisfy the neon() client constructor.
process.env.DATABASE_URL ??= 'postgres://user:pass@localhost/db';

const { getSession, refreshSession, signOutUser } = await import('./auth.ts');

function makeCookieJar(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    get: (name: string) => (store.has(name) ? { value: store.get(name)! } : undefined),
    set: (name: string, value: string) => void store.set(name, value),
    delete: (name: string) => void store.delete(name),
    has: (name: string) => store.has(name),
  };
}

const { publicKey, privateKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'test', alg: 'RS256' };
const validJwt = await new SignJWT({ email: 'a@b.com', name: 'A' })
  .setProtectedHeader({ alg: 'RS256', kid: 'test' })
  .setSubject('user-1')
  .setIssuedAt()
  .setExpirationTime('15m')
  .sign(privateKey);

let tokenExchangeStatus = 200;
(globalThis as unknown as { fetch: typeof fetch }).fetch = (async (url: string | URL) => {
  const target = String(url);
  if (target.endsWith('/token')) {
    if (tokenExchangeStatus !== 200) return new Response(null, { status: tokenExchangeStatus });
    return new Response(JSON.stringify({ token: validJwt }), { status: 200 });
  }
  if (target === process.env.NEON_AUTH_JWKS_URL) {
    return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  }
  throw new Error(`unexpected fetch in test: ${target}`);
}) as typeof fetch;

// No JWT and no refresh cookie: unauthenticated, not an error.
{
  const cookies = makeCookieJar();
  const context = { cookies, url: new URL('https://app.example.com'), locals: {} } as never;
  assert.equal(await getSession(context), null);
  assert.equal(await refreshSession(context), null);
}

// Refresh cookie present, exchange succeeds: JWT re-minted, refresh cookie kept.
{
  const cookies = makeCookieJar({ session_refresh: 'better-auth.session_token=remote-value' });
  const context = { cookies, url: new URL('https://app.example.com'), locals: {} } as never;
  const user = await refreshSession(context);
  assert.equal(user?.id, 'user-1');
  assert.equal(cookies.get('session')?.value, validJwt);
  assert.equal(cookies.has('session_refresh'), true);
}

// Tampered/expired refresh cookie: exchange fails, degrades to unauthenticated, never throws.
{
  tokenExchangeStatus = 401;
  const cookies = makeCookieJar({
    session: 'stale-jwt',
    session_refresh: 'better-auth.session_token=tampered',
  });
  const context = { cookies, url: new URL('https://app.example.com'), locals: {} } as never;
  const user = await refreshSession(context);
  assert.equal(user, null);
  assert.equal(cookies.has('session'), false);
  assert.equal(cookies.has('session_refresh'), false);
  tokenExchangeStatus = 200;
}

// signOutUser clears both cookies.
{
  const cookies = makeCookieJar({ session: 'jwt', session_refresh: 'remote' });
  const context = { cookies, url: new URL('https://app.example.com'), locals: {} } as never;
  signOutUser(context);
  assert.equal(cookies.has('session'), false);
  assert.equal(cookies.has('session_refresh'), false);
}

console.log('Auth session-refresh self-check passed.');
