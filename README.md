# ClassHub App

ClassHub is a course assignment workflow product prototype that has been upgraded into a runnable static frontend plus a minimal Node.js backend.

The current version is intended for product validation and local deployment demos. It supports role-based login, assignment publishing, assignment submission, grading, notifications, audit logs, JSON-file persistence, and integration testing.

## Project Structure

```text
classhub-app/
  index.html
  server.js
  package.json
  src/
    app-*.js
    product-renderers.js
    state.js
    styles.css
  docs/
    api-contract.md
    openapi.json
    backend-mvp.md
    testing.md
  scripts/
    integration-test.js
```

## Run Locally

```powershell
cd D:\codex\codex_scl\classhub-app
node server.js
```

Open:

```text
http://127.0.0.1:4173
```

Health check:

```text
http://127.0.0.1:4173/api/v1/health
```

## Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| student | `student@classhub.com` | `123456` |
| teacher | `teacher@classhub.com` | `123456` |
| admin | `admin@classhub.com` | `123456` |

## Implemented Capabilities

- Static frontend shell and productized prototype pages.
- Role-based demo login for student, teacher, and admin.
- Assignment creation and assignment list API.
- Student assignment submission API.
- Teacher grade publishing API.
- Student and teacher grade query API.
- Notification query and mark-as-read API.
- Admin audit log API.
- JSON-file persistence.
- Integration test covering the core workflow.

## Data Storage

By default, runtime data is stored in:

```text
classhub-app/data/classhub-db.json
```

Override the data directory with:

```powershell
$env:CLASSHUB_DATA_DIR="D:\classhub-data"
node server.js
```

The `data/` directory is ignored by git.

## Test

Recommended command:

```powershell
node scripts/integration-test.js
```

This validates login, assignment creation, submission, grading, notifications, audit logs, and persistence across server restart.

`package.json` also includes:

```powershell
npm run test:integration
```

If PowerShell blocks `npm.ps1`, use the direct Node command above.

## Current Limitations

- Authentication is demo-token based, not production-grade.
- JSON-file storage is suitable for demos, not multi-user production traffic.
- The frontend is still a static modular prototype rather than a framework-based application.
- Several pages still contain static demo content while the core workflow is API-backed.

## Next Recommended Step

Prepare deployment materials: environment variables, startup command, health check, data directory policy, and a deployment checklist.
