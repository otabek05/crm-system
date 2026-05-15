# CRM System

A full-stack Korean CRM platform for managing organizations, projects, documents, tasks, issues, maintenance records, calendars, and reports.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Go 1.23, Gin, MongoDB |
| Frontend | React 19, TypeScript, Redux Toolkit, Tailwind CSS 4, Vite |
| Auth | JWT (access + refresh tokens) |
| Real-time | WebSocket (notifications, maintenance comments) |
| Deployment | Docker Compose, Nginx |

## Quick Start

### Docker Compose (recommended)

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8080 |
| MongoDB | localhost:27017 |

Default admin credentials are seeded automatically on first run — see [Development Guide](docs/development.md#seeded-data).

### Local Development

**Prerequisites:** Go 1.23+, Node 22+, MongoDB running on `localhost:27017`

```bash
# Backend
cd crm-system-backend
cp .env.example .env   # edit as needed
go run ./cmd/server

# Frontend (separate terminal)
cd crm-system-frontend
npm install
npm run dev
```

Or use the Makefile from the root:

```bash
make dev    # starts MongoDB + backend + frontend concurrently
make build  # builds frontend then compiles backend binary
make run    # build + start server
```

## Project Structure

```
crm-system/
├── crm-system-backend/      # Go backend
│   ├── cmd/server/          # Entry point
│   ├── config/              # Config loading from env
│   └── internal/
│       ├── auth/            # JWT & middleware
│       ├── email/           # SMTP notifications
│       ├── fileserver/      # File storage & validation
│       ├── handlers/        # HTTP handlers
│       ├── hub/             # WebSocket hub
│       ├── middleware/      # CORS
│       ├── models/          # MongoDB data models
│       ├── repository/      # Data access layer
│       └── router/          # Route definitions
├── crm-system-frontend/     # React frontend
│   └── src/
│       ├── api/             # Axios API modules
│       ├── components/      # Reusable UI components
│       ├── hooks/           # Custom React hooks
│       ├── pages/           # Route pages
│       ├── routes/          # React Router config
│       ├── store/           # Redux store & slices
│       ├── types/           # TypeScript types
│       └── utils/           # Helpers (export, etc.)
├── docker-compose.yml
├── Makefile
└── docs/                    # Extended documentation
```

## Features

- **Organizations** — single-tenant org with branding
- **Projects** — hierarchical workspace (projects → sub-projects)
- **Documents** — markdown editor with slash commands, versioning, presentation mode
- **Tasks** — Kanban board, subtasks, checklist, review workflow, file attachments
- **Issues** — bug/problem tracker with review approval flow
- **Maintenance** — infrastructure records with real-time comments via WebSocket
- **Calendar** — event scheduling with attendees and recurrence
- **Reports** — periodic reports with reusable templates
- **Files** — upload, preview (image/PDF/video), download
- **Notifications** — real-time push via WebSocket
- **Admin** — user management, role assignment

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8080` | Backend server port |
| `MONGO_URI` | — | MongoDB connection string |
| `MONGO_DB` | `crmsystem` | Database name |
| `JWT_SECRET` | — | **Change in production** |
| `JWT_EXPIRY_MINUTES` | `15` | Access token TTL |
| `REFRESH_EXPIRY_DAYS` | `7` | Refresh token TTL |
| `STORAGE_PATH` | `./storage` | Local file storage path |
| `MAX_FILE_SIZE_MB` | `100` | Max upload size |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | CORS allowed origins |
| `SMTP_HOST` | — | SMTP host (optional) |

## Documentation

- [Architecture](docs/architecture.md) — system design, data models, auth flow
- [API Reference](docs/api.md) — all endpoints with request/response details
- [Development Guide](docs/development.md) — local setup, seeded data, build, deploy
