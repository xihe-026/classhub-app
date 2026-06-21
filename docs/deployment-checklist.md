# ClassHub Deployment Checklist

## Runtime

- Node.js is installed.
- `server.js` can run with no package installation.
- The service port is available. Default: `4173`.

## Environment Variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `4173` | HTTP port |
| `HOST` | No | `127.0.0.1` | Bind address |
| `CLASSHUB_DATA_DIR` | No | `classhub-app/data` | JSON data storage directory |

Example:

```powershell
$env:PORT="4173"
$env:HOST="127.0.0.1"
$env:CLASSHUB_DATA_DIR="D:\classhub-data"
node server.js
```

## Startup

```powershell
cd D:\codex\codex_scl\classhub-app
node server.js
```

## Health Check

```text
GET /api/v1/health
```

Expected response:

```json
{
  "data": {
    "status": "ok",
    "service": "classhub-api"
  }
}
```

## Pre-Deployment Test

Run:

```powershell
node scripts/integration-test.js
```

The test should print:

```json
{
  "ok": true
}
```

Extra fields such as `assignmentId`, `submissionId`, `notificationCount`, and `auditLogCount` are expected.

## Data Policy

- Do not commit `data/`.
- Back up `classhub-db.json` before replacing or moving the service.
- For long-term usage, migrate JSON storage to SQLite or PostgreSQL.

## Known Non-Production Items

- Demo accounts use static passwords.
- Auth tokens are demo tokens.
- There is no password reset, email verification, rate limiting, or CSRF protection.
- The frontend remains a static modular prototype.

