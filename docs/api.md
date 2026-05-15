# API Reference

Base URL: `http://localhost:8080`

All protected endpoints require `Authorization: Bearer <accessToken>`.  
Responses follow the shape `{ "data": ..., "message": "..." }` for success and `{ "error": "..." }` for errors.

---

## Auth

### POST /api/v1/auth/register
Register a new user.

**Body**
```json
{ "email": "user@example.com", "password": "secret", "name": "홍길동" }
```

**Response** `201`
```json
{ "data": { "accessToken": "...", "refreshToken": "...", "user": { ... } } }
```

### POST /api/v1/auth/login
**Body**
```json
{ "email": "user@example.com", "password": "secret" }
```

**Response** `200`
```json
{ "data": { "accessToken": "...", "refreshToken": "...", "user": { ... } } }
```

### POST /api/v1/auth/refresh
**Body**
```json
{ "refreshToken": "..." }
```

**Response** `200` — new token pair

### POST /api/v1/auth/bootstrap-admin
One-time endpoint to promote the seeded admin user. Disabled once an admin exists.

---

## Users

### GET /api/v1/users/me
Current user profile.

### PUT /api/v1/users/me
Update profile fields (`name`, `bio`, `avatarUrl`, `occupation`, `department`, `phone`).

### PUT /api/v1/users/me/preferences
Update preferences (`theme`, `language`, `timezone`, notification toggles).

### DELETE /api/v1/users/me
Delete own account.

### GET /api/v1/users/search?q=&limit=
Search users by name or email.

### GET /api/v1/users/batch?ids=id1,id2
Fetch multiple users by ID.

### GET /api/v1/users/:id
Get a user by ID.

---

## Projects

### GET /api/v1/projects?rootOnly=true
List projects. Pass `rootOnly=true` to get only top-level projects.

### POST /api/v1/projects
**Body**
```json
{
  "name": "프로젝트 이름",
  "description": "...",
  "parentId": "<optional>",
  "color": "#3B82F6",
  "icon": "📁",
  "isPublic": false,
  "tags": ["tag1"]
}
```

### GET /api/v1/projects/:projectId
### PUT /api/v1/projects/:projectId
### DELETE /api/v1/projects/:projectId

### GET /api/v1/projects/:projectId/children
List sub-projects.

### POST /api/v1/projects/:projectId/members
**Body** `{ "userId": "...", "role": "editor" }`

### PUT /api/v1/projects/:projectId/members/:userId
**Body** `{ "role": "viewer" }`

### DELETE /api/v1/projects/:projectId/members/:userId

---

## Tasks

### GET /api/v1/tasks?projectId=&status=&assignedTo=&limit=&offset=
### POST /api/v1/tasks
**Body**
```json
{
  "title": "작업 제목",
  "description": "...",
  "projectId": "...",
  "assignedTo": ["userId"],
  "status": "todo",
  "priority": "medium",
  "dueDate": "2026-06-01T00:00:00Z",
  "tags": [],
  "checklist": [{ "text": "항목", "done": false }]
}
```

### GET /api/v1/tasks/:taskId
### PUT /api/v1/tasks/:taskId
### DELETE /api/v1/tasks/:taskId

### POST /api/v1/tasks/:taskId/comments
**Body** `{ "content": "댓글 내용" }`

### DELETE /api/v1/tasks/:taskId/comments/:commentId

### PUT /api/v1/tasks/:taskId/checklist
**Body** `{ "checklist": [{ "id": "...", "text": "...", "done": true }] }`

### POST /api/v1/tasks/:taskId/request-review
Request a review from another user.  
**Body** `{ "reviewerId": "..." }`

### POST /api/v1/tasks/:taskId/review
Submit a review decision.  
**Body** `{ "requestId": "...", "status": "approved", "note": "..." }`  
Status: `approved` | `changes-requested`

### POST /api/v1/tasks/:taskId/files
Attach a file (multipart/form-data, field: `file`).

### DELETE /api/v1/tasks/:taskId/files/:fileId

---

## Documents

### GET /api/v1/documents?projectId=&status=&parentDocId=
### POST /api/v1/documents
**Body**
```json
{
  "title": "문서 제목",
  "content": "# Markdown content",
  "projectId": "...",
  "parentDocId": "<optional>",
  "status": "draft",
  "visibility": "team",
  "tags": []
}
```

### GET /api/v1/documents/search?q=&projectId=
Full-text search across document titles and content.

### GET /api/v1/documents/:docId
### PUT /api/v1/documents/:docId
### DELETE /api/v1/documents/:docId

### GET /api/v1/documents/:docId/versions
Document version history.

### GET /api/v1/documents/:docId/files
Files attached to this document.

---

## Issues

### GET /api/v1/issues?projectId=&status=&priority=
### POST /api/v1/issues
**Body**
```json
{
  "title": "이슈 제목",
  "description": "...",
  "projectId": "...",
  "assignedTo": "userId",
  "status": "open",
  "priority": "high",
  "tags": []
}
```

### GET /api/v1/issues/:issueId
### PUT /api/v1/issues/:issueId
### DELETE /api/v1/issues/:issueId

### POST /api/v1/issues/:issueId/comments
**Body** `{ "content": "댓글" }`

### DELETE /api/v1/issues/:issueId/comments/:commentId

---

## Maintenance

### GET /api/v1/maintenance?projectId=&status=
### POST /api/v1/maintenance
**Body**
```json
{
  "title": "유지보수 제목",
  "content": "내용",
  "projectId": "...",
  "assignedTo": "userId",
  "status": "open",
  "tags": []
}
```

### GET /api/v1/maintenance/:maintenanceId
### PUT /api/v1/maintenance/:maintenanceId
### DELETE /api/v1/maintenance/:maintenanceId

### POST /api/v1/maintenance/:maintenanceId/comments
**Body** `{ "content": "댓글" }` — also broadcast via WebSocket

### PUT /api/v1/maintenance/:maintenanceId/reviewers
**Body** `{ "reviewerIds": ["userId1", "userId2"] }`

### POST /api/v1/maintenance/:maintenanceId/files
Attach file (multipart/form-data).

### GET /api/v1/maintenance/:maintenanceId/files

---

## Calendar Events

### GET /api/v1/events?projectId=&start=&end=
### POST /api/v1/events
**Body**
```json
{
  "title": "이벤트",
  "startTime": "2026-06-01T09:00:00Z",
  "endTime": "2026-06-01T10:00:00Z",
  "timezone": "Asia/Seoul",
  "location": "회의실 A",
  "attendees": [{ "userId": "...", "status": "pending" }],
  "projectId": "<optional>",
  "color": "#3B82F6",
  "isPublic": true
}
```

### GET /api/v1/events/:eventId
### PUT /api/v1/events/:eventId
### DELETE /api/v1/events/:eventId

### POST /api/v1/events/:eventId/attend
**Body** `{ "status": "accepted" }`  
Status: `accepted` | `declined` | `tentative`

---

## Reports

### GET /api/v1/reports?projectId=&period=
### POST /api/v1/reports
**Body**
```json
{
  "title": "주간 보고서",
  "content": "# 보고서 내용",
  "projectId": "...",
  "period": "weekly",
  "weekStart": "2026-05-12T00:00:00Z",
  "weekEnd": "2026-05-18T23:59:59Z",
  "tags": []
}
```

### GET /api/v1/reports/:reportId
### PUT /api/v1/reports/:reportId
### DELETE /api/v1/reports/:reportId

---

## Report Templates

### GET /api/v1/report-templates
### POST /api/v1/report-templates
**Body** `{ "name": "템플릿 이름", "icon": "📄", "desc": "설명", "content": "# ..." }`

### PUT /api/v1/report-templates/:id
### DELETE /api/v1/report-templates/:id

---

## Files

### POST /api/v1/files/upload
Multipart form: field `file`, optional fields `documentId`, `projectId`, `module`, `category`.

**Response**
```json
{ "data": { "id": "...", "filename": "...", "mimeType": "...", "size": 12345 } }
```

### GET /api/v1/files/:fileId
File metadata.

### GET /api/v1/files/:fileId/download
Download the file (streams binary).

### DELETE /api/v1/files/:fileId

### GET /media/:fileId
Serve file inline without authentication (for public files, images embedded in documents).

---

## Notifications

### GET /api/v1/notifications?limit=&offset=&unreadOnly=true
### PUT /api/v1/notifications/:id/read
### POST /api/v1/notifications/read-all

---

## Organization

### GET /api/v1/org
### PUT /api/v1/org
**Body** `{ "name": "조직 이름", "description": "...", "color": "#...", "logoUrl": "..." }`

---

## Admin (role: admin only)

### GET /api/v1/admin/users?page=&limit=&role=&status=
### POST /api/v1/admin/users
**Body** `{ "email": "...", "password": "...", "name": "...", "role": "employee" }`

### PUT /api/v1/admin/users/:id/role
**Body** `{ "role": "admin" }`

### PATCH /api/v1/admin/users/:id
Partial update of any user field.

### DELETE /api/v1/admin/users/:id

---

## WebSocket

### WS /api/v1/ws/notifications?token=<accessToken>
Connect to receive real-time notifications for the authenticated user.

**Message shape (server → client)**
```json
{
  "type": "new_task",
  "title": "새 작업",
  "message": "홍길동이 작업을 할당했습니다",
  "actionUrl": "/projects/abc/tasks/xyz"
}
```

### WS /api/v1/ws/maintenance/:maintenanceId
Connect to receive live comments on a maintenance record.

**Message shape (server → client)**
```json
{
  "type": "comment",
  "data": { "id": "...", "content": "댓글 내용", "authorId": "...", "createdAt": "..." }
}
```
