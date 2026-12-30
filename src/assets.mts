import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MODULE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const DEFAULT_THEME_PATH = path.join(MODULE_ROOT, 'themes/e-ink-espresso-soda.json');
export const DEFAULT_STYLESHEET_PATH = path.join(MODULE_ROOT, 'styles/remarkable.css');

export const KATEX_CSS = path.join(MODULE_ROOT, 'node_modules/katex/dist/katex.min.css');
export const KATEX_JS = path.join(MODULE_ROOT, 'node_modules/katex/dist/katex.min.js');
export const PSEUDOCODE_CSS = path.join(
	MODULE_ROOT,
	'node_modules/pseudocode/build/pseudocode.min.css',
);
export const PSEUDOCODE_JS = path.join(
	MODULE_ROOT,
	'node_modules/pseudocode/build/pseudocode.min.js',
);
export const MERMAID_JS = path.join(MODULE_ROOT, 'node_modules/mermaid/dist/mermaid.min.js');
export const RENDER_DOCUMENT_JS = path.join(MODULE_ROOT, 'scripts/render-document.js');
