.PHONY: studio test typecheck docs

# Run the Vite studio development server on port 3998.
studio:
	cd .. && bun install
	bun run dev:studio

test:
	bun run test

typecheck:
	bun run typecheck

# Serve this repo's docs/ on port 4811, off the usual docs ports
# (4800–4804), from the sibling docs-system checkout. --theme-locked keeps
# this serve a pure consumer of the shared theme: the style rail is hidden and
# theme writes are refused.
DOCS_SYSTEM ?= ../docs-system
docs:
	bun "$(DOCS_SYSTEM)/packages/docs-cli/src/index.ts" serve --root docs --port 4811 --theme-locked
