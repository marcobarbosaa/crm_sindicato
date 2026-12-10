import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import ts from "typescript";

// email_accounts.id é bigint no Postgres e o driver o devolve como string.
// O schema precisa convertê-lo, senão comparações com colunas integer falham
// (a varredura de devoluções reiniciava da primeira página a cada execução).
test("id de email_accounts volta como número", () => {
  const source = readFileSync(new URL("../db/schema.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const loaded = { exports: {} };
  new Function("require", "module", "exports", outputText)(createRequire(import.meta.url), loaded, loaded.exports);
  const { emailAccounts, gmailDeliverySyncState } = loaded.exports;
  assert.strictEqual(emailAccounts.id.mapFromDriverValue("1"), 1);
  assert.strictEqual(gmailDeliverySyncState.emailAccountId.mapFromDriverValue("1"), 1);
});
