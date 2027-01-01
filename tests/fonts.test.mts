import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'bun:test';
import { buildFontCss } from '../src/fonts.mjs';

const FAMILIES = ['literata', 'plus-jakarta-sans', 'cascadia-code', 'noto-color-emoji', 'euler-math'];

async function createFontsTree(): Promise<string> {
	const root = await mkdtemp(path.join(os.tmpdir(), 'gutenberg-fonts-'));
	for (const family of FAMILIES) {
		await mkdir(path.join(root, family));
	}
	return root;
}

describe('font embedding errors', () => {
	test('supports all local font MIME types', async () => {
		const root = await createFontsTree();
		try {
			const extensions = ['woff', 'ttf', 'woff2', 'otf', 'ttf'];
			for (const [index, family] of FAMILIES.entries()) {
				const extension = extensions[index];
				await writeFile(path.join(root, family, `font.${extension}`), 'font');
				await writeFile(
					path.join(root, family, 'style.css'),
					`.${family} { src: url("font.${extension}"); background: url("data:font/woff2;base64,AA=="); }\n`,
				);
			}
			const css = buildFontCss(root);
			for (const mime of ['font/woff', 'font/ttf', 'font/woff2', 'font/otf']) {
				assert.ok(css.includes(`data:${mime};base64,`), `expected ${mime} embedding`);
			}
			assert.match(css, /url\("data:font\/woff2;base64,AA=="/);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	test('rejects remote, missing, unsupported and absent font stylesheets', async () => {
		const root = await createFontsTree();
		const literata = path.join(root, 'literata');
		const stylePath = path.join(literata, 'style.css');
		try {
			await writeFile(stylePath, '.x { src: url("https://example.com/font.woff2"); }\n');
			assert.throws(() => buildFontCss(root), /Remote font URL is not allowed/);

			await writeFile(stylePath, '.x { src: url("missing.ttf"); }\n');
			assert.throws(() => buildFontCss(root), /Font asset not found/);

			await writeFile(path.join(literata, 'font.eot'), 'font');
			await writeFile(stylePath, '.x { src: url("font.eot"); }\n');
			assert.throws(() => buildFontCss(root), /Unsupported font file type/);

			await unlink(stylePath);
			assert.throws(() => buildFontCss(root), /No font stylesheet found/);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});
});
