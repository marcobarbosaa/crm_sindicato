import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { loader } from './smart-test-loader.mjs';

// Rotas reais de /api/gmail/status contra PostgreSQL real (PGlite) com todas as migrações.
const engine = new PGlite(), schema = loader()('db/schema.ts'), db = drizzle(engine, { schema });
const route = loader({ '@/db': { getDb: () => db }, '@/db/schema': schema, 'next/server': { NextResponse: { json: (value, init) => Response.json(value, init) } } })('app/api/gmail/status/route.ts');
const { emailAccounts, emailCampaigns, documentSendBatches } = schema;
const owner = 'local-preview-user', scopes = 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly';
let ids;
before(async () => {
  await engine.exec('create role anon; create role authenticated;');
  await engine.exec(readFileSync('supabase/schema.sql', 'utf8').replace(/﻿/g, ''));
  for (const file of readdirSync('supabase/migrations').sort()) await engine.exec(readFileSync('supabase/migrations/' + file, 'utf8').replace(/﻿/g, ''));
});
after(async () => { await engine.close(); });
beforeEach(async () => {
  await engine.exec('truncate email_campaigns, document_send_batches, email_templates, email_accounts, activity_logs restart identity cascade');
  const now = new Date(), base = { provider: 'GMAIL', encryptedRefreshToken: 'x', scopes, connectedAt: now, updatedAt: now };
  ids = (await db.insert(emailAccounts).values([
    { ...base, ownerId: owner, email: 'a@example.test', isDefault: true },
    { ...base, ownerId: owner, email: 'b@example.test' },
    { ...base, ownerId: owner, email: 'c@example.test' },
    { ...base, ownerId: 'foreign', email: 'f@example.test', isDefault: true },
  ]).returning()).map(row => Number(row.id));
});
const req = (method, path = '', body) => new Request('https://app.test/api/gmail/status' + path, { method, ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) });
const rows = async () => (await db.select().from(emailAccounts)).filter(row => row.ownerId === owner).sort((a, b) => a.id - b.id);

test('GET lista só as contas do dono, a padrão e o limite', async () => {
  const data = await (await route.GET()).json();
  assert.deepEqual(data.accounts.map(a => a.email), ['a@example.test', 'b@example.test', 'c@example.test']);
  assert.equal(data.accounts.filter(a => a.isDefault).length, 1); assert.equal(data.maxAccounts, 5);
  assert.equal(data.account.email, 'a@example.test'); assert.equal(data.connected, true);
});
test('PATCH troca a conta padrão e recusa conta de outro dono', async () => {
  assert.equal((await route.PATCH(req('PATCH', '', { id: ids[1] }))).status, 200);
  assert.deepEqual((await rows()).filter(r => r.isDefault).map(r => r.email), ['b@example.test']);
  assert.equal((await route.PATCH(req('PATCH', '', { id: ids[3] }))).status, 404);
  assert.deepEqual((await rows()).filter(r => r.isDefault).map(r => r.email), ['b@example.test']);
});
test('DELETE exige id', async () => { assert.equal((await route.DELETE(req('DELETE'))).status, 400); assert.equal((await rows()).length, 3); });
test('DELETE da conta padrão promove a de menor id restante', async () => {
  assert.equal((await route.DELETE(req('DELETE', '?id=' + ids[0]))).status, 200);
  const left = await rows(); assert.deepEqual(left.map(r => r.email), ['b@example.test', 'c@example.test']);
  assert.deepEqual(left.filter(r => r.isDefault).map(r => r.email), ['b@example.test']);
});
test('DELETE de conta não padrão mantém a padrão; a última conta sai sem erro', async () => {
  assert.equal((await route.DELETE(req('DELETE', '?id=' + ids[2]))).status, 200);
  assert.deepEqual((await rows()).filter(r => r.isDefault).map(r => r.email), ['a@example.test']);
  await route.DELETE(req('DELETE', '?id=' + ids[1]));
  assert.equal((await route.DELETE(req('DELETE', '?id=' + ids[0]))).status, 200); assert.equal((await rows()).length, 0);
});
test('DELETE recusa conta de outro dono', async () => { assert.equal((await route.DELETE(req('DELETE', '?id=' + ids[3]))).status, 404); });
for (const status of ['READY', 'RUNNING', 'PAUSED']) test(`DELETE retorna 409 e nada é apagado se campanha ${status} usa a conta`, async () => {
  const now = new Date();
  await db.insert(emailCampaigns).values({ ownerId: owner, name: 'c', status, accountId: ids[1], createdAt: now, updatedAt: now });
  assert.equal((await route.DELETE(req('DELETE', '?id=' + ids[1]))).status, 409); assert.equal((await rows()).length, 3);
});
test('DELETE libera a conta quando a campanha está concluída e preserva a campanha', async () => {
  const now = new Date();
  const [campaign] = await db.insert(emailCampaigns).values({ ownerId: owner, name: 'c', status: 'COMPLETED', accountId: ids[1], createdAt: now, updatedAt: now }).returning();
  assert.equal((await route.DELETE(req('DELETE', '?id=' + ids[1]))).status, 200); assert.equal((await rows()).length, 2);
  const [kept] = await db.select().from(emailCampaigns); assert.equal(kept.id, campaign.id); assert.equal(kept.accountId, null);
});
test('DELETE retorna 409 se lote inteligente pronto usa a conta', async () => {
  const now = new Date();
  await db.insert(documentSendBatches).values({ ownerId: owner, name: 'lote', status: 'READY', accountId: ids[2], createdAt: now, updatedAt: now });
  assert.equal((await route.DELETE(req('DELETE', '?id=' + ids[2]))).status, 409); assert.equal((await rows()).length, 3);
});
test('migração: índice impede duas contas padrão e o mesmo e-mail em caixa diferente', async () => {
  const now = new Date(), base = { provider: 'GMAIL', encryptedRefreshToken: 'x', scopes, connectedAt: now, updatedAt: now, ownerId: owner };
  await assert.rejects(db.insert(emailAccounts).values({ ...base, email: 'd@example.test', isDefault: true }));
  await assert.rejects(db.insert(emailAccounts).values({ ...base, email: 'A@Example.test' }));
});
