import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { loader } from './smart-test-loader.mjs';

// Real routes, real Drizzle and real PostgreSQL errors: the bug was in how the error is read.
const engine = new PGlite(), db = drizzle(engine);
const load = loader({ '@/db': { getDb: () => db }, 'next/server': { NextResponse: { json: (value, init) => Response.json(value, init) } } });
const companiesRoute = load('app/api/companies/route.ts');
const companyRoute = load('app/api/companies/[id]/route.ts');
const importsRoute = load('app/api/imports/route.ts');

const request = body => new Request('https://app.test/api', { method: 'POST', body: JSON.stringify(body) });
const create = (name, cnpj) => companiesRoute.POST(request({ name, cnpj }));
const duplicated = { error: 'Já existe uma empresa com este CNPJ.' };

before(async () => {
  await engine.exec('create role anon; create role authenticated; create role service_role;');
  await engine.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8').replace(/﻿/g, ''));
});
after(() => engine.close());

test('cadastro com CNPJ repetido responde 409', async () => {
  assert.equal((await create('Primeira', '11222333000181')).status, 201);
  const response = await create('Segunda', '11.222.333/0001-81');
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), duplicated);
});
test('edição que repete o CNPJ de outra empresa responde 409', async () => {
  const other = await (await create('Terceira', '45723174000110')).json();
  const response = await companyRoute.PATCH(request({ name: 'Terceira', cnpj: '11222333000181' }), { params: Promise.resolve({ id: String(other.id) }) });
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), duplicated);
});
test('importação informa CNPJ duplicado quando outra gravação chega antes', async () => {
  // Simulates the concurrent insert that happens between the lookup and the write.
  await engine.exec(`create function raise_duplicate() returns trigger language plpgsql as $$ begin raise unique_violation; end $$;
    create trigger concurrent_insert before insert on companies for each row when (new.name = 'Concorrente') execute function raise_duplicate();`);
  const response = await importsRoute.POST(request({ fileName: 'teste.csv', strategy: 'skip', rows: [{ name: 'Concorrente', cnpj: '19131243000197' }] }));
  const result = await response.json();
  assert.match(JSON.stringify(result), /CNPJ duplicado/);
});
test('outras falhas do banco não viram aviso de CNPJ duplicado', async () => {
  await engine.exec(`create function raise_other() returns trigger language plpgsql as $$ begin raise check_violation; end $$;
    create trigger other_failure before insert on companies for each row when (new.name = 'Falha') execute function raise_other();`);
  await assert.rejects(create('Falha', '06990590000123'));
});
