import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { base64UrlToBytes, bytesToBase64Url, randomCsrf, timingSafeEqual } from './crypto';
import type { AppEnv, SessionData } from './types';

const COOKIE = 'dn_session';
const MAX_AGE = 7 * 24 * 60 * 60;

function cookieOptions(c: Context<AppEnv>) {
  return {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax' as const,
    path: '/',
  };
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return bytesToBase64Url(new Uint8Array(sig));
}

export async function signSession(data: SessionData, secret: string): Promise<string> {
  const payload = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(data)));
  const sig = await hmac(secret, payload);
  return `${payload}.${sig}`;
}

export async function verifySession(value: string, secret: string): Promise<SessionData | null> {
  const parts = value.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = await hmac(secret, payload);
  if (!timingSafeEqual(sig, expected)) return null;
  try {
    const json = new TextDecoder().decode(base64UrlToBytes(payload));
    const data = JSON.parse(json) as Partial<SessionData>;
    if (typeof data.exp !== 'number' || typeof data.csrf !== 'string') return null;
    if (data.exp < Date.now()) return null;
    if (data.csrf.length < 16) return null;
    return { exp: data.exp, csrf: data.csrf };
  } catch {
    return null;
  }
}

export async function readSession(c: Context<AppEnv>): Promise<SessionData | null> {
  if (!c.env.SESSION_SECRET) return null;
  const value = getCookie(c, COOKIE);
  if (!value) return null;
  return verifySession(value, c.env.SESSION_SECRET);
}

export async function writeSession(c: Context<AppEnv>): Promise<SessionData> {
  const session: SessionData = {
    exp: Date.now() + MAX_AGE * 1000,
    csrf: randomCsrf(),
  };
  const value = await signSession(session, c.env.SESSION_SECRET);
  setCookie(c, COOKIE, value, { ...cookieOptions(c), maxAge: MAX_AGE });
  return session;
}

export function clearSession(c: Context<AppEnv>): void {
  deleteCookie(c, COOKIE, cookieOptions(c));
}
