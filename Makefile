SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help install dev dev-client lint boundaries test typecheck check build \
	build-ios-dev build-ios-sim build-ios-preview build-ios-beta submit-beta \
	build-ios-release submit-release submit-build builds credentials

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
# Three apps install side by side; see docs/releases.md.
# Builds run the pushed commit of the current branch, not your working tree.

build-ios-dev: ## Cloud-build L2 Dev for your iPhone (com.oooflabs.l2.dev)
	cd expo && rnd build --platform ios --profile development-device

build-ios-sim: ## Cloud-build L2 Dev for the iOS Simulator
	cd expo && rnd build --platform ios --profile development

build-ios-preview: ## Cloud-build an ad-hoc L2 Beta to install without TestFlight
	cd expo && rnd build --platform ios --profile preview

build-ios-beta: ## Cloud-build L2 Beta for TestFlight (com.oooflabs.l2.beta)
	cd expo && rnd build --platform ios --profile beta

submit-beta: ## Upload one L2 Beta build to TestFlight: make submit-beta BUILD=<id from make builds>
	@$(MAKE) --no-print-directory submit-build PROFILE=beta

build-ios-release: ## Cloud-build L2 for App Review and the App Store (com.oooflabs.l2)
	cd expo && rnd build --platform ios --profile production

submit-release: ## Upload one L2 build to App Store Connect: make submit-release BUILD=<id from make builds>
	@$(MAKE) --no-print-directory submit-build PROFILE=production

# A named build, never "the latest": the newest finished build can be from
# another branch or commit than the one meant for review.
submit-build:
	@test -n "$(PROFILE)" || { echo "PROFILE is required"; exit 1; }
	@test -n "$(BUILD)" || { echo "BUILD is required: pick the build id from 'make builds' (check its commit)"; exit 1; }
	@cd expo && BUILD_ID="$(BUILD)"; \
	rm -rf build && mkdir -p build && \
	rnd build:download --build-id "$$BUILD_ID" --non-interactive && \
	(cd build && unzip -o -q "$$BUILD_ID.zip") && \
	IPA=$$(find build -name '*.ipa' | head -1) && test -n "$$IPA" && \
	rnd submit --platform ios --profile $(PROFILE) --path "$$IPA" --non-interactive

builds: ## List recent cloud builds
	cd expo && rnd build:list

credentials: ## Check the iOS signing secrets on GitHub
	cd expo && rnd credentials --platform ios
