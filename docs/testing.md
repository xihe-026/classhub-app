# ClassHub Testing

## Integration Test

Run the backend integration test:

```powershell
node scripts/integration-test.js
```

The test covers:

- health check
- student, teacher, and admin login
- assignment creation
- assignment submission
- grade publishing
- unread notification query
- mark-all-read notification action
- audit log query
- persistence after server restart

The script starts `server.js` on a test port, uses an isolated temporary data directory, and removes test data after completion.

## npm Script

`package.json` also includes:

```powershell
npm run test:integration
```

If PowerShell blocks `npm.ps1` because of local execution policy, use the direct Node command:

```powershell
node scripts/integration-test.js
```
