import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const moduleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(moduleRoot, 'src/cli.mts');
const fixtureDir = path.join(moduleRoot, 'tests/fixtures/basic');

function runCli(args: string[]) {
	return spawnSync(process.execPath, ['--import', 'tsx', cliPath, ...args], {
		cwd: moduleRoot,
		encoding: 'utf8',
	});
}

test('uses --root with the default source of .', () => {
	const result = runCli(['--list', '--root', fixtureDir]);
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout.trim(), 'sample.md');
});

test('rejects a missing repository root', () => {
	const result = runCli(['--list', '--root', path.join(fixtureDir, 'does-not-exist')]);
	assert.equal(result.status, 1);
	assert.match(result.stderr, /Repository root is not a directory/);
});
