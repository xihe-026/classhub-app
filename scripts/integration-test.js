const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const port = Number(process.env.TEST_PORT || 4190);
const dataDir = process.env.TEST_DATA_DIR || path.join(__dirname, '..', '.tmp-test-data');
const baseUrl = `http://127.0.0.1:${port}`;

fs.rmSync(dataDir, { recursive: true, force: true });

function startServer() {
  const server = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(port), CLASSHUB_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.output = '';
  server.stdout.on('data', chunk => { server.output += chunk.toString(); });
  server.stderr.on('data', chunk => { server.output += chunk.toString(); });
  return server;
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function stopServer(server) {
  if (!server || server.exitCode !== null) return Promise.resolve();
  return new Promise(resolve => {
    server.once('exit', () => resolve());
    server.kill();
    setTimeout(resolve, 1000);
  });
}

async function request(pathname, options = {}) {
  const url = new URL(`${baseUrl}${pathname}`);
  const body = options.body || null;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (body) headers['Content-Length'] = Buffer.byteLength(body);

  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: url.hostname,
      port: url.port,
      path: `${url.pathname}${url.search}`,
      method: options.method || 'GET',
      headers,
    }, res => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => {
        try {
          const isJson = String(res.headers['content-type'] || '').includes('application/json');
          resolve({ status: res.statusCode, text, body: text && isJson ? JSON.parse(text) : null });
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function waitForServer(server) {
  const startedAt = Date.now();
  let lastError = null;
  while (Date.now() - startedAt < 5000) {
    if (server.exitCode !== null) {
      throw new Error(`server exited before ready with code ${server.exitCode}: ${server.output}`);
    }
    try {
      const health = await request('/api/v1/health');
      if (health.status === 200) return;
    } catch (error) {
      lastError = error;
    }
    await wait(100);
  }
  throw new Error(`server did not become ready: ${lastError?.message || 'timeout'}; output: ${server.output}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function login(email, role) {
  const response = await request('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: '123456', role }),
  });
  assert(response.status === 200, `${role} login failed`);
  return response.body.data.accessToken;
}

async function runFlow() {
  const health = await request('/api/v1/health');
  assert(health.status === 200, 'health check failed');

  const index = await request('/');
  assert(index.status === 200, 'index page failed');
  assert(index.text.includes('./src/app-services.js'), 'index page did not load app-services script');

  const studentToken = await login('student@classhub.com', 'student');
  const teacherToken = await login('teacher@classhub.com', 'teacher');
  const adminToken = await login('admin@classhub.com', 'admin');

  const createAssignment = await request('/api/v1/assignments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({
      courseId: 'course_001',
      title: 'Integration Test Assignment',
      description: 'Created by integration test.',
      dueAt: '2026-06-30T15:59:59.000Z',
      status: 'published',
    }),
  });
  assert(createAssignment.status === 200, 'assignment creation failed');

  const assignments = await request('/api/v1/assignments?status=published');
  assert(assignments.body.data.length >= 1, 'assignment list is empty');
  const assignmentId = createAssignment.body.data.id;

  const submission = await request(`/api/v1/assignments/${assignmentId}/submissions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ link: 'https://example.com/integration', note: 'Submitted by integration test.' }),
  });
  assert(submission.status === 200, 'submission failed');
  assert(submission.body.data.version === 1, 'unexpected submission version');

  const grade = await request(`/api/v1/submissions/${submission.body.data.id}/grade`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({ score: 92, comment: 'Integration grade.', source: 'manual' }),
  });
  assert(grade.status === 200, 'grade publish failed');
  assert(grade.body.data.score === 92, 'unexpected grade score');

  const studentGrades = await request('/api/v1/me/grades', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(studentGrades.status === 200, 'student grade query failed');
  assert(studentGrades.body.data.some(item => item.id === grade.body.data.id), 'missing grade in student grade list');

  const peerAssignment = await request('/api/v1/peer-assignments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({
      assignmentId,
      reviewerId: 'user_student_002',
      revieweeId: 'user_student_001',
    }),
  });
  assert(peerAssignment.status === 200, 'peer assignment publish failed');

  const teacherGrades = await request('/api/v1/grades', {
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  assert(teacherGrades.status === 200, 'teacher grade query failed');
  assert(teacherGrades.body.data.some(item => item.id === grade.body.data.id), 'missing grade in teacher grade list');

  const unreadNotifications = await request('/api/v1/notifications?read=false', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(unreadNotifications.status === 200, 'notification query failed');
  assert(unreadNotifications.body.data.length >= 1, 'missing unread student notification');

  const reviewerNotifications = await request('/api/v1/notifications?read=false', {
    headers: { Authorization: 'Bearer demo-token-user_student_002' },
  });
  assert(reviewerNotifications.status === 200, 'reviewer notification query failed');
  assert(
    reviewerNotifications.body.data.some(item => item.title.includes('互评')),
    'missing peer review notification for reviewer'
  );

  const markAllRead = await request('/api/v1/notifications/mark-all-read', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(markAllRead.status === 200, 'mark all read failed');

  const auditLogs = await request('/api/v1/audit-logs', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert(auditLogs.status === 200, 'audit log query failed');
  assert(auditLogs.body.data.some(item => item.action === 'publish_grade'), 'missing publish_grade audit log');

  return {
    assignmentId,
    submissionId: submission.body.data.id,
    notificationCount: unreadNotifications.body.data.length,
    auditLogCount: auditLogs.body.data.length,
  };
}

async function runPersistenceCheck() {
  let server = startServer();
  await waitForServer(server);
  const firstRun = await runFlow();
  await stopServer(server);

  server = startServer();
  await waitForServer(server);

  const teacherToken = await login('teacher@classhub.com', 'teacher');
  const persistedSubmissions = await request(`/api/v1/assignments/${firstRun.assignmentId}/submissions`, {
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  assert(persistedSubmissions.status === 200, 'persisted submission query failed');
  assert(persistedSubmissions.body.data.some(item => item.id === firstRun.submissionId), 'submission did not persist after restart');

  await stopServer(server);
  return firstRun;
}

(async () => {
  try {
    const result = await runPersistenceCheck();
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
})().catch(error => {
  fs.rmSync(dataDir, { recursive: true, force: true });
  console.error(error.stack || error.message);
  process.exit(1);
});
