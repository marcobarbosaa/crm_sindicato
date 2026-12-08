import { createRemoteJWKSet, jwtVerify } from 'jose';
import { storageConfig } from './attachment-storage';
import { SESSION_COOKIE, cookie, loginEnabled, ownerFor, readCookie, sessionCookie } from './session';

const STATE_COOKIE = '__Host-cc_login';
let googleKeys: ReturnType<typeof createRemoteJWKSet> | undefined;

const appUrl = (request: Request) => (storageConfig('APP_URL') || new URL(request.url).origin).replace(/\/$/, '');
const redirectUri = (request: Request) => appUrl(request) + '/auth/google/callback';

function redirect(location: string, cookies: string[] = [], status = 302) {
  const headers = new Headers({ location, 'cache-control': 'no-store' });
  for (const value of cookies) headers.append('set-cookie', value);
  return new Response(null, { status, headers });
}
const failed = (request: Request, reason: 'acesso' | 'falha' | 'configuracao') =>
  redirect(`${appUrl(request)}/login?erro=${reason}`, [cookie(STATE_COOKIE, '', 0)]);

export function startLogin(request: Request) {
  const clientId = storageConfig('GOOGLE_CLIENT_ID');
  if (!clientId || !storageConfig('GOOGLE_CLIENT_SECRET') || !loginEnabled()) return failed(request, 'configuracao');
  const state = crypto.randomUUID(), nonce = crypto.randomUUID();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri(request), response_type: 'code', scope: 'openid email', prompt: 'select_account', state, nonce }).toString();
  return redirect(url.toString(), [cookie(STATE_COOKIE, `${state}.${nonce}`, 600)]);
}

export async function finishLogin(request: Request) {
  const params = new URL(request.url).searchParams;
  const [state, nonce] = readCookie(request, STATE_COOKIE)?.split('.') ?? [];
  const code = params.get('code'), clientId = storageConfig('GOOGLE_CLIENT_ID');
  if (!code || !state || !nonce || params.get('state') !== state || !clientId) return failed(request, 'falha');
  try {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(30_000),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: storageConfig('GOOGLE_CLIENT_SECRET') || '', redirect_uri: redirectUri(request), grant_type: 'authorization_code' }),
    });
    if (!response.ok) return failed(request, 'falha');
    const { id_token } = await response.json() as { id_token?: string };
    if (!id_token) return failed(request, 'falha');
    googleKeys ??= createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), { timeoutDuration: 5000 });
    const { payload } = await jwtVerify(id_token, googleKeys, { issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: clientId, algorithms: ['RS256'], requiredClaims: ['exp', 'email'] });
    if (payload.nonce !== nonce) return failed(request, 'falha');
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    if (payload.email_verified !== true || !ownerFor(email)) return failed(request, 'acesso');
    return redirect(appUrl(request) + '/workspace', [await sessionCookie(email), cookie(STATE_COOKIE, '', 0)]);
  } catch { return failed(request, 'falha'); }
}

export function logout(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return new Response(null, { status: 403 });
  return redirect(appUrl(request) + '/login', [cookie(SESSION_COOKIE, '', 0)], 303);
}
