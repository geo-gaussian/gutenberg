import markedKatex from 'marked-katex-extension';
import type { BundledLanguage, SpecialLanguage } from 'shiki';

export interface MarkdownHighlighter {
	getLoadedLanguages(): string[];
	codeToHtml(
		text: string,
		options: { lang: BundledLanguage | SpecialLanguage; theme: string },
	): string;
}

export function renderCodeBlock(
	text: string,
	info: string | undefined,
	highlighter: MarkdownHighlighter,
	themeName: string,
): string {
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
		const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
		return `<pre class="pseudocode">${escaped}</pre>\n`;
	}
	text = text.replace(/\t/g, '  ');
	const loadedLangs = highlighter.getLoadedLanguages();
	const resolvedLang: BundledLanguage | SpecialLanguage = loadedLangs.includes(lang)
		? (lang as BundledLanguage)
		: 'text';
	return highlighter.codeToHtml(text, {
		lang: resolvedLang,
		theme: themeName,
	});
}

export function renderHeading(text: string, level: number): string {
	const alignedText = text.replace(
		/^\s*(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u,
		'<span class="heading-emoji">$1</span>',
	);
	return `<h${level}>${alignedText}</h${level}>\n`;
}

export function createMarkdownExtensions(highlighter: MarkdownHighlighter, themeName: string) {
	return [
		markedKatex({ throwOnError: false }),
		{
			renderer: {
				code(text: string, info?: string) {
					return renderCodeBlock(text, info, highlighter, themeName);
				},
				heading(text: string, level: number) {
					return renderHeading(text, level);
				},
			},
		},
	];
}
