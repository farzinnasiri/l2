.PHONY: install dev lint test build

install:
	npm install

dev:
	portless l2 --force npm run dev

lint:
	npm run lint

test:
	npm test

build:
	npm run build
