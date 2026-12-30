import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { MODULE_ROOT } from './config.mjs';

const FONT_FAMILY_DIRECTORIES = [
	'literata',
	'plus-jakarta-sans',
	'cascadia-code',
	'noto-color-emoji',
	'euler-math',
] as const;

const FONT_URL_PATTERN = /url\((['"]?)([^'")]+)\1\)/g;

function mimeTypeFor(filePath: string): string {
	switch (path.extname(filePath).toLowerCase()) {
		case '.woff2':
			return 'font/woff2';
		case '.woff':
			return 'font/woff';
		case '.otf':
			return 'font/otf';
		case '.ttf':
			return 'font/ttf';
		default:
			throw new Error(`Unsupported font file type: ${filePath}`);
	}
}

function fontFileForUrl(stylesDirectory: string, url: string): string {
	if (/^https?:\/\//i.test(url)) {
		const pathname = new URL(url).pathname;
		return path.join(stylesDirectory, path.basename(pathname));
	}
	return path.resolve(stylesDirectory, url);
}

function inlineFontUrls(stylesDirectory: string, css: string): string {
	return css.replace(FONT_URL_PATTERN, (match, _quote: string, url: string) => {
		if (url.startsWith('data:')) return match;
		const fontFile = fontFileForUrl(stylesDirectory, url);
		if (!existsSync(fontFile)) {
			throw new Error(`Font asset not found: ${fontFile}`);
		}
		const encoded = readFileSync(fontFile).toString('base64');
		return `url(data:${mimeTypeFor(fontFile)};base64,${encoded})`;
	});
}

export function buildFontCss(fontsRoot = path.join(MODULE_ROOT, 'fonts')): string {
	const styles: string[] = [];
	for (const directoryName of FONT_FAMILY_DIRECTORIES) {
		const directory = path.join(fontsRoot, directoryName);
		const cssFiles = readdirSync(directory)
			.filter((fileName) => fileName.endsWith('.css'))
			.sort();
		if (cssFiles.length === 0) {
			throw new Error(`No font stylesheet found in ${directory}`);
		}
		for (const cssFile of cssFiles) {
			const cssPath = path.join(directory, cssFile);
			const css = readFileSync(cssPath, 'utf8');
			styles.push(inlineFontUrls(directory, css).trim());
		}
	}
	return `${styles.join('\n')}\n`;
}
