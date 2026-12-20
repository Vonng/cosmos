HUGO ?= hugo
OINK_LOCAL ?= $(HOME)/pgsty/oink
PORT ?= 1313

# Keep builds isolated from Go/Hugo workspaces and vendored overrides.
export GOWORK := off
export HUGO_MODULE_WORKSPACE := off
PINNED_HUGO = env -u HUGO_MODULE_REPLACEMENTS $(HUGO)
LOCAL_HUGO = HUGO_MODULE_REPLACEMENTS="github.com/pgsty/oink -> $(abspath $(OINK_LOCAL))" $(HUGO) --ignoreVendorPaths=github.com/pgsty/oink

.PHONY: build check check-local dev serve deploy clean theme-local

build:
	$(PINNED_HUGO) --cleanDestinationDir --gc --minify --environment production --printPathWarnings --printI18nWarnings

deploy: build
	npx --yes wrangler pages deploy public --project-name=cosmos --branch=main

check:
	GOWORK=off go mod verify
	$(PINNED_HUGO) --cleanDestinationDir --gc --minify --environment production \
		--destination /tmp/cosmos-check-public \
		--printPathWarnings --printI18nWarnings
	@if [ -f "$(OINK_LOCAL)/bin/check-output-security.py" ]; then \
		python3 "$(OINK_LOCAL)/bin/check-output-security.py" \
			--public /tmp/cosmos-check-public \
			--base-url https://cosmos.vonng.com/; \
	fi

check-local: theme-local
	$(LOCAL_HUGO) --cleanDestinationDir \
		--destination /tmp/cosmos-local-public \
		--printPathWarnings --printI18nWarnings

dev:
	$(PINNED_HUGO) server --renderToMemory --bind 127.0.0.1 --port "$(PORT)" --noBuildLock

serve:
	$(PINNED_HUGO) server --environment production --minify --disableFastRender --disableLiveReload --bind 127.0.0.1 --port "$(PORT)"

clean:
	rm -rf public resources /tmp/cosmos-check-public /tmp/cosmos-local-public

theme-local:
	@test -f "$(OINK_LOCAL)/hugo.yaml" || { echo "Set OINK_LOCAL to an OINK checkout (default: ~/pgsty/oink)." >&2; exit 1; }
