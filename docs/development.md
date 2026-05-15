# Development Guide

## Prerequisites

| Tool | Version |
|---|---|
| Go | 1.23+ |
| Node.js | 22+ |
| MongoDB | 7 (or use Docker) |
| Docker + Compose | optional, for full-stack runs |

## Local Setup

### 1. Clone and enter the repo

```bash
git clone git@github.com:otabek05/crm-system.git
cd crm-system
```

### 2. Backend

```bash
cd crm-system-backend
cp .env .env.local      # copy the example env
# edit .env.local if needed (MONGO_URI, JWT_SECRET, etc.)

go mod download
go run ./cmd/server
# → API listening on :8080
```

### 3. Frontend

```bash
cd crm-system-frontend
npm install
npm run dev
# → Dev server at http://localhost:5173
```

### Using the Makefile

From the project root:

```bash
make dev      # MongoDB (Docker) + backend (go run) + frontend (npm run dev)
make build    # npm run build → go build → binary ./crm
make run      # make build + start ./crm
make fresh    # drop users collection (re-seeds admin on next start)
make clean    # remove ./crm binary and ./web build output
```

## Seeded Data

On first startup the backend seeds:

| Entity | Value |
|---|---|
| Admin email | `admin@crm.local` |
| Admin password | `Admin1234!` |
| Organization | `기본 조직` |
| Report templates | Weekly, Monthly (Korean templates) |

Seeding is idempotent — running the server again will not create duplicates.

To reset and re-seed: `make fresh` (drops the users collection), then restart the server.

## Environment Variables

Create `crm-system-backend/.env` (not committed):

```env
PORT=8080
MONGO_URI=mongodb://admin:pass1998@localhost:27017/?authSource=admin
MONGO_DB=crmsystem
JWT_SECRET=change-this-to-a-long-random-string
JWT_EXPIRY_MINUTES=15
REFRESH_EXPIRY_DAYS=7
STORAGE_PATH=./storage
MAX_FILE_SIZE_MB=100
ALLOWED_ORIGINS=http://localhost:5173

# Optional email
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

## Running with Docker Compose

```bash
docker compose up --build       # build and start all services
docker compose up -d            # start in background
docker compose logs -f backend  # tail backend logs
docker compose down             # stop
docker compose down -v          # stop and delete volumes (wipes DB & uploads)
```

Services after `up`:

| Service | Local URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:8080 |
| MongoDB | localhost:27017 |

## Project Structure — Backend Detail

```
crm-system-backend/
├── cmd/server/main.go          # startup: connect DB, seed, start router
├── config/config.go            # typed config from env
└── internal/
    ├── auth/
    │   ├── jwt.go              # generate/validate tokens
    │   ├── middleware.go       # Gin middleware: auth, admin
    │   └── password.go         # bcrypt helpers
    ├── email/email.go          # SMTP (skipped if SMTP_HOST empty)
    ├── fileserver/
    │   ├── storage.go          # save/read/delete files on disk
    │   └── validator.go        # allowed MIME types, size check
    ├── handlers/               # one file per entity
    │   ├── response.go         # shared OK/Created/Error helpers
    │   └── helpers.go          # pagination, ObjectID parsing
    ├── hub/hub.go              # WebSocket connection registry
    ├── middleware/cors.go
    ├── models/                 # one file per MongoDB collection
    ├── repository/             # one file per entity + seed.go + notifier.go
    │   ├── mongo.go            # client init, GetDB()
    │   ├── seed.go             # seed admin, org, templates
    │   └── notifier.go         # publish notifications
    └── router/routes.go        # all route registrations
```

## Project Structure — Frontend Detail

```
crm-system-frontend/src/
├── api/                    # one file per backend resource
│   ├── client.ts           # Axios instance with auth + refresh interceptor
│   └── baseUrl.ts          # API_BASE constant
├── components/
│   ├── Auth/               # LoginForm, RegisterForm, ProtectedRoute
│   ├── Calendar/           # CalendarView (react-big-calendar)
│   ├── Document/           # editor, viewer, slash commands, slideshow
│   ├── File/               # FileUpload, FileViewer
│   ├── Layout/             # Layout, Sidebar, TopBar
│   ├── Project/            # ProjectNavTree, MemberManager
│   ├── Task/               # TaskBoard (Kanban)
│   └── User/               # UserCard
├── hooks/
│   ├── useAuth.ts          # auth state and helpers
│   ├── useNotifications.ts # WebSocket notification subscription
│   ├── useRole.ts          # role-based conditional rendering
│   └── useUserCache.ts     # memoized user fetching
├── pages/                  # one file per route
├── routes/routes.tsx        # React Router tree
├── store/
│   ├── store.ts            # Redux store setup
│   └── slices/             # authSlice, projectSlice, documentSlice, taskSlice, uiSlice
├── types/index.ts          # all shared TypeScript types
└── utils/exportDoc.ts      # PDF / Word / Markdown export
```

## Adding a New Module

### Backend

1. Add model to `internal/models/<entity>.go`
2. Add repository to `internal/repository/<entity>_repo.go`
3. Add handlers to `internal/handlers/<entity>_handler.go`
4. Register routes in `internal/router/routes.go`

### Frontend

1. Add API module to `src/api/<entity>.ts`
2. Add types to `src/types/index.ts`
3. Add pages to `src/pages/`
4. Register routes in `src/routes/routes.tsx`
5. Add nav entry to `src/components/Layout/Sidebar.tsx`

## Building for Production

```bash
# 1. Build frontend
cd crm-system-frontend
npm run build
# Output: crm-system-frontend/dist/

# 2. Copy dist to backend web directory
cp -r dist/ ../crm-system-backend/web/

# 3. Build backend binary (serves web/ as SPA fallback)
cd ../crm-system-backend
go build -o ../crm ./cmd/server

# 4. Run
../crm
```

Or use Docker Compose — the frontend Dockerfile builds and Nginx serves the static files, while the backend Dockerfile compiles the Go binary.

## Type Checking

```bash
# Frontend
cd crm-system-frontend
npx tsc --noEmit

# Backend
cd crm-system-backend
go vet ./...
```

## Common Issues

**MongoDB connection refused**  
Ensure MongoDB is running: `docker compose up -d mongo` or `mongod`.

**CORS errors in dev**  
Check `ALLOWED_ORIGINS=http://localhost:5173` in backend `.env`.

**JWT secret warning**  
The default `JWT_SECRET` in `.env` is not production-safe. Set a random 32+ char string.

**File uploads fail**  
Check `STORAGE_PATH` exists and is writable. In Docker, the `file_storage` volume handles this automatically.
