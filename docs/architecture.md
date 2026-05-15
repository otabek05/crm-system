# Architecture

## Overview

```
┌─────────────────┐     HTTP / WS      ┌──────────────────┐
│   React (Vite)  │ ◄────────────────► │   Go / Gin       │
│   Port 5173     │                    │   Port 8080      │
└─────────────────┘                    └────────┬─────────┘
                                                │ MongoDB Driver
                                       ┌────────▼─────────┐
                                       │   MongoDB 7       │
                                       │   Port 27017      │
                                       └──────────────────┘
```

In production (Docker Compose), the frontend is served by Nginx which proxies API calls to the backend. The backend also serves the built frontend from the `./web` directory for single-binary deployments.

## Backend

**Language / Framework:** Go 1.23, Gin  
**Module:** `crm-system-backend`  
**Entry point:** `cmd/server/main.go`

### Startup Sequence

1. Load config from environment variables
2. Connect to MongoDB
3. Seed admin user, default organization, and report templates (idempotent)
4. Initialize WebSocket hub
5. Register routes and start HTTP server

### Package Layout

| Package | Responsibility |
|---|---|
| `config` | Load and validate env vars into a typed struct |
| `internal/auth` | JWT generation/validation, auth & admin middleware, bcrypt |
| `internal/models` | BSON-tagged structs for all MongoDB collections |
| `internal/repository` | Data access — one file per entity, plus `seed.go` and `notifier.go` |
| `internal/handlers` | Gin handlers — one file per entity |
| `internal/router` | Route registration, middleware stack |
| `internal/fileserver` | Local filesystem storage, file type validation |
| `internal/hub` | WebSocket connection registry for real-time events |
| `internal/email` | Optional SMTP email notifications |
| `internal/middleware` | CORS |

### Data Models

#### User
Fields: `id`, `email`, `password` (hashed), `name`, `avatarUrl`, `bio`, `occupation`, `department`, `phone`, `role`, `status`, `preferences`, timestamps  
Roles: `user` | `admin` | `employee`  
Status: `active` | `inactive` | `suspended`

#### Organization
Fields: `id`, `name`, `description`, `color`, `logoUrl`, timestamps  
Single-tenant — one org per deployment, seeded on first run.

#### Project
Fields: `id`, `name`, `description`, `ownerId`, `parentId`, `storageSlug`, `members[]`, `status`, `isPublic`, `tags`, `color`, `icon`, `overview`, timestamps  
Hierarchical: `parentId` links sub-projects to parents.  
Member roles: `owner` | `editor` | `viewer`

#### Task
Fields: `id`, `number`, `title`, `description`, `projectId`, `createdBy`, `assignedTo[]`, `status`, `priority`, `dueDate`, `startDate`, `parentTaskId`, `subtasks[]`, `estimatedHours`, `actualHours`, `tags`, `attachedDocuments[]`, `attachedFiles[]`, `checklist[]`, `reviewRequests[]`, `comments[]`, `activities[]`, timestamps  
Status: `todo` | `in-progress` | `review` | `done` | `cancelled`  
Priority: `low` | `medium` | `high` | `critical`

#### Document
Fields: `id`, `title`, `slug`, `content`, `projectId`, `authorId`, `parentDocId`, `status`, `visibility`, `tags`, `attachedFiles[]`, `version`, `viewCount`, `collaborators[]`, timestamps  
Versioning tracked in separate `DocumentHistory` collection.

#### Issue
Fields: `id`, `title`, `description`, `projectId`, `createdBy`, `assignedTo`, `reviewedBy`, `reviewStatus`, `reviewNote`, `status`, `priority`, `tags`, `comments[]`, timestamps  
Review: `pending` | `approved` | `changes-requested`  
Status: `open` | `in-progress` | `resolved` | `closed`

#### Maintenance
Fields: `id`, `title`, `content`, `projectId`, `createdBy`, `assignedTo`, `reviewers[]`, `status`, `tags`, `attachedFiles[]`, `comments[]`, timestamps  
Real-time comments delivered via WebSocket.

#### Event (Calendar)
Fields: `id`, `title`, `description`, `startTime`, `endTime`, `timezone`, `location`, `createdBy`, `attendees[]`, `projectId`, `relatedTaskId`, `relatedDocId`, `isRecurring`, `recurrenceRule`, `reminderMinutes[]`, `color`, `isPublic`, timestamps

#### Report
Fields: `id`, `title`, `content`, `projectId`, `authorId`, `period`, `weekStart`, `weekEnd`, `tags`, timestamps  
Periods: `weekly` | `monthly` | `custom`

#### File
Fields: `id`, `filename`, `originalName`, `mimeType`, `size`, `fileType`, `storagePath`, `uploadedBy`, `documentId`, `projectId`, `module`, `category`, `metadata`, `thumbnailPath`, `accessCount`, `isPublic`, `expiresAt`, timestamps  
Served inline via `GET /media/:fileId` (no auth required for public files).

#### Notification
Fields: `id`, `userId`, `type`, `relatedEntityId`, `relatedEntityType`, `title`, `message`, `isRead`, `actionUrl`, timestamps  
Pushed to connected clients via WebSocket on creation.

## Authentication Flow

```
Client                          Server
  │                               │
  ├─ POST /auth/login ───────────►│
  │                               ├─ verify password (bcrypt)
  │◄─ { accessToken, refreshToken }│
  │                               │
  ├─ GET /api/v1/... ─────────────►│
  │  Authorization: Bearer <access>│
  │                               ├─ validate JWT (HS256)
  │◄─ 200 OK ─────────────────────│
  │                               │
  ├─ GET /api/v1/... ─────────────►│ (access token expired)
  │◄─ 401 Unauthorized ───────────│
  │                               │
  ├─ POST /auth/refresh ──────────►│
  │  { refreshToken }             ├─ validate refresh token
  │◄─ { accessToken, refreshToken }│
  │                               │
  ├─ GET /api/v1/... (retry) ─────►│
  │◄─ 200 OK ─────────────────────│
```

**Token details:**
- Algorithm: HS256
- Claims: `userId`, `email`, `role`, `exp`, `iat`
- Access token: 15 min (configurable via `JWT_EXPIRY_MINUTES`)
- Refresh token: 7 days (configurable via `REFRESH_EXPIRY_DAYS`)
- Token is accepted via `Authorization: Bearer` header, `token` query param, or `access_token` cookie

**Role enforcement:**
- Most routes require a valid token (auth middleware)
- `/api/v1/admin/*` requires `role == "admin"` (admin middleware)
- `/media/:fileId` and `/api/v1/auth/*` are public

## Frontend

**Framework:** React 19 + TypeScript  
**Build tool:** Vite  
**State:** Redux Toolkit (authSlice, projectSlice, documentSlice, taskSlice, uiSlice)  
**Routing:** React Router v7  
**HTTP:** Axios with automatic token injection and refresh-on-401

### API Client

`src/api/client.ts` creates an Axios instance that:
1. Reads `accessToken` from localStorage and sets `Authorization` header
2. On 401, calls `POST /auth/refresh`, stores new tokens, retries the original request
3. Shows toast notifications for network errors

### Real-time

Two WebSocket connections can be open simultaneously:
- `WS /api/v1/ws/notifications` — global notifications for the logged-in user
- `WS /api/v1/ws/maintenance/:maintenanceId` — live comments on a maintenance record

Both are managed by `useNotifications` hook and `maintenance.ts` API module respectively.

## File Storage

Files are stored on the local filesystem under `STORAGE_PATH` (default `./storage`).  
The path structure is: `storage/<module>/<projectId>/<filename>`.

In Docker Compose, `file_storage` is a named volume mounted at `/app/storage` in the backend container.

Supported types (validated server-side): images, PDFs, Office documents, videos, code files.  
Max size is controlled by `MAX_FILE_SIZE_MB`.
