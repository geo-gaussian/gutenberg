import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'bun:test';
import puppeteer from 'puppeteer';
import { DEFAULT_STYLESHEET_PATH } from '../src/assets.mjs';
import { bundleStylesheet } from '../src/styles.mjs';

const PRINTABLE_CONTENT_WIDTH = Math.round((178 / 25.4) * 96);

describe('stylesheet bundling', () => {
	test('preserves the remarkable profile composition order', () => {
		const css = bundleStylesheet(DEFAULT_STYLESHEET_PATH);
		assert.doesNotMatch(css, /@import/);
		for (const expected of [
			'@page',
			"font-family: 'Literata'",
			"font-family: 'Cascadia Code'",
			'.katex',
			'.markdown-body table',
			'.ps-root',
		]) {
			assert.ok(css.includes(expected), `expected bundled CSS to include ${expected}`);
		}
		const order = ['.markdown-body {', '.katex', '.markdown-body table', '.ps-root'].map((item) => css.indexOf(item));
		assert.deepEqual(
			order,
			[...order].sort((left, right) => left - right),
		);
	});

	test('bundles nested imports relative to the importing stylesheet', async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), 'gutenberg-styles-'));
		try {
			await mkdir(path.join(root, 'theme'));
			await writeFile(
				path.join(root, 'profile.css'),
				["@import './theme/base.css';", '@import url("theme/extra.css");', '.profile { content: "profile"; }'].join(
					'\n',
				),
			);
			await writeFile(path.join(root, 'theme', 'base.css'), '.base { content: "base"; }\n');
			await writeFile(
				path.join(root, 'theme', 'extra.css'),
				["@import './nested.css';", '.extra { content: "extra"; }'].join('\n'),
			);
			await writeFile(path.join(root, 'theme', 'nested.css'), '.nested { content: "nested"; }\n');

			const result = bundleStylesheet(path.join(root, 'profile.css'));
			assert.doesNotMatch(result, /@import/);
			const positions = ['.base', '.nested', '.extra', '.profile'].map((selector) => result.indexOf(selector));
			assert.ok(positions.every((position) => position >= 0));
			assert.deepEqual(
				positions,
				[...positions].sort((left, right) => left - right),
			);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	test('rejects remote imports, missing imports, media conditions and cycles', async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), 'gutenberg-styles-'));
		try {
			await writeFile(path.join(root, 'remote.css'), "@import 'https://example.com/theme.css';\n");
			assert.throws(() => bundleStylesheet(path.join(root, 'remote.css')), /Remote stylesheet import/);

			await writeFile(path.join(root, 'protocol-remote.css'), "@import '//example.com/theme.css';\n");
			assert.throws(() => bundleStylesheet(path.join(root, 'protocol-remote.css')), /Remote stylesheet import/);

			await writeFile(path.join(root, 'missing.css'), "@import './nope.css';\n");
			assert.throws(() => bundleStylesheet(path.join(root, 'missing.css')), /Stylesheet file not found/);

			await writeFile(path.join(root, 'media.css'), "@import './base.css' print;\n");
			assert.throws(() => bundleStylesheet(path.join(root, 'media.css')), /media conditions are not supported/);

			await writeFile(path.join(root, 'a.css'), "@import './b.css';\n");
			await writeFile(path.join(root, 'b.css'), "@import './a.css';\n");
			assert.throws(() => bundleStylesheet(path.join(root, 'a.css')), /Circular stylesheet import/);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	test('keeps wide tables within the printable content width', async () => {
		const table = await readFile(new URL('./fixtures/wide-table/table.html', import.meta.url), 'utf8');
		const browser = await puppeteer.launch(process.env.GUTENBERG_NO_SANDBOX === '1' ? { args: ['--no-sandbox'] } : {});
		try {
			const page = await browser.newPage();
			await page.setViewport({ width: PRINTABLE_CONTENT_WIDTH, height: 800 });
			const stylesheet = bundleStylesheet(DEFAULT_STYLESHEET_PATH);
			await page.setContent(
				[
					'<!doctype html><html><head><style>',
					stylesheet,
					'</style></head><body class="markdown-body">',
					table,
					'</body></html>',
				].join(''),
			);
			const dimensions = await page.evaluate(() => ({
				clientWidth: document.documentElement.clientWidth,
				scrollWidth: document.documentElement.scrollWidth,
				tableWidth: Math.round(document.querySelector('table')?.getBoundingClientRect().width ?? 0),
			}));
			assert.equal(dimensions.scrollWidth, dimensions.clientWidth);
			assert.ok(dimensions.tableWidth > 0);
			assert.ok(dimensions.tableWidth <= dimensions.clientWidth);
		} finally {
			await browser.close();
		}
	});
});
