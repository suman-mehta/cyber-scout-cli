import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const cliPath = resolve('src', 'index.js');

test('CLI scans a vulnerable JavaScript file', async (t) => {
  const tempFile = resolve('test', 'temp-vuln.js');
  const vulnerableCode = `const exec = require('child_process').exec; eval('console.log(1)');`;
  await writeFile(tempFile, vulnerableCode, 'utf8');

  const result = spawnSync(process.execPath, [cliPath, '--file', tempFile], {
    encoding: 'utf8'
  });

  assert.strictEqual(result.status, 0);
  assert.match(result.stdout, /Potential vulnerabilities:/);
  assert.match(result.stdout, /- Use of eval\(\)/);
  assert.match(result.stdout, /- Exec of child process/);

  await rm(tempFile);
});

test('CLI performs a basic OSINT GET request', async (t) => {
  const result = spawnSync(process.execPath, [cliPath, '--url', 'https://example.com'], {
    encoding: 'utf8'
  });

  assert.strictEqual(result.status, 0);
  assert.match(result.stdout, /Status: 200/);
});