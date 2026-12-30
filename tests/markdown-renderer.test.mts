import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
	createMarkdownExtensions,
	renderCodeBlock,
	renderHeading,
	type MarkdownHighlighter,
} from '../src/markdown-renderer.mjs';

function createFakeHighlighter(loadedLanguages: string[] = ['typescript']) {
	const calls: Array<{ text: string; options: { lang: string; theme: string } }> = [];
	const highlighter: MarkdownHighlighter = {
		getLoadedLanguages: () => loadedLanguages,
		codeToHtml: (text, options) => {
			calls.push({ text, options });
			return `<pre data-lang="${options.lang}">${text}</pre>`;
		},
	};
	return { highlighter, calls };
}

describe('Markdown rendering rules', () => {
	test('renders Mermaid fences as Mermaid containers', () => {
		const { highlighter, calls } = createFakeHighlighter();
		const result = renderCodeBlock('graph TD\n  A --> B', 'mermaid', highlighter, 'theme');
		assert.equal(result, '<div class="mermaid">graph TD\n  A --> B</div>');
		assert.equal(calls.length, 0);
	});

	test('renders algorithm fences as escaped pseudocode with a caption', () => {
		const { highlighter, calls } = createFakeHighlighter();
		const result = renderCodeBlock(
			'\\caption{Example}\nx <- a < b',
			'algorithm',
			highlighter,
			'theme',
		);
		assert.match(result, /^<pre class="pseudocode">/);
		assert.match(result, /\\caption\{Example\}/);
		assert.match(result, /x &lt;- a &lt; b/);
		assert.match(result, /<\/pre>\n$/);
		assert.equal(calls.length, 0);
	});

	test('normalises tabs and highlights known languages with the selected theme', () => {
		const { highlighter, calls } = createFakeHighlighter();
		const result = renderCodeBlock('const\tvalue = 1;', 'typescript', highlighter, 'custom-theme');
		assert.equal(result, '<pre data-lang="typescript">const  value = 1;</pre>');
		assert.deepEqual(calls, [
			{
				text: 'const  value = 1;',
				options: { lang: 'typescript', theme: 'custom-theme' },
			},
		]);
	});

	test('falls back to plain text for unknown or missing languages', () => {
		const { highlighter, calls } = createFakeHighlighter();
		renderCodeBlock('unknown code', 'not-a-language', highlighter, 'custom-theme');
		renderCodeBlock('plain code', undefined, highlighter, 'custom-theme');
		assert.deepEqual(
			calls.map((call) => call.options.lang),
			['text', 'text'],
		);
	});

	test('wraps leading heading emoji in a styled span', () => {
		assert.equal(
			renderHeading('🚀 Launch', 2),
			'<h2><span class="heading-emoji">🚀</span>Launch</h2>\n',
		);
		assert.equal(renderHeading('Plain heading', 3), '<h3>Plain heading</h3>\n');
	});

	test('creates a KaTeX extension and the custom renderer extension', () => {
		const { highlighter } = createFakeHighlighter();
		const extensions = createMarkdownExtensions(highlighter, 'custom-theme');
		assert.equal(extensions.length, 2);
	});
});
