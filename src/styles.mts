import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const LOCAL_IMPORT_PATTERN =
	/^[ \t]*@import\s+(?:url\(\s*)?(["']?)([^"'\s;)]+)\1\s*\)?([^;]*);[ \t]*$/gm;

export function bundleStylesheet(
	entryPath: string,
	stack: ReadonlySet<string> = new Set(),
): string {
	const absolutePath = path.resolve(entryPath);
	if (!existsSync(absolutePath)) {
		throw new Error(`Stylesheet file not found: ${absolutePath}`);
	}
	if (stack.has(absolutePath)) {
		throw new Error(
			`Circular stylesheet import detected: ${[...stack, absolutePath].join(' -> ')}`,
		);
	}

	const nextStack = new Set(stack);
	nextStack.add(absolutePath);
	const css = readFileSync(absolutePath, 'utf8');
	const directory = path.dirname(absolutePath);

	const bundled = css.replace(
		LOCAL_IMPORT_PATTERN,
		(match: string, _quote: string, rawUrl: string, media: string) => {
			if (media.trim() !== '') {
				throw new Error(`Stylesheet import media conditions are not supported: ${match.trim()}`);
			}
			if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(rawUrl)) {
				throw new Error(`Remote stylesheet import is not allowed: ${rawUrl}`);
			}
			return `${bundleStylesheet(path.resolve(directory, rawUrl), nextStack)}\n`;
		},
	);

	return bundled.trim();
}
