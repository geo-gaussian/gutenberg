#!/bin/sh

set -eu

exec bun "$GUTENBERG_MODULE_ROOT/src/cli.mts" \
	--source "$GUTENBERG_SOURCE" \
	--output "$GUTENBERG_OUTPUT" \
	--theme "$GUTENBERG_THEME" \
	--stylesheet "$GUTENBERG_STYLESHEET" \
	--no-sandbox
