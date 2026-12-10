SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help install dev dev-client expo-dev lint boundaries test typecheck check build \
	build-ios-dev build-ios-sim testflight update submit-build builds credentials

help: ## List available commands
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_-]+:.*## / {printf "make %-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install dependencies for the repository root and the Expo app
	pnpm install --frozen-lockfile
	cd expo && pnpm install --frozen-lockfile

# --- Develop --------------------------------------------------------------

dev: ## Run the app at https://l2.localhost (web), with Metro on the LAN for Expo Go
	cd expo && node scripts/dev-portless.mjs

dev-client: ## The same, for L2 Dev (the development build) on your iPhone
	cd expo && EXPO_DEV_CLIENT=1 node scripts/dev-portless.mjs

expo-dev: dev-client ## Same as dev-client, under the name Inverna uses

# --- Quality --------------------------------------------------------------

lint: ## Lint the backend, shared folder and Expo app
	pnpm run lint

test: ## Run all unit tests (root, Convex and Expo)
	pnpm test

typecheck: ## Type check the backend, the shared folder, the Expo app and its generated appearance
	pnpm run typecheck
	cd expo && pnpm check

boundaries: ## Check the convex/shared/expo import boundaries
	pnpm run lint:boundaries

check: typecheck boundaries test ## Type check, boundaries and tests, as CI does

build: ## Export the Expo web app into expo/dist/web
	cd expo && pnpm build:web

# --- iOS builds (React Native Deploy on GitHub Actions) ---------------------
# Two apps install side by side; see docs/releases.md.
# Builds run the pushed commit of the current branch, not your working tree.

EAS := EXPO_NO_DOTENV=1 pnpm dlx eas-cli@25.2.0
PRODUCTION_ENV = $(shell node -e 'const e=require("./expo/eas.json").build.production.env;console.log(Object.entries(e).map(([k,v])=>k+"="+v).join(" "))')

build-ios-dev: ## Cloud-build L2 Dev for your iPhone (com.oooflabs.l2.dev)
	cd expo && rnd build --platform ios --profile development-device

build-ios-sim: ## Cloud-build L2 Dev for the iOS Simulator
	cd expo && rnd build --platform ios --profile development

testflight: ## Cloud-build the pushed commit of L2 and upload it to TestFlight
	@COMMIT=$$(git rev-parse @{u}) && cd expo && \
	rnd build --platform ios --profile production --non-interactive && \
	BUILD_ID=$$(rnd build:list --json --platform ios --build-profile production --git-commit-hash "$$COMMIT" --status finished --limit 1 \
		| node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const b=JSON.parse(s)[0];if(!b)process.exit(1);console.log(b.id)})') && \
	cd .. && $(MAKE) --no-print-directory submit-build BUILD="$$BUILD_ID"

update: ## Send JavaScript changes to the TestFlight app over the air: make update MESSAGE="what changed"
	@test -n "$(MESSAGE)" || { echo 'Use make update MESSAGE="what changed"'; exit 1; }
	cd expo && env $(PRODUCTION_ENV) $(EAS) update --channel production --environment production --platform ios --message "$(MESSAGE)" --non-interactive

# A named build, never "the latest": the newest finished build can be from
# another branch or commit than the one meant for review.
submit-build: ## Upload one finished L2 build to TestFlight: make submit-build BUILD=<id from make builds>
	@test -n "$(BUILD)" || { echo "BUILD is required: pick the build id from 'make builds' (check its commit)"; exit 1; }
	@cd expo && BUILD_ID="$(BUILD)"; \
	rm -rf build && mkdir -p build && \
	rnd build:download --build-id "$$BUILD_ID" --non-interactive && \
	(cd build && unzip -o -q "$$BUILD_ID.zip") && \
	IPA=$$(find build -name '*.ipa' | head -1) && test -n "$$IPA" && \
	rnd submit --platform ios --profile production --path "$$IPA" --non-interactive

builds: ## List recent cloud builds
	cd expo && rnd build:list

credentials: ## Check the iOS signing secrets on GitHub
	cd expo && rnd credentials --platform ios
