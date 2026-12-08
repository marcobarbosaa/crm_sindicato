import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as jose from 'jose';
import { loader } from './smart-test-loader.mjs';

const { publicKey, privateKey } = await jose.generateKeyPair('RS256');
const configured = {
  SESSION_SECRET: 'synthetic-session-secret-with-32-chars!!',
  GOOGLE_CLIENT_ID: 'synthetic-client', GOOGLE_CLIENT_SECRET: 'synthetic-secret',
  SMART_SEND_OWNER_MAP: '{"operator@example.test":"local-preview-user"}',
};
let settings = configured, delivered = [];
const load = loader({
  jose: { ...jose, createRemoteJWKSet: () => publicKey },
  './attachment-storage': { storageConfig: key => settings[key] },
  'vinext/server/fetch-handler': { fetch: request => { delivered.push(request.url); return new Response('app'); } },
});
const worker = load('worker.ts').default;
const { startLogin, finishLogin, logout } = load('lib/google-login.ts');

const app = 'https://app.test';
const cookies = response => response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
const idToken = (claims, key = privateKey) => new jose.SignJWT({ email: 'operator@example.test', email_verified: true, ...claims })
  .setProtectedHeader({ alg: 'RS256' }).setIssuer('https://accounts.google.com').setAudience('synthetic-client').setSubject('s').setIssuedAt().setExpirationTime('5m').sign(key);

// Runs the whole round trip, answering Google's token endpoint with the given claims.
async function login(claims = {}, { state, key } = {}) {
  const start = startLogin(new Request(app + '/auth/google'));
  const google = new URL(start.headers.get('location'));
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ id_token: await idToken({ nonce: google.searchParams.get('nonce'), ...claims }, key) });
  try {
    return await finishLogin(new Request(`${app}/auth/google/callback?code=c&state=${state ?? google.searchParams.get('state')}`, { headers: { cookie: cookies(start) } }));
  } finally { globalThis.fetch = original; }
}
const session = response => response.headers.getSetCookie().find(value => value.startsWith('__Host-cc_session=') && !value.startsWith('__Host-cc_session=;'));
async function call(path, cookie, init = {}) {
  delivered = [];
  const response = await worker.fetch(new Request(app + path, { ...init, headers: { ...(cookie ? { cookie } : {}), ...init.headers } }), {}, {});
  return { status: response.status, reached: delivered.length === 1, location: response.headers.get('location') };
}

test('início envia para o Google com state, nonce e retorno do próprio site', () => {
  const url = new URL(startLogin(new Request(app + '/auth/google')).headers.get('location'));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), app + '/auth/google/callback');
  assert.equal(url.searchParams.get('scope'), 'openid email');
  assert.ok(url.searchParams.get('state') && url.searchParams.get('nonce'));
});
test('e-mail autorizado recebe sessão protegida e usa o CRM', async () => {
  const response = await login();
  assert.equal(response.headers.get('location'), app + '/workspace');
  const cookie = session(response);
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.match(cookie, new RegExp(flag));
  assert.deepEqual(await call('/api/companies', cookie.split(';')[0]), { status: 200, reached: true, location: null });
  assert.equal((await call('/workspace', cookie.split(';')[0])).reached, true);
});
test('e-mail fora da lista, não verificado, nonce, state ou assinatura errados não entram', async () => {
  const other = await jose.generateKeyPair('RS256');
  for (const response of [
    await login({ email: 'intruder@example.test' }),
    await login({ email_verified: false }),
    await login({ nonce: 'outro' }),
    await login({}, { state: 'outro' }),
    await login({}, { key: other.privateKey }),
  ]) {
    assert.equal(session(response), undefined);
    assert.match(response.headers.get('location'), /\/login\?erro=/);
  }
});
test('sem sessão ou com cookie forjado: API recusa e workspace vai para o login', async () => {
  const forged = '__Host-cc_session=' + await new jose.SignJWT({ email: 'operator@example.test' }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('1h').sign(new TextEncoder().encode('another-secret-another-secret-123456'));
  for (const cookie of [undefined, forged]) {
    assert.equal((await call('/api/companies', cookie)).reached, false);
    for (const path of ['/workspace', '/workspace/', '/%77orkspace', '/workspace.rsc'])
      assert.deepEqual(await call(path, cookie), { status: 302, reached: false, location: app + '/login' }, path);
  }
  for (const path of ['/', '/login', '/auth/google']) assert.equal((await call(path)).reached, true, path);
});
test('remover o e-mail da lista derruba a sessão já emitida', async () => {
  const cookie = session(await login()).split(';')[0];
  settings = { ...configured, SMART_SEND_OWNER_MAP: '{}' };
  try { assert.deepEqual(await call('/api/companies', cookie), { status: 403, reached: false, location: null }); }
  finally { settings = configured; }
});
test('mutação com sessão ainda exige Origin do próprio site', async () => {
  const cookie = session(await login()).split(';')[0];
  assert.equal((await call('/api/emails', cookie, { method: 'POST', headers: { origin: 'https://attacker.test' } })).reached, false);
  assert.equal((await call('/api/emails', cookie, { method: 'POST', headers: { origin: app } })).reached, true);
});
test('segredo curto ou ausente não emite sessão', async () => {
  settings = { ...configured, SESSION_SECRET: 'curto' };
  try { assert.match(startLogin(new Request(app + '/auth/google')).headers.get('location'), /\/login\?erro=configuracao/); }
  finally { settings = configured; }
});
test('sair apaga a sessão e recusa origem externa', () => {
  const response = logout(new Request(app + '/auth/logout', { method: 'POST', headers: { origin: app } }));
  assert.equal(response.status, 303);
  assert.match(response.headers.get('set-cookie'), /__Host-cc_session=;.*Max-Age=0/);
  assert.equal(logout(new Request(app + '/auth/logout', { method: 'POST', headers: { origin: 'https://attacker.test' } })).status, 403);
});
