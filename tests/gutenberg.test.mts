import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'bun:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_STYLESHEET_PATH, DEFAULT_THEME_PATH } from '../src/assets.mjs';
import {
	DEFAULT_RENDERING_DEFAULTS_PATH,
	loadConfig,
	loadRenderingDefaults,
	resolveDocumentOptions,
	validateConfig,
	validateRenderingDefaults,
} from '../src/config.mjs';
import { buildDocuments, findMarkdownFiles, listMarkdownFiles } from '../src/docs.mjs';
import { buildFontCss } from '../src/fonts.mjs';

const moduleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtureDir = path.join(moduleRoot, 'tests/fixtures/basic');
const samplePath = path.join(fixtureDir, 'sample.md');

describe('configuration', () => {
	test('uses module defaults without configuration or overrides', () => {
		assert.deepEqual(resolveDocumentOptions('/repo', {}, {}), {
			rootDir: path.resolve('/repo'),
			sourcePath: path.resolve('/repo'),
			outputDir: path.resolve('/repo/bin/docs'),
			themePath: DEFAULT_THEME_PATH,
			stylesheetPath: DEFAULT_STYLESHEET_PATH,
			noSandbox: false,
		});
	});

	test('applies repository config and lets CLI overrides win', () => {
		const config = {
			source: 'docs',
			output: 'build/pdfs',
			theme: 'themes/custom.json',
			stylesheet: 'styles/custom.css',
		};
		const fromConfig = resolveDocumentOptions('/repo', config, {});
		assert.equal(fromConfig.sourcePath, path.resolve('/repo/docs'));
		assert.equal(fromConfig.outputDir, path.resolve('/repo/build/pdfs'));
		assert.equal(fromConfig.themePath, path.resolve('/repo/themes/custom.json'));
		assert.equal(fromConfig.stylesheetPath, path.resolve('/repo/styles/custom.css'));

		const overridden = resolveDocumentOptions('/repo', config, {
			source: 'pages',
			output: 'out',
			theme: 'themes/other.json',
			stylesheet: '',
		});
		assert.equal(overridden.sourcePath, path.resolve('/repo/pages'));
		assert.equal(overridden.outputDir, path.resolve('/repo/out'));
		assert.equal(overridden.themePath, path.resolve('/repo/themes/other.json'));
		assert.equal(overridden.stylesheetPath, path.resolve('/repo/styles/custom.css'));
	});

	test('loads rendering defaults from config/rendering-defaults.yaml', () => {
		assert.equal(DEFAULT_RENDERING_DEFAULTS_PATH, path.join(moduleRoot, 'config/rendering-defaults.yaml'));
		const defaults = loadRenderingDefaults();
		assert.ok(defaults.ignoredDirectories.includes('node_modules'));
		assert.ok(defaults.ignoredDirectories.includes('.gutenberg-module'));
		assert.ok(defaults.languages.includes('typescript'));
		assert.ok(defaults.languages.includes('mermaid'));
	});

	test('validates rendering defaults', () => {
		assert.throws(
			() => validateRenderingDefaults({ 'ignored-directories': ['a'], languages: ['b'], extra: true }, 'test'),
			/unknown key/,
		);
		assert.throws(
			() => validateRenderingDefaults({ 'ignored-directories': [], languages: ['b'] }, 'test'),
			/non-empty list/,
		);
		assert.throws(
			() => validateRenderingDefaults({ 'ignored-directories': ['a'], languages: ['b', 'b'] }, 'test'),
			/duplicate entries/,
		);
	});

	test('rejects malformed configuration and rendering defaults', () => {
		assert.throws(() => validateRenderingDefaults([], 'test'), /expected a mapping/);
		assert.throws(() => validateRenderingDefaults({ 'ignored-directories': ['a'] }, 'test'), /missing key/);
		assert.throws(
			() => validateRenderingDefaults({ 'ignored-directories': ['a'], languages: [''] }, 'test'),
			/non-empty string/,
		);
		assert.throws(() => validateConfig([], 'test'), /expected a mapping/);
		assert.deepEqual(validateConfig({ 'no-sandbox': true }), { noSandbox: true });
	});

	test('loads optional config and rejects invalid values and missing explicit files', async () => {
		const tempDir = await mkdtemp(path.join(os.tmpdir(), 'gutenberg-config-'));
		try {
			assert.deepEqual(loadConfig(tempDir), {});
			await writeFile(path.join(tempDir, 'gutenberg.yaml'), 'source: docs\noutput: out\n');
			assert.deepEqual(loadConfig(tempDir), { source: 'docs', output: 'out' });
			await writeFile(path.join(tempDir, 'invalid.yaml'), 'source: [unclosed\n');
			assert.throws(() => loadConfig(tempDir, 'invalid.yaml'), /Invalid configuration YAML/);
			assert.throws(() => validateConfig({ source: 42 }, 'test'), /"source" must be a non-empty string/);
			assert.throws(() => validateConfig({ unknown: true }, 'test'), /unknown key/);
			assert.throws(() => validateConfig({ 'no-sandbox': 'yes' }, 'test'), /"no-sandbox" must be a boolean/);
			assert.equal(resolveDocumentOptions('/repo', { noSandbox: true }, {}).noSandbox, true);
			assert.equal(resolveDocumentOptions('/repo', { noSandbox: true }, { noSandbox: false }).noSandbox, false);
			assert.throws(() => loadConfig(tempDir, 'missing.yaml'), /Configuration file not found/);
		} finally {
			await rm(tempDir, { recursive: true, force: true });
		}
	});
});

describe('configuration file errors', () => {
	test('rejects invalid rendering defaults YAML and malformed themes', async () => {
		const tempDir = await mkdtemp(path.join(os.tmpdir(), 'gutenberg-errors-'));
		try {
			const invalidDefaults = path.join(tempDir, 'defaults.yaml');
			await writeFile(invalidDefaults, 'ignored-directories: [unclosed\n');
			assert.throws(() => loadRenderingDefaults(invalidDefaults), /Invalid rendering defaults YAML/);

			const invalidThemeJson = path.join(tempDir, 'invalid-theme.json');
			await writeFile(invalidThemeJson, '{ bad json');
			await assert.rejects(
				() =>
					buildDocuments({
						rootDir: fixtureDir,
						sourcePath: samplePath,
						outputDir: path.join(tempDir, 'out-json'),
						themePath: invalidThemeJson,
						stylesheetPath: DEFAULT_STYLESHEET_PATH,
					}),
				/Invalid theme JSON/,
			);

			const invalidTheme = path.join(tempDir, 'invalid-theme-object.json');
			await writeFile(invalidTheme, '{"setting": {}}');
			await assert.rejects(
				() =>
					buildDocuments({
						rootDir: fixtureDir,
						sourcePath: samplePath,
						outputDir: path.join(tempDir, 'out-object'),
						themePath: invalidTheme,
						stylesheetPath: DEFAULT_STYLESHEET_PATH,
					}),
				/Invalid theme/,
			);
		} finally {
			await rm(tempDir, { recursive: true, force: true });
		}
	});
});

describe('markdown discovery', () => {
	test('lists Markdown files relative to the repository root', async () => {
		assert.deepEqual(await listMarkdownFiles(moduleRoot, fixtureDir), ['tests/fixtures/basic/sample.md']);
	});

	test('rejects a non-Markdown file target', async () => {
		await assert.rejects(
			() => findMarkdownFiles(path.join(fixtureDir, 'not-markdown.txt')),
			/Target file is not a Markdown/,
		);
	});

	test('rejects source files outside the repository root', async () => {
		await assert.rejects(
			() => listMarkdownFiles(fixtureDir, path.join(moduleRoot, 'README.md')),
			/Source file is outside the repository root/,
		);
	});

	test('ignores directories listed in rendering defaults', async () => {
		const tempDir = await mkdtemp(path.join(os.tmpdir(), 'gutenberg-discovery-'));
		try {
			await writeFile(path.join(tempDir, 'keep.md'), '# Keep\n');
			await mkdir(path.join(tempDir, 'node_modules'));
			await writeFile(path.join(tempDir, 'node_modules', 'skip.md'), '# Skip\n');
			await mkdir(path.join(tempDir, 'bin'));
			await writeFile(path.join(tempDir, 'bin', 'skip.md'), '# Skip\n');
			await mkdir(path.join(tempDir, 'nested'));
			await writeFile(path.join(tempDir, 'nested', 'keep.md'), '# Nested\n');
			assert.deepEqual(await listMarkdownFiles(tempDir, tempDir), ['keep.md', 'nested/keep.md']);
		} finally {
			await rm(tempDir, { recursive: true, force: true });
		}
	});
});

describe('embedded fonts', () => {
	test('embeds the vendored font families as local data URLs', () => {
		const css = buildFontCss();
		for (const family of ['Literata', 'Plus Jakarta Sans', 'Cascadia Code', 'Noto Color Emoji', 'Euler']) {
			assert.match(css, new RegExp(`font-family: '${family}'`));
		}
		assert.match(css, /url\(data:font\/woff2;base64,/);
		assert.match(css, /url\(data:font\/otf;base64,/);
		assert.doesNotMatch(css, /https?:\/\//);
	});
});

describe('PDF rendering', () => {
	test('renders a smoke document with all supported features', async () => {
		const outputDir = await mkdtemp(path.join(os.tmpdir(), 'gutenberg-pdf-'));
		try {
			const logs: string[] = [];
			const generated = await buildDocuments({
				rootDir: fixtureDir,
				sourcePath: samplePath,
				outputDir,
				themePath: DEFAULT_THEME_PATH,
				stylesheetPath: DEFAULT_STYLESHEET_PATH,
				noSandbox: process.env.GUTENBERG_NO_SANDBOX === '1',
				log: (message) => logs.push(message),
			});

			assert.equal(generated.length, 1);
			assert.equal(generated[0], path.join(outputDir, 'sample.pdf'));
			const pdf = await readFile(generated[0]);
			assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
			assert.ok(pdf.length > 10_000, `expected a non-trivial PDF, got ${pdf.length} bytes`);
			const pdfText = pdf.toString('latin1');
			for (const fontName of ['Literata', 'PlusJakartaSans', 'CascadiaCode', 'NotoColorEmoji', 'Euler-Math']) {
				assert.ok(pdfText.includes(fontName), `expected PDF to embed ${fontName}`);
			}
			assert.match(logs.join('\n'), /Exported: .*sample\.pdf/);
		} finally {
			await rm(outputDir, { recursive: true, force: true });
		}
	});

	test('fails clearly when overridden assets are missing', async () => {
		await assert.rejects(
			() =>
				buildDocuments({
					rootDir: fixtureDir,
					sourcePath: samplePath,
					outputDir: path.join(os.tmpdir(), 'unused-gutenberg-output'),
					themePath: DEFAULT_THEME_PATH,
					stylesheetPath: path.join(fixtureDir, 'missing.css'),
				}),
			/Stylesheet file not found/,
		);
		await assert.rejects(
			() =>
				buildDocuments({
					rootDir: fixtureDir,
					sourcePath: samplePath,
					outputDir: path.join(os.tmpdir(), 'unused-gutenberg-output'),
					themePath: path.join(fixtureDir, 'missing-theme.json'),
					stylesheetPath: DEFAULT_STYLESHEET_PATH,
				}),
			/Theme file not found/,
		);
	});
});
