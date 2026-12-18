.PHONY: help dev api user admin setup db-migrate db-seed test clean-ports

API_PORT ?= 8000
USER_PORT ?= 3000
ADMIN_PORT ?= 3011

help:
	@echo "Velora Store commands:"
	@echo "  make dev          - Run API ($(API_PORT)), Storefront ($(USER_PORT)), & Admin ($(ADMIN_PORT))"
	@echo "  make api          - Run Laravel API (port $(API_PORT))"
	@echo "  make user         - Run Customer Storefront (port $(USER_PORT))"
	@echo "  make admin        - Run Admin Dashboard (port $(ADMIN_PORT))"
	@echo "  make setup        - Initial setup (env, deps, key, migrate & seed)"
	@echo "  make db-migrate   - Run Laravel database migrations"
	@echo "  make db-seed      - Seed local dev database"
	@echo "  make test         - Run Laravel PHPUnit test suite"
	@echo "  make clean-ports  - Free ports ($(API_PORT), $(USER_PORT), $(ADMIN_PORT))"

dev:
	API_PORT=$(API_PORT) USER_PORT=$(USER_PORT) ADMIN_PORT=$(ADMIN_PORT) npm run dev:all

api:
	API_PORT=$(API_PORT) npm run dev:api

user:
	USER_PORT=$(USER_PORT) npm run dev:user

admin:
	ADMIN_PORT=$(ADMIN_PORT) npm run dev:admin

setup:
	npm run setup

db-migrate:
	npm run db:migrate

db-seed:
	npm run db:seed

test:
	npm run test:api

clean-ports:
	@echo "Freeing ports $(API_PORT), $(USER_PORT), and $(ADMIN_PORT)..."
	@lsof -ti:$(API_PORT),$(USER_PORT),$(ADMIN_PORT) | xargs kill -9 2>/dev/null || true
	@echo "Ports are now free."


# https://cambodian-oud-agarwood.com/