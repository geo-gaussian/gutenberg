# 🖨️ Gutenberg

This repository holds tools for printing and generating printable documents or
documents readable on an e-reader such as reMarkable. It is named after
Johannes Gensfleisch zur Laden zum Gutenberg, who invented the movable-type
printing press.

## 🧩 Module Conventions

This repository is a geo-gaussian capability module. Consumer entry points,
versioning, configuration precedence, and release expectations follow the
[module conventions](https://github.com/geo-gaussian/.github/blob/main/MODULES.md).
Module principles are recorded in the
[constitution](./.specify/memory/constitution.md).

## 🛠️ Requirements

- Bun 1.5.0
- Chrome for Puppeteer, installed explicitly with `bun run browsers:install`

This repository uses Bun 1.5 as its package manager and runtime. Dependency
lifecycle scripts are disabled by `trustedDependencies: []` in `package.json`
and `install.ignoreScripts` in `bunfig.toml`, so the browser installation is a
separate, explicit step. Run `bun pm untrusted` to inspect lifecycle scripts
blocked during installation.

```sh
bun install --frozen-lockfile
bun run browsers:install
```

## 🚀 Local Usage

Render every Markdown file under the repository root to `bin/docs`:

```sh
bun run docs:print
```

The default conventions are:

- **Source:** `.` (all Markdown files under the repository root)
- **Output:** `bin/docs`
- **Theme:** `themes/e-ink-espresso-soda.json`
- **Stylesheet:** `styles/remarkable.css` (a profile that imports `styles/remarkable/*.css`; self-contained with embedded fonts and no network requests)

Available options, all kebab-case:

- `--root <path>` — repository root to operate on; defaults to the current directory. All paths, configuration and output are resolved relative to it.
- `--source <path>` — Markdown file or directory relative to the repository root; defaults to `.`.
- `--output <path>` — output directory relative to the repository root.
- `--theme <path>` — custom Shiki theme JSON file relative to the repository root.
- `--stylesheet <path>` — stylesheet profile entry point relative to the repository root.
- `--config <path>` — configuration file relative to the repository root.
- `--no-sandbox` — disable the Chrome sandbox when rendering; required on GitHub-hosted Ubuntu runners.
- `--list` — list discovered Markdown files without rendering.

For example:

```sh
bun run docs:print --source docs --output bin/docs
bun run docs:list --source docs
bun run docs:print --root ../some-repository --output bin/docs
```

## 🔤 Typography

The default stylesheet uses self-hosted, OFL-licensed fonts vendored in
`fonts/`: Literata, Plus Jakarta Sans, Cascadia Code, Noto Color Emoji and
Euler-Math. The module embeds them as data URLs at render time, so PDF output
does not depend on system fonts or network access. See
[`fonts/README.md`](./fonts/README.md) for sources and licence files.

## 🗂️ Repository Configuration

A repository needs no configuration when the defaults fit. To declare overrides,
add an optional `gutenberg.yaml` at the repository root:

```yaml
source: docs
output: bin/docs
theme: themes/custom.json
stylesheet: styles/custom.css
# no-sandbox: true
```

Configuration precedence is module defaults, then `gutenberg.yaml`, then
invocation inputs (CLI flags or workflow inputs). Paths in repository
configuration and CLI flags are resolved relative to the repository root.
Unknown configuration keys and missing explicit files fail with a clear error.

Markdown discovery ignores the directories listed under `ignored-directories`
in [`config/rendering-defaults.yaml`](./config/rendering-defaults.yaml), and
highlighting uses the `languages` list from the same file.

## 🎬 Composite Action

The step-level composite action is the preferred CI entry point. Check out the
consumer repository first, then call the action in an existing job:

```yaml
steps:
  - uses: actions/checkout@v7
  - uses: geo-gaussian/gutenberg/actions/print@v0.2.0
    with:
      source: docs
      output: bin/docs
```

Supported inputs are `source`, `output`, `theme`, `stylesheet`, and
`artefact-name`; the defaults match the reusable workflow. The action outputs
`artefact-name`, sets up Bun, installs Gutenberg's pinned dependencies and
browser from the action release, and uploads generated PDFs as an artefact
through `actions/upload-artifact` (`error` when no files are found). It does
not require a separate Gutenberg checkout. Pin an exact release tag in the
`uses:` reference.

Generated PDFs are not committed to the consumer repository. Committing PDFs is
an explicit opt-in: set `output` to a tracked directory and commit the
generated files yourself; the action and workflow never commit.
The action runs Chrome with `--no-sandbox`, matching the workflow, because
GitHub-hosted Ubuntu runners restrict unprivileged user namespaces; local CLI
runs keep the Chrome sandbox enabled unless `--no-sandbox` or `no-sandbox: true`
is configured.

## 🎛️ Reusable Workflow Compatibility

The reusable workflow remains available as a job-level compatibility entry
point:

```yaml
jobs:
  documents:
    uses: geo-gaussian/gutenberg/.github/workflows/print.yaml@v0.1.0
    with:
      source: docs
      output: bin/docs
```

It accepts the same inputs, uploads the same PDF artefact and checks out the
Gutenberg commit that defines it using `job.workflow_repository` and
`job.workflow_sha`. Consumers migrating to the step-level action should add a
repository checkout step and replace the job-level `uses:` with the action
step; both entry points share the same CLI implementation.

## 🧑‍🏫 Agent Skills

Gutenberg agent skills are deferred until a suitable teaching model is defined,
following the shared
[module conventions](https://github.com/geo-gaussian/.github/blob/main/MODULES.md#-agent-skills).
No Gutenberg skills are published with this release.

## ✅ Checks

```sh
bun run lint
bun run test
bun run test:coverage
```

`bun run lint` runs the Bun formatter check, the built-in code linter and
`bun check` for type checking. CI enforces 100% line and function coverage for
owned behavioural code through `bun run test:coverage`.

The test suite includes a smoke fixture that renders tables, KaTeX maths,
Mermaid diagrams, pseudocode and highlighted code to a PDF, plus failure cases
for invalid targets and missing assets. `bun run validate:actions` validates the
composite action manifest and exercises its command path; the full test suite
includes the same checks.

Spelling and terminology are checked in CI through the shared
[Panini](https://github.com/geo-gaussian/panini) reusable workflow.
Project-specific words and exceptions live in `cspell.config.yaml`.
