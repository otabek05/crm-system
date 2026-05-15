FRONTEND_DIR := doc-monitor-frontend
BACKEND_DIR  := doc-monitor-backend
WEB_DIR      := web

.PHONY: build run dev clean fresh

## Build frontend then copy dist into backend/web, then compile backend binary
build:
	@echo "==> Building frontend..."
	cd $(FRONTEND_DIR) && npm install && npm run build
	@echo "==> Copying dist to backend/web..."
	rm -rf $(WEB_DIR)
	cp -r $(FRONTEND_DIR)/dist $(WEB_DIR)
	@echo "==> Building backend..."
	cd $(BACKEND_DIR) && go build -o ../crm ./cmd/server

## Build everything then start the server (needs MongoDB running)
run: build
	@echo "==> Starting CRM server on :8080"
	MONGO_URI="mongodb://admin:pass1998@localhost:27017/?authSource=admin" \
	MONGO_DB=docmonitor \
	JWT_SECRET=change-this-secret \
	JWT_EXPIRY_MINUTES=15 \
	REFRESH_EXPIRY_DAYS=7 \
	PORT=8080 \
	STORAGE_PATH=./storage \
	ALLOWED_ORIGINS=http://localhost:8080 \
	./crm

## Start only MongoDB via Docker, then run backend in dev mode (frontend served separately)
dev:
	docker compose up mongo -d
	cd $(FRONTEND_DIR) && npm run dev &
	cd $(BACKEND_DIR) && \
	MONGO_URI="mongodb://admin:pass1998@localhost:27017/?authSource=admin" \
	MONGO_DB=docmonitor \
	JWT_SECRET=change-this-secret \
	JWT_EXPIRY_MINUTES=15 \
	REFRESH_EXPIRY_DAYS=7 \
	PORT=8080 \
	STORAGE_PATH=./storage \
	ALLOWED_ORIGINS=http://localhost:5173 \
	go run ./cmd/server

## Drop users collection so the seed admin is re-created on next run
fresh:
	docker run --rm --network host mongo:7 mongosh \
		"mongodb://admin:pass1998@localhost:27017/docmonitor?authSource=admin" \
		--eval "db.users.drop()" --quiet
	@echo "==> Users dropped. Run 'make run' — admin will be re-seeded."

## Remove build artifacts
clean:
	rm -rf $(WEB_DIR) crm $(FRONTEND_DIR)/dist
