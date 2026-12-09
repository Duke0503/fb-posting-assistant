.PHONY: help setup dev build start check

help:
	@echo PostMate commands:
	@echo   make setup   - Install dependencies and Playwright Chromium
	@echo   make dev     - Start both frontend (5173) and backend (3001)
	@echo   make build   - Type-check and build the frontend
	@echo   make start   - Start the backend server only
	@echo   make check   - Run syntax and build checks

setup:
	npm install
	npm run setup

dev:
	npm run dev

build:
	npm run build

start:
	npm run start

check:
	node --check server/src/browser.js
	node --check server/src/index.js
	npm run build
