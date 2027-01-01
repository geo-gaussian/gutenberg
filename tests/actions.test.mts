import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'bun:test';

const moduleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const actionDir = path.join(moduleRoot, 'actions/print');
const actionPath = path.join(actionDir, 'action.yml');
const scriptPath = path.join(moduleRoot, 'scripts/print-action.sh');

interface ActionInput {
	description?: string;
	required?: boolean;
	default?: string;
}

interface ActionOutput {
	description?: string;
	value?: string;
}

interface ActionStep {
	name?: string;
	uses?: string;
	shell?: string;
	'working-directory'?: string;
	env?: Record<string, string>;
	run?: string;
	with?: Record<string, unknown>;
}

interface ActionMetadata {
	name?: string;
	description?: string;
	inputs?: Record<string, ActionInput>;
	outputs?: Record<string, ActionOutput>;
	runs?: {
		using?: string;
		steps?: ActionStep[];
	};
}

function loadAction(): ActionMetadata {
	return Bun.YAML.parse(readFileSync(actionPath, 'utf8')) as ActionMetadata;
}

function runActionScript(
	rootDir: string,
	overrides: Record<string, string> = {},
): { status: number | null; output: string } {
	const result = spawnSync('sh', [scriptPath], {
		cwd: rootDir,
		encoding: 'utf8',
		env: {
			...process.env,
			GUTENBERG_MODULE_ROOT: moduleRoot,
			GUTENBERG_SOURCE: '.',
			GUTENBERG_OUTPUT: 'out',
			GUTENBERG_THEME: '',
			GUTENBERG_STYLESHEET: '',
			...overrides,
		},
	});
	return {
		status: result.status,
		output: `${result.stdout}${result.stderr}`,
	};
}

describe('Gutenberg print composite action', () => {
	test('declares a valid composite action with the reusable workflow inputs', () => {
		const action = loadAction();
		assert.ok(action.name);
		assert.ok(action.description);
		assert.equal(action.inputs?.source?.required, false);
		assert.equal(action.inputs?.source?.default, '.');
		assert.equal(action.inputs?.output?.default, 'bin/docs');
		assert.equal(action.inputs?.theme?.default, '');
		assert.equal(action.inputs?.stylesheet?.default, '');
		assert.equal(action.inputs?.['artefact-name']?.default, 'documents');
		assert.equal(action.outputs?.['artefact-name']?.value, '${{ inputs.artefact-name }}');
		assert.equal(action.runs?.using, 'composite');

		const steps = action.runs?.steps ?? [];
		assert.ok(steps.length >= 5);
		for (const step of steps) {
			if (step.uses) {
				assert.match(step.uses, /@v\d+(?:\.\d+)*$/, `Unpinned action: ${step.uses}`);
			}
			if (step.run) {
				assert.ok(step.shell, `Run step has no shell: ${step.name ?? step.run}`);
				assert.doesNotMatch(step.run, /\n/, `Run step must be one command: ${step.name ?? step.run}`);
				assert.doesNotMatch(step.run, /\$\{\{\s*inputs\./, 'Action inputs must not be interpolated in shell');
			}
		}

		const build = steps.find((step) => step.name === 'Build documents');
		assert.ok(build?.run?.includes('scripts/print-action.sh'));
		assert.equal(build?.env?.GUTENBERG_SOURCE, '${{ inputs.source }}');
		assert.equal(build?.env?.GUTENBERG_OUTPUT, '${{ inputs.output }}');
		assert.equal(build?.env?.GUTENBERG_THEME, '${{ inputs.theme }}');
		assert.equal(build?.env?.GUTENBERG_STYLESHEET, '${{ inputs.stylesheet }}');
		assert.match(build?.env?.GUTENBERG_MODULE_ROOT ?? '', /\$\{\{\s*github\.action_path\s*\}\}/);

		const upload = steps.find((step) => step.uses === 'actions/upload-artifact@v7');
		assert.equal(upload?.with?.name, '${{ inputs.artefact-name }}');
		assert.equal(upload?.with?.path, '${{ inputs.output }}');
		assert.equal(upload?.with?.['if-no-files-found'], 'error');
	});

	test('resolves the module root from its action directory', () => {
		assert.equal(path.resolve(actionDir, '../..'), moduleRoot);
		assert.ok(existsSync(path.join(path.resolve(actionDir, '../..'), 'src/cli.mts')));
		assert.ok(existsSync(scriptPath));
	});

	test('renders a PDF and reports missing input through the action command path', async () => {
		const rootDir = await mkdtemp(path.join(os.tmpdir(), 'gutenberg-action-'));
		try {
			await writeFile(path.join(rootDir, 'sample.md'), '# Action fixture\n\nBehaviour.\n');
			const success = runActionScript(rootDir);
			assert.equal(success.status, 0, success.output);
			const generated = path.join(rootDir, 'out', 'sample.pdf');
			const pdf = await readFile(generated);
			assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');

			const failure = runActionScript(rootDir, {
				GUTENBERG_SOURCE: 'missing.md',
				GUTENBERG_OUTPUT: 'failed',
			});
			assert.notEqual(failure.status, 0, failure.output);
			assert.match(failure.output, /missing\.md|not found|no Markdown/i);
		} finally {
			await rm(rootDir, { recursive: true, force: true });
		}
	});
});
