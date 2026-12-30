import { existsSync, readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { mdToPdf } from 'md-to-pdf';
import markedKatex from 'marked-katex-extension';
import {
	createHighlighter,
	type BundledLanguage,
	type SpecialLanguage,
	type ThemeRegistrationAny,
} from 'shiki';
import { MODULE_ROOT } from './config.mjs';
import { buildFontCss } from './fonts.mjs';

const KATEX_CSS = path.join(MODULE_ROOT, 'node_modules/katex/dist/katex.min.css');
const KATEX_JS = path.join(MODULE_ROOT, 'node_modules/katex/dist/katex.min.js');
const PSEUDOCODE_CSS = path.join(MODULE_ROOT, 'node_modules/pseudocode/build/pseudocode.min.css');
const PSEUDOCODE_JS = path.join(MODULE_ROOT, 'node_modules/pseudocode/build/pseudocode.min.js');
const MERMAID_JS = path.join(MODULE_ROOT, 'node_modules/mermaid/dist/mermaid.min.js');

const IGNORE_DIRS = new Set([
	'.git',
	'.vscode',
	'.github',
	'.scripts',
	'.opencode',
	'.specify',
	'.gutenberg-module',
	'bin',
	'node_modules',
]);

const LANGUAGES: (BundledLanguage | SpecialLanguage)[] = [
	'ansi',
	'asciidoc',
	'asm',
	'awk',
	'batch',
	'bibtex',
	'c',
	'console',
	'cpp',
	'csharp',
	'css',
	'csv',
	'diff',
	'dockerfile',
	'dotenv',
	'erb',
	'go',
	'graphql',
	'hcl',
	'html',
	'http',
	'ini',
	'json',
	'json5',
	'jsonc',
	'jsonl',
	'jsx',
	'latex',
	'less',
	'liquid',
	'log',
	'makefile',
	'markdown',
	'mermaid',
	'pascal',
	'perl',
	'php',
	'plain',
	'plsql',
	'powershell',
	'protobuf',
	'python',
	'r',
	'razor',
	'rbs',
	'regex',
	'riscv',
	'ruby',
	'rust',
	'sass',
	'scss',
	'sh',
	'sql',
	'ssh-config',
	'swift',
	'systemd',
	'terraform',
	'tex',
	'text',
	'toml',
	'tsv',
	'tsx',
	'typescript',
	'vb',
	'wiki',
	'xml',
	'xsl',
	'yaml',
	'zig',
];

export interface BuildDocumentsOptions {
	rootDir: string;
	sourcePath: string;
	outputDir: string;
	themePath: string;
	stylesheetPath: string;
	noSandbox?: boolean;
	log?: (message: string) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

interface LoadedTheme {
	name: string;
	theme: ThemeRegistrationAny;
}

function loadTheme(themePath: string): LoadedTheme {
	if (!existsSync(themePath)) {
		throw new Error(`Theme file not found: ${themePath}`);
	}
	const rawTheme = readFileSync(themePath, 'utf8')
		.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
		.replace(/,\s*([}\]])/g, '$1');
	let parsed: unknown;
	try {
		parsed = JSON.parse(rawTheme);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Invalid theme JSON in ${themePath}: ${message}`);
	}
	if (!isRecord(parsed) || typeof parsed.name !== 'string') {
		throw new Error(`Invalid theme in ${themePath}: expected an object with a string name.`);
	}
	return { name: parsed.name, theme: parsed as ThemeRegistrationAny };
}

export async function findMarkdownFiles(targetPath: string): Promise<string[]> {
	const stat = await fs.stat(targetPath);
	if (stat.isFile()) {
		if (!targetPath.toLowerCase().endsWith('.md')) {
			throw new Error(`Target file is not a Markdown (.md) file: ${targetPath}`);
		}
		return [targetPath];
	}
	const entries = await fs.readdir(targetPath, { withFileTypes: true });
	const files: string[] = [];
	for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
		if (IGNORE_DIRS.has(entry.name)) continue;
		const fullPath = path.join(targetPath, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await findMarkdownFiles(fullPath)));
		} else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
			files.push(fullPath);
		}
	}
	return files;
}

function relativeDocumentPath(rootDir: string, filePath: string): string {
	const relative = path.relative(rootDir, filePath);
	if (relative.startsWith('..') || path.isAbsolute(relative)) {
		throw new Error(`Source file is outside the repository root: ${filePath}`);
	}
	return relative;
}

export async function listMarkdownFiles(rootDir: string, sourcePath: string): Promise<string[]> {
	const files = await findMarkdownFiles(sourcePath);
	return files.map((file) => relativeDocumentPath(path.resolve(rootDir), file)).sort();
}

export async function buildDocuments(options: BuildDocumentsOptions): Promise<string[]> {
	const files = await findMarkdownFiles(options.sourcePath);
	if (!existsSync(options.stylesheetPath)) {
		throw new Error(`Stylesheet file not found: ${options.stylesheetPath}`);
	}
	const loadedTheme = loadTheme(options.themePath);
	const highlighter = await createHighlighter({ themes: [loadedTheme.theme], langs: LANGUAGES });
	const stylesheets = [KATEX_CSS, PSEUDOCODE_CSS, options.stylesheetPath];
	const fontCss = buildFontCss();
	const generated: string[] = [];

	try {
		for (const file of files) {
			const relativePath = relativeDocumentPath(path.resolve(options.rootDir), file);
			const targetPdf = path.join(options.outputDir, relativePath).replace(/\.md$/i, '.pdf');
			await fs.mkdir(path.dirname(targetPdf), { recursive: true });

			const pdf = await mdToPdf(
				{ path: file },
				{
					dest: targetPdf,
					stylesheet: stylesheets,
					css: fontCss,
					body_class: ['markdown-body'],
					marked_extensions: [
						markedKatex({ throwOnError: false }),
						{
							renderer: {
								code(text: string, info?: string) {
									const lang = (info || '').trim().split(/\s+/)[0];
									if (lang === 'mermaid') {
										return `<div class="mermaid">${text}</div>`;
									}
									if (lang === 'algorithm') {
										const captionMatch = text.match(/\\caption\{([^}]*)\}/);
										const caption = captionMatch ? captionMatch[1] : 'noname';
										text = text.replace(/\\caption\{([^}]*)\}/, '');
										text = `
                    \\begin{algorithm}
                    \\caption{${caption}}
                    \\begin{algorithmic}
                    ${text}
                    \\end{algorithmic}
                    \\end{algorithm}
                  `;
										const escaped = text
											.replace(/&/g, '&amp;')
											.replace(/</g, '&lt;')
											.replace(/>/g, '&gt;');
										return `<pre class="pseudocode">${escaped}</pre>\n`;
									}
									text = text.replace(/\t/g, '  ');
									const loadedLangs = highlighter.getLoadedLanguages();
									const resolvedLang: BundledLanguage | SpecialLanguage = loadedLangs.includes(lang)
										? (lang as BundledLanguage)
										: 'text';
									return highlighter.codeToHtml(text, {
										lang: resolvedLang,
										theme: loadedTheme.name,
									});
								},
								heading(text: string, level: number) {
									const alignedText = text.replace(
										/^\s*(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u,
										'<span class="heading-emoji">$1</span>',
									);
									return `<h${level}>${alignedText}</h${level}>\n`;
								},
							},
						},
					],
					script: [
						{ path: KATEX_JS },
						{ path: PSEUDOCODE_JS },
						{ path: MERMAID_JS },
						{
							content: `
              function renderAll() {
                if (window.mermaid) {
                  mermaid.initialize({ startOnLoad: false, theme: 'neutral', forceLegacyMathML: true });
                  (async () => {
                    await mermaid.run({ querySelector: '.mermaid' });
                  })();
                }

                const blocks = document.querySelectorAll('.pseudocode');
                if (window.pseudocode && blocks.length > 0) {
                  try {
                    blocks.forEach((block, index) => {
                      pseudocode.renderElement(block, {
                        lineNumber: true,
                        lineNumberPunc: ':',
                        noEnd: false,
                        captionCount: index,
                      });
                    });
                  } catch (err) {
                    blocks.forEach((el) => {
                      el.style.color = 'red';
                      el.textContent = 'Pseudocode error: ' + err.message + '\\n\\n' + el.textContent;
                    });
                  }
                }
              }

              if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', renderAll);
              } else {
                renderAll();
              }
            `,
						},
					],
					pdf_options: {
						preferCSSPageSize: true,
						printBackground: true,
					},
					...(options.noSandbox ? { launch_options: { args: ['--no-sandbox'] } } : {}),
				},
			);

			if (pdf) {
				generated.push(targetPdf);
				options.log?.(`Exported: ${path.relative(options.rootDir, targetPdf)}`);
			}
		}
	} finally {
		await highlighter.dispose();
	}

	return generated;
}
