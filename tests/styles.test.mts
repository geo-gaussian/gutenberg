import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'bun:test';
import { mdToPdf } from 'md-to-pdf';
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

	test('keeps wide Markdown tables within the printable content width', async () => {
		const launchOptions = process.env.GUTENBERG_NO_SANDBOX === '1' ? { args: ['--no-sandbox'] } : {};
		const { content: html } = await mdToPdf(
			{ path: fileURLToPath(new URL('./fixtures/wide-table/table.md', import.meta.url)) },
			{
				dest: '/dev/null',
				as_html: true,
				stylesheet: [],
				css: bundleStylesheet(DEFAULT_STYLESHEET_PATH),
				body_class: ['markdown-body'],
				launch_options: launchOptions,
			},
		);
		const browser = await puppeteer.launch(launchOptions);
		try {
			const page = await browser.newPage();
			await page.setViewport({ width: PRINTABLE_CONTENT_WIDTH, height: 800 });
			await page.setContent(html);
			const dimensions = await page.evaluate(() => {
				const table = document.querySelector('table');
				const code = table?.querySelector('code');
				return {
					clientWidth: document.documentElement.clientWidth,
					scrollWidth: document.documentElement.scrollWidth,
					tableWidth: Math.round(table?.getBoundingClientRect().width ?? 0),
					tableFontSize: parseFloat(table ? getComputedStyle(table).fontSize : '0'),
					codeFontSize: parseFloat(code ? getComputedStyle(code).fontSize : '0'),
				};
			});
			assert.equal(dimensions.scrollWidth, dimensions.clientWidth);
			assert.ok(dimensions.tableWidth > 0);
			assert.ok(dimensions.tableWidth <= dimensions.clientWidth);
			assert.ok(Math.abs(dimensions.tableFontSize - (10 * 96) / 72) < 0.01);
			assert.equal(dimensions.codeFontSize, dimensions.tableFontSize);
		} finally {
			await browser.close();
		}
	});

	test('left-aligns paragraphs with inline code while keeping prose justified', async () => {
		const launchOptions = process.env.GUTENBERG_NO_SANDBOX === '1' ? { args: ['--no-sandbox'] } : {};
		const { content: html } = await mdToPdf(
			{ path: fileURLToPath(new URL('./fixtures/inline-code/paragraphs.md', import.meta.url)) },
			{
				dest: '/dev/null',
				as_html: true,
				stylesheet: [],
				css: bundleStylesheet(DEFAULT_STYLESHEET_PATH),
				body_class: ['markdown-body'],
				launch_options: launchOptions,
			},
		);
		const browser = await puppeteer.launch(launchOptions);
		try {
			const page = await browser.newPage();
			await page.setContent(html);
			const typography = await page.evaluate(() => {
				const paragraphs = [...document.querySelectorAll('p')];
				const plain = paragraphs.find((paragraph) => !paragraph.querySelector('code'));
				const withCode = paragraphs.find((paragraph) => paragraph.querySelector('code'));
				const code = withCode?.querySelector('code');
				const codeStyle = code ? getComputedStyle(code) : undefined;
				return {
					plainAlign: plain ? getComputedStyle(plain).textAlign : '',
					withCodeAlign: withCode ? getComputedStyle(withCode).textAlign : '',
					codePaddingLeft: codeStyle ? parseFloat(codeStyle.paddingLeft) : 0,
					codeFontSize: codeStyle ? parseFloat(codeStyle.fontSize) : 0,
				};
			});
			assert.equal(typography.plainAlign, 'justify');
			assert.equal(typography.withCodeAlign, 'left');
			assert.ok(Math.abs(typography.codePaddingLeft - typography.codeFontSize * 0.2) < 0.01);
		} finally {
			await browser.close();
		}
	});
});
