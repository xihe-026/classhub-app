# ClassHub Backend MVP

## Current Scope

`server.js` provides both the static frontend and the backend API. Business data is persisted to a JSON file. The default storage path is:

```text
classhub-app/data/classhub-db.json
```

This backend is intentionally small and dependency-free so the project can run locally with only Node.js.

## Implemented API

- `GET /api/v1/health`
- `POST /api/v1/auth/login`
- `GET /api/v1/me`
- `GET /api/v1/assignments`
- `POST /api/v1/assignments`
- `GET /api/v1/assignments/{assignmentId}/submissions`
- `POST /api/v1/assignments/{assignmentId}/submissions`
- `GET /api/v1/me/submissions`
- `GET /api/v1/me/grades`
- `GET /api/v1/grades`
- `POST /api/v1/submissions/{submissionId}/grade`
- `GET /api/v1/notifications`
- `PATCH /api/v1/notifications/{notificationId}`
- `POST /api/v1/notifications/mark-all-read`
- `GET /api/v1/audit-logs`

## Run Locally

```powershell
cd D:\codex\codex_scl\classhub-app
node server.js
```

Frontend:

```text
http://127.0.0.1:4173
```

Health check:

```text
http://127.0.0.1:4173/api/v1/health
```

## Data Persistence

Default data directory:

```text
classhub-app/data
```

Custom data directory:

```powershell
$env:CLASSHUB_DATA_DIR="D:\classhub-data"
node server.js
```

The current JSON storage is appropriate for local demos and small-scale validation. For real multi-user deployment, replace it with SQLite or PostgreSQL.

## Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| student | `student@classhub.com` | `123456` |
| teacher | `teacher@classhub.com` | `123456` |
| admin | `admin@classhub.com` | `123456` |

## Frontend API Integration

The frontend `ProductStore` now prefers API calls for core workflows:

- Login: `POST /api/v1/auth/login`
- Assignment publishing: `POST /api/v1/assignments`
- Assignment reading: `GET /api/v1/assignments`
- Student submission: `POST /api/v1/assignments/{assignmentId}/submissions`
- Student submissions: `GET /api/v1/me/submissions`
- Student grades: `GET /api/v1/me/grades`
- Teacher grades: `GET /api/v1/grades`
- Grade publishing: `POST /api/v1/submissions/{submissionId}/grade`
- Notifications: `GET /api/v1/notifications`
- Notification read state: `PATCH /api/v1/notifications/{notificationId}` and `POST /api/v1/notifications/mark-all-read`
- Audit logs: `GET /api/v1/audit-logs`

If the API is unavailable, the frontend keeps a local demo fallback through `localStorage`.

## Next Steps

1. Prepare deployment documentation.
2. Replace demo-token auth with real session or JWT authentication.
3. Replace JSON storage with SQLite or PostgreSQL for production use.
4. Continue converting static demo page sections into API-backed views.
