import { Command } from 'commander';
import { loadConfig, resolveDocumentOptions } from './config.mjs';
import { buildDocuments, listMarkdownFiles } from './docs.mjs';

interface CliOptions {
	source?: string;
	output?: string;
	theme?: string;
	stylesheet?: string;
	config?: string;
	list?: boolean;
	sandbox?: boolean;
}

const program = new Command();

program
	.name('gutenberg')
	.description('Render Markdown documents as printable PDFs.')
	.option('--source <path>', 'Markdown file or directory relative to the repository root.')
	.option('--output <path>', 'Directory for generated PDFs relative to the repository root.')
	.option('--theme <path>', 'Shiki theme JSON file relative to the repository root.')
	.option('--stylesheet <path>', 'Stylesheet profile entry point relative to the repository root.')
	.option('--config <path>', 'Configuration file relative to the repository root.')
	.option('--no-sandbox', 'Disable the Chrome sandbox when rendering.')
	.option('--list', 'List Markdown files without rendering them.');

async function main(): Promise<void> {
	program.parse();
	const options = program.opts<CliOptions>();
	const rootDir = process.cwd();
	const config = loadConfig(rootDir, options.config);
	const resolved = resolveDocumentOptions(rootDir, config, {
		source: options.source,
		output: options.output,
		theme: options.theme,
		stylesheet: options.stylesheet,
		noSandbox: options.sandbox === false,
	});

	if (options.list) {
		const files = await listMarkdownFiles(resolved.rootDir, resolved.sourcePath);
		for (const file of files) console.log(file);
		return;
	}

	await buildDocuments({
		...resolved,
		log: (message) => console.log(message),
	});
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
