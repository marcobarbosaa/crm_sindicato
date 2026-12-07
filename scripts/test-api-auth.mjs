import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as jose from 'jose';
import { loader } from './smart-test-loader.mjs';

const { publicKey, privateKey } = await jose.generateKeyPair('RS256');
const issuer = 'https://synthetic.cloudflareaccess.com', audience = 'synthetic-audience';
const configured = { SMART_SEND_ACCESS_ISSUER: issuer, SMART_SEND_ACCESS_AUD: audience, SMART_SEND_OWNER_MAP: '{"operator@example.test":"local-preview-user","other@example.test":"owner-b"}' };
let settings = configured, delivered = [];
const load = loader({
  jose: { ...jose, createRemoteJWKSet: () => publicKey },
  './attachment-storage': { storageConfig: key => settings[key] },
  'vinext/server/fetch-handler': { fetch: request => { delivered.push(new URL(request.url).pathname); return new Response('app'); } },
});
const worker = load('worker.ts').default;

const token = (email = 'operator@example.test') => new jose.SignJWT({ email }).setProtectedHeader({ alg: 'RS256' }).setIssuer(issuer).setAudience(audience).setSubject('synthetic-user').setIssuedAt().setExpirationTime('1h').sign(privateKey);
async function call(path, { method = 'GET', jwt, headers = {}, host = 'https://app.test' } = {}) {
  delivered = [];
  const request = new Request(host + path, { method, headers: { ...(jwt ? { 'cf-access-jwt-assertion': jwt } : {}), ...headers } });
  const response = await worker.fetch(request, {}, {});
  return { status: response.status, reached: delivered.length === 1 };
}

test('API sem JWT não chega à aplicação', async () => {
  for (const path of ['/api/companies', '/api/emails', '/api/settings', '/api/gmail/connect', '/api/gmail/callback', '/api'])
    assert.deepEqual(await call(path), { status: 401, reached: false }, path);
});
test('variações de escrita do caminho não contornam a autenticação', async () => {
  for (const path of ['/%61pi/companies', '/API/companies', '//api/companies', '/api%2Fcompanies', '/x/%2e%2e%2fapi/companies', '/api/smart-sends%2F..%2F..%2Fcompanies', '/api/attachments/cleanup/../../companies'])
    assert.equal((await call(path)).reached, false, path);
});
test('operador do workspace acessa; identidade de outro proprietário ou desconhecida não', async () => {
  assert.deepEqual(await call('/api/companies', { jwt: await token() }), { status: 200, reached: true });
  assert.deepEqual(await call('/api/companies', { jwt: await token('other@example.test') }), { status: 403, reached: false });
  assert.deepEqual(await call('/api/companies', { jwt: await token('intruder@example.test') }), { status: 403, reached: false });
  assert.deepEqual(await call('/api/companies', { jwt: 'unsigned.fake.token' }), { status: 403, reached: false });
});
test('mutações exigem Origin da própria aplicação', async () => {
  const jwt = await token();
  assert.deepEqual(await call('/api/emails', { method: 'POST', jwt }), { status: 403, reached: false });
  assert.deepEqual(await call('/api/emails', { method: 'POST', jwt, headers: { origin: 'https://attacker.test' } }), { status: 403, reached: false });
  assert.deepEqual(await call('/api/emails', { method: 'POST', jwt, headers: { origin: 'https://app.test' } }), { status: 200, reached: true });
});
test('sem configuração do Access a API fica fechada', async () => {
  settings = {};
  try { assert.deepEqual(await call('/api/companies', { jwt: await token() }), { status: 503, reached: false }); }
  finally { settings = configured; }
});
test('bypass local vale só em localhost', async () => {
  settings = { SMART_SEND_ALLOW_LOCAL: 'true' };
  try {
    assert.deepEqual(await call('/api/companies', { host: 'http://localhost:5173' }), { status: 200, reached: true });
    assert.equal((await call('/api/companies')).reached, false);
  } finally { settings = configured; }
});
test('páginas públicas e rotas com autenticação própria seguem para a aplicação', async () => {
  for (const path of ['/', '/workspace', '/branding/favicon.svg', '/api/smart-sends', '/api/smart-sends/batches'])
    assert.equal((await call(path)).reached, true, path);
  for (const path of ['/api/attachments/cleanup', '/api/email-campaigns/runner']) {
    assert.equal((await call(path, { method: 'POST' })).reached, true, path);
    assert.equal((await call(path)).reached, false, path + ' fora do POST');
  }
});
