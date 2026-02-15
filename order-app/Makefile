.PHONY: setup dev test test-watch db-up db-down

setup:
	cd backend && npm install
	cd frontend && npm install
	docker-compose up -d test-db
	sleep 3
	cd backend && npm run test:run -- --run src/test/setup.ts

dev:
	docker-compose up -d db
	cd backend && npm run dev

test:
	docker-compose up -d test-db
	sleep 2
	cd backend && npm run test:run

test-watch:
	docker-compose up -d test-db
	cd backend && npm run test

db-up:
	docker-compose up -d

db-down:
	docker-compose down
