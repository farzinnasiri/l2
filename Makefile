.PHONY: install dev lint test build

install:
	pnpm install --frozen-lockfile
dev:
	portless l2 --force pnpm run dev

lint:
	pnpm run lint

test:
	pnpm test

build:
	pnpm run build
