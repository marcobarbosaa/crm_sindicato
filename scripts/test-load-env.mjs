import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const loadEnv = new URL('./load-env.mjs', import.meta.url).href;
// Import in a child process: the loader must never end the caller (CI has no .env).
function run(dotenv) {
  const cwd = mkdtempSync(join(tmpdir(), 'load-env-'));
  try {
    if (dotenv) writeFileSync(join(cwd, '.env'), dotenv);
    const script = `await import(${JSON.stringify(loadEnv)}); console.log('continuou:' + (process.env.LOAD_ENV_PROBE || ''));`;
    return spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd, encoding: 'utf8' }).stdout.trim();
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

test('sem .env o comando que importou continua', () => {
  assert.equal(run(), 'continuou:');
});
test('com .env as variáveis são carregadas', () => {
  assert.equal(run('LOAD_ENV_PROBE="valor"\n'), 'continuou:valor');
});
