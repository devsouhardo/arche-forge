import 'dotenv/config';

import { ActionError } from 'astro:actions';
import type { APIContext } from 'astro';
import { createRemoteJWKSet, jwtVerify } from 'jose';

import { db } from '../db/client';
import { profiles } from '../db/schema';
import { isUniqueViolation } from './dbErrors';
import { slugify } from './slugify';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

function configuredAllowlist(value: string | undefined): string[] {
  return (value ?? '')
    .split(/[\s,]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Admins are configured outside the database until an admin-management
 * surface exists. Both user IDs and email addresses are supported so an
 * allowlist can survive an email change without requiring a schema change.
 */
export function isAdmin(user: SessionUser): boolean {
  const adminIds = configuredAllowlist(process.env.ADMIN_USER_IDS);
  const adminEmails = configuredAllowlist(process.env.ADMIN_EMAILS);

  return adminIds.includes(user.id.toLowerCase()) || adminEmails.includes(user.email.toLowerCase());
}

type AuthContext = Pick<APIContext, 'cookies' | 'url' | 'locals'> &
  Partial<Pick<APIContext, 'redirect'>>;

const SESSION_COOKIE = 'session';
const REFRESH_COOKIE = 'session_refresh';

const authBaseUrl = () => {
  const url = process.env.NEON_AUTH_URL;
  if (!url) throw new Error('NEON_AUTH_URL is not set');
  return url.replace(/\/$/, '');
};

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

const getJwks = () => {
  if (!jwks) {
    const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
    if (!jwksUrl) throw new Error('NEON_AUTH_JWKS_URL is not set');
    jwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return jwks;
};

async function neonAuthFetch(path: string, init: RequestInit & { origin: string }) {
  const { origin, ...rest } = init;
  return fetch(`${authBaseUrl()}${path}`, {
    ...rest,
    headers: { 'Content-Type': 'application/json', Origin: origin, ...rest.headers },
  });
}

function userFromJwtPayload(payload: Record<string, unknown>): SessionUser {
  return {
    id: String(payload.sub ?? payload.id),
    email: String(payload.email),
    name: String(payload.name ?? ''),
    emailVerified: Boolean(payload.emailVerified),
  };
}

/**
 * Neon Auth's session cookie lives on the auth server's own origin, so it can't
 * be read directly on our server. Instead, after sign-up/sign-in we exchange it
 * for a short-lived JWT (Neon Auth's JWT plugin) and store that JWT as our own
 * app-domain cookie, verified locally on every request via NEON_AUTH_JWKS_URL —
 * no round trip to the auth server needed to read a session.
 */
async function exchangeForJwt(remoteSessionCookie: string): Promise<string> {
  const res = await neonAuthFetch('/token', {
    method: 'GET',
    origin: new URL(authBaseUrl()).origin,
    headers: { Cookie: remoteSessionCookie },
  });
  if (!res.ok) throw new Error(`Failed to exchange session for JWT (${res.status})`);
  const { token } = (await res.json()) as { token: string };
  return token;
}

function setSessionCookie(context: AuthContext, jwt: string) {
  context.cookies.set(SESSION_COOKIE, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 15,
  });
}

/**
 * The JWT cookie is deliberately short-lived (verified locally against JWKS),
 * so the *session* can't be tied to it. This cookie holds the raw Neon Auth
 * session cookie instead, long-lived, so the JWT can be silently re-minted
 * via exchangeForJwt() after it expires without forcing a re-login.
 */
function setRefreshCookie(context: AuthContext, remoteCookiePair: string) {
  context.cookies.set(REFRESH_COOKIE, remoteCookiePair, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

function clearSessionCookies(context: AuthContext) {
  context.cookies.delete(SESSION_COOKIE, { path: '/' });
  context.cookies.delete(REFRESH_COOKIE, { path: '/' });
}

async function establishSession(context: AuthContext, remoteCookie: string): Promise<void> {
  const remoteCookiePair = remoteCookie.split(';')[0];
  const jwt = await exchangeForJwt(remoteCookiePair);
  setSessionCookie(context, jwt);
  setRefreshCookie(context, remoteCookiePair);
}

const MAX_USERNAME_ATTEMPTS = 20;

/** Readable default username derived from the sign-up name, e.g. "Ada Lovelace" -> "ada-lovelace". */
function defaultUsernameBase(name: string): string {
  const base = slugify(name).slice(0, 28);
  return base.length >= 3 ? base : `user-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Creates the profiles row for a user if it doesn't exist yet. Called once at
 * sign-up, and again at sign-in as a backstop for accounts created before this
 * existed — onConflictDoNothing keeps the backstop a no-op for everyone else,
 * so it stays safe to call on every sign-in without a read-before-write.
 *
 * The username is a readable default derived from the sign-up name, with a
 * numeric suffix appended on collision — retrying the insert itself (rather
 * than a SELECT-then-INSERT) makes the uniqueness check race-safe.
 */
async function ensureProfile(user: SessionUser): Promise<void> {
  const base = defaultUsernameBase(user.name);

  for (let attempt = 0; attempt < MAX_USERNAME_ATTEMPTS; attempt += 1) {
    const username = attempt === 0 ? base : `${base}-${attempt + 1}`;
    try {
      await db
        .insert(profiles)
        .values({ userId: user.id, username })
        .onConflictDoNothing({ target: profiles.userId });
      return;
    } catch (error) {
      if (isUniqueViolation(error) && attempt < MAX_USERNAME_ATTEMPTS - 1) continue;
      throw error;
    }
  }
}

export async function signUpEmail(
  input: { name: string; email: string; password: string },
  context: AuthContext,
): Promise<SessionUser> {
  const origin = context.url.origin;
  const res = await neonAuthFetch('/sign-up/email', {
    method: 'POST',
    origin,
    body: JSON.stringify({ ...input, callbackURL: origin }),
  });
  const body = (await res.json()) as { message?: string; user?: SessionUser };
  if (!res.ok || !body.user) {
    throw new Error(body.message ?? `Sign-up failed (${res.status})`);
  }
  const remoteCookie = res.headers.get('set-cookie');
  if (!remoteCookie) throw new Error('Sign-up succeeded but no session cookie was returned');
  await establishSession(context, remoteCookie);
  await ensureProfile(body.user);
  return body.user;
}

export async function signInEmail(
  input: { email: string; password: string },
  context: AuthContext,
): Promise<SessionUser> {
  const origin = context.url.origin;
  const res = await neonAuthFetch('/sign-in/email', {
    method: 'POST',
    origin,
    body: JSON.stringify(input),
  });
  const body = (await res.json()) as { message?: string; user?: SessionUser };
  if (!res.ok || !body.user) {
    throw new Error(body.message ?? `Sign-in failed (${res.status})`);
  }
  const remoteCookie = res.headers.get('set-cookie');
  if (!remoteCookie) throw new Error('Sign-in succeeded but no session cookie was returned');
  await establishSession(context, remoteCookie);
  await ensureProfile(body.user);
  return body.user;
}

export function signOutUser(context: AuthContext): void {
  clearSessionCookies(context);
}

export async function getSession(context: AuthContext): Promise<SessionUser | null> {
  const jwt = context.cookies.get(SESSION_COOKIE)?.value;
  if (!jwt) return null;

  try {
    const { payload } = await jwtVerify(jwt, getJwks());
    return userFromJwtPayload(payload);
  } catch {
    return null;
  }
}

/**
 * Called by middleware when the short-lived JWT cookie is missing/expired but
 * the long-lived refresh cookie is present. Re-exchanges it for a fresh JWT so
 * an idle-but-still-valid session doesn't silently log the user out. A
 * tampered/expired refresh cookie must degrade to unauthenticated, never throw.
 */
export async function refreshSession(context: AuthContext): Promise<SessionUser | null> {
  const remoteCookiePair = context.cookies.get(REFRESH_COOKIE)?.value;
  if (!remoteCookiePair) return null;

  try {
    const jwt = await exchangeForJwt(remoteCookiePair);
    setSessionCookie(context, jwt);
    setRefreshCookie(context, remoteCookiePair);
    const { payload } = await jwtVerify(jwt, getJwks());
    return userFromJwtPayload(payload);
  } catch {
    clearSessionCookies(context);
    return null;
  }
}

/**
 * Throws the redirect Response rather than returning it — Astro pages don't
 * auto-catch thrown Responses, so callers in .astro frontmatter must
 * `try { ... } catch (r) { if (r instanceof Response) return r; throw r; }`.
 * Actions/endpoints can let it propagate as-is.
 */
export async function requireUser(context: AuthContext): Promise<SessionUser> {
  const user = context.locals.user ?? (await getSession(context));
  if (!user) {
    if (typeof context.redirect === 'function') {
      throw context.redirect('/sign-in');
    }

    throw new ActionError({ code: 'UNAUTHORIZED', message: 'Authentication is required' });
  }
  return user;
}

/**
 * Requires an authenticated user who is present in the configured admin
 * allowlist. Keep this guard next to requireUser so every admin action applies
 * the same authentication and authorization checks.
 */
export async function requireAdmin(context: AuthContext): Promise<SessionUser> {
  const user = await requireUser(context);
  if (!isAdmin(user)) {
    throw new ActionError({ code: 'FORBIDDEN', message: 'Admin privileges are required' });
  }
  return user;
}
