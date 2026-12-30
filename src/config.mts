import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const MODULE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_THEME_PATH = path.join(MODULE_ROOT, 'themes/e-ink-espresso-soda.json');
export const DEFAULT_STYLESHEET_PATH = path.join(MODULE_ROOT, 'styles/remarkable.css');
export const DEFAULT_SOURCE = '.';
export const DEFAULT_OUTPUT = 'bin/docs';
export const DEFAULT_CONFIG_FILE = 'gutenberg.yaml';

export interface GutenbergConfig {
	source?: string;
	output?: string;
	theme?: string;
	stylesheet?: string;
	noSandbox?: boolean;
}

export interface DocumentOverrides {
	source?: string;
	output?: string;
	theme?: string;
	stylesheet?: string;
	noSandbox?: boolean;
}

export interface ResolvedDocumentOptions {
	rootDir: string;
	sourcePath: string;
	outputDir: string;
	themePath: string;
	stylesheetPath: string;
	noSandbox: boolean;
}

const CONFIG_KEYS = ['source', 'output', 'theme', 'stylesheet', 'no-sandbox'] as const;
const STRING_CONFIG_KEYS = ['source', 'output', 'theme', 'stylesheet'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function expectOptionalString(
	record: Record<string, unknown>,
	key: string,
	source: string,
): string {
	const value = record[key];
	if (typeof value !== 'string' || value.trim() === '') {
		throw new Error(`Invalid configuration in ${source}: "${key}" must be a non-empty string.`);
	}
	return value;
}

export function validateConfig(raw: unknown, source = DEFAULT_CONFIG_FILE): GutenbergConfig {
	if (raw === null || raw === undefined) return {};
	if (!isRecord(raw)) {
		throw new Error(`Invalid configuration in ${source}: expected a mapping.`);
	}
	const unknownKeys = Object.keys(raw).filter(
		(key) => !CONFIG_KEYS.includes(key as (typeof CONFIG_KEYS)[number]),
	);
	if (unknownKeys.length > 0) {
		throw new Error(
			`Invalid configuration in ${source}: unknown key(s): ${unknownKeys.join(', ')}.`,
		);
	}
	const config: GutenbergConfig = {};
	for (const key of STRING_CONFIG_KEYS) {
		if (key in raw) config[key] = expectOptionalString(raw, key, source);
	}
	if ('no-sandbox' in raw) {
		const noSandbox = raw['no-sandbox'];
		if (typeof noSandbox !== 'boolean') {
			throw new Error(`Invalid configuration in ${source}: "no-sandbox" must be a boolean.`);
		}
		config.noSandbox = noSandbox;
	}
	return config;
}

export function loadConfig(rootDir: string, explicitConfigPath?: string): GutenbergConfig {
	const configPath = explicitConfigPath
		? path.resolve(rootDir, explicitConfigPath)
		: path.resolve(rootDir, DEFAULT_CONFIG_FILE);
	if (!existsSync(configPath)) {
		if (explicitConfigPath) {
			throw new Error(`Configuration file not found: ${configPath}`);
		}
		return {};
	}
	let parsed: unknown;
	try {
		parsed = parse(readFileSync(configPath, 'utf8'), { uniqueKeys: true });
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Invalid configuration YAML in ${configPath}: ${message}`);
	}
	return validateConfig(parsed, configPath);
}

function valueOrUndefined(value: string | undefined): string | undefined {
	if (value === undefined) return undefined;
	return value.trim() === '' ? undefined : value;
}

function resolveFromRoot(rootDir: string, value: string): string {
	return path.resolve(rootDir, value);
}

export function resolveDocumentOptions(
	rootDir: string,
	config: GutenbergConfig,
	overrides: DocumentOverrides,
): ResolvedDocumentOptions {
	const resolvedRoot = path.resolve(rootDir);
	const source = valueOrUndefined(overrides.source) ?? config.source ?? DEFAULT_SOURCE;
	const output = valueOrUndefined(overrides.output) ?? config.output ?? DEFAULT_OUTPUT;
	const theme = valueOrUndefined(overrides.theme) ?? config.theme;
	const stylesheet = valueOrUndefined(overrides.stylesheet) ?? config.stylesheet;

	return {
		rootDir: resolvedRoot,
		sourcePath: resolveFromRoot(resolvedRoot, source),
		outputDir: resolveFromRoot(resolvedRoot, output),
		themePath: theme ? resolveFromRoot(resolvedRoot, theme) : DEFAULT_THEME_PATH,
		stylesheetPath: stylesheet
			? resolveFromRoot(resolvedRoot, stylesheet)
			: DEFAULT_STYLESHEET_PATH,
		noSandbox: overrides.noSandbox ?? config.noSandbox ?? false,
	};
}
