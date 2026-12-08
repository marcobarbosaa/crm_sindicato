import { SignJWT, jwtVerify } from 'jose';
import { storageConfig } from './attachment-storage';

export const SESSION_COOKIE = '__Host-cc_session';
const SESSION_SECONDS = 12 * 60 * 60;

// Without a long enough secret the app login stays off.
function sessionKey() {
  const secret = storageConfig('SESSION_SECRET');
  return secret && secret.length >= 32 ? new TextEncoder().encode(secret) : null;
}
export const loginEnabled = () => sessionKey() !== null;

export function readCookie(request: Request, name: string) {
  const prefix = name + '=';
  return request.headers.get('cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith(prefix))?.slice(prefix.length);
}
// An empty value with maxAge 0 removes the cookie.
export const cookie = (name: string, value: string, maxAge: number) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

// The owner map is the only list of who may use the CRM, whatever the login method.
export function ownerFor(email: string) {
  try {
    const owners = JSON.parse(storageConfig('SMART_SEND_OWNER_MAP') || '{}') as Record<string, unknown>;
    const owner = Object.hasOwn(owners, email) ? owners[email] : undefined;
    return typeof owner === 'string' && owner && owner.length <= 200 ? owner : null;
  } catch { return null; }
}

export async function sessionCookie(email: string) {
  const key = sessionKey();
  if (!key) throw new Error('SESSION_SECRET');
  const token = await new SignJWT({ email }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(`${SESSION_SECONDS}s`).sign(key);
  return cookie(SESSION_COOKIE, token, SESSION_SECONDS);
}

export async function sessionEmail(request: Request) {
  const key = sessionKey(), token = readCookie(request, SESSION_COOKIE);
  if (!key || !token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'], requiredClaims: ['exp', 'email'] });
    return typeof payload.email === 'string' ? payload.email : null;
  } catch { return null; }
}
