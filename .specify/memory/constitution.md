# 🖨️ Gutenberg Constitution

## 🧱 Core Principles

### 🛡️ I. Safety First

Gutenberg renders consumer documents without modifying their source files or repository history. Writes MUST stay inside the requested output directory; generated PDFs are not committed unless the consumer explicitly opts in. Treat Markdown, themes, stylesheets, configuration and local assets as untrusted input: validate paths and configuration, fail explicitly on invalid targets or missing assets, and never expose credentials or sensitive document content in errors or logs. Chrome sandboxing remains enabled by default; `--no-sandbox` is an explicit option for restricted CI runners only.

### 🧩 II. Testable Seams

Document discovery, configuration validation, theme and stylesheet loading, font embedding, Markdown rendering, PDF generation and browser management MUST sit behind narrow testable modules. CLI, composite action and reusable workflow entry points MUST remain thin wrappers over the same rendering implementation. Browser and filesystem interactions MUST be injectable or isolated so discovery, configuration, Markdown rendering and style behaviour can be tested deterministically without a network connection.

### ✅ III. Evidence Over Assertion (NON-NEGOTIABLE)

Every changed behaviour MUST include focused success and failure tests, including invalid configuration, missing targets, missing assets and rendering regressions. Included executable packages MUST reach 100% statement coverage unless an explicit exclusion and rationale are recorded. PDF smoke fixtures MUST exercise supported features and generated output claims MUST be based on verified behaviour; unverified platforms or document features MUST be reported rather than implied. Gutenberg MUST pass its own lint, test and spelling checks before release.

### 📐 IV. Deterministic and Reversible Design

Identical inputs, pinned tool versions, themes and fonts MUST produce reproducible document output without depending on system fonts or network access. Configuration precedence is deterministic: module defaults, then `gutenberg.yaml`, then invocation inputs. Output paths and discovered file ordering MUST be stable, and generated documents MUST be reproducible from the source files in the repository. Published release tags are immutable and upgrades are deliberate pin changes.

### ⚙️ V. Technology and Platform Constraints

Gutenberg uses pinned Bun 1.5 tooling, strict TypeScript and locked dependencies with lifecycle install scripts disabled; Chrome installation is an explicit separate step. The module embeds self-hosted OFL fonts and uses local styles and scripts so rendering does not require network access. Supported document features and platform constraints MUST be documented; GitHub-hosted Ubuntu runners require explicit `--no-sandbox` configuration.

### ♻️ VI. DRY (Don't Repeat Yourself)

Shared rendering defaults, stylesheet profiles, themes, fonts, configuration validation and rendering logic MUST each have one canonical home in Gutenberg. Consumers MUST use the module through its CLI, action or workflow with project-specific configuration rather than copying styles, themes, scripts or rendering code. Reuse the repository's existing modules and native Markdown/CSS tooling instead of duplicating them.

### 🧭 VII. KISS (Keep It Simple and Straightforward)

Prefer simple, explicit configuration and native Markdown/CSS features over unnecessary layers or custom build systems. Keep options few, kebab-cased and predictable, with sensible defaults that work without configuration. Skills and documentation MUST stay concise and actionable; complexity requires a present need and a maintenance owner.

### 🌱 VIII. YAGNI (You Aren't Gonna Need It)

Implement only the document-rendering capabilities required by current consumers and reviewed requirements. Do not add speculative export formats, plugin systems, theme frameworks or automation before a real need and test plan exist. Future ideas belong in Gutenberg issues or specifications, and Gutenberg agent skills remain deferred until a sound teaching model is defined.

## ⚖️ Governance and Amendment Rules

This constitution governs how work is done in this repository; the module README and reviewed specifications govern required behaviour. Generic SDD, ticket, pull-request, style and quality-check procedures follow the organisation conventions in `geo-gaussian/sdd-template` and `geo-gaussian/.github`; they are not duplicated here.

Merge authority rests with the maintainer. Agents and automation MUST open a pull request and stop there: passing checks make a pull request ready for review, not complete. Agents MUST NOT merge, squash, rebase or otherwise land a pull request, and MUST NOT push to the default branch unless the maintainer explicitly authorises it.

Amendments MUST be proposed by pull request against `.specify/memory/constitution.md`, reviewed and ratified by the maintainer. Version numbers follow semantic versioning: MAJOR for a removed or redefined principle, MINOR for a new principle or materially expanded obligations, and PATCH for clarifications that change no obligation. Every pull request MUST state compliance with these principles and justify any deviation; unresolved violations block merge.

**Version**: 1.0.0 | **Ratified**: 2026-12-31 | **Last Amended**: 2026-12-31
