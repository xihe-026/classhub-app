const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const dataDir = process.env.CLASSHUB_DATA_DIR || 'E:\\WorkBuddy\\2026-05-31-10-47-40\\classhub-data';
const dataFile = path.join(dataDir, 'classhub-db.json');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const users = [
  { id: 'user_student_001', name: 'Lin Xiaoyu', email: 'student@classhub.com', password: '123456', role: 'student', status: 'active', createdAt: '2026-06-15T10:00:00.000Z' },
  { id: 'user_student_002', name: 'Chen Ming', email: 'student2@classhub.com', password: '123456', role: 'student', status: 'active', createdAt: '2026-06-15T10:00:00.000Z' },
  { id: 'user_teacher_001', name: 'Wang Teacher', email: 'teacher@classhub.com', password: '123456', role: 'teacher', status: 'active', createdAt: '2026-06-15T10:00:00.000Z' },
  { id: 'user_admin_001', name: 'Operations Admin', email: 'admin@classhub.com', password: '123456', role: 'admin', status: 'active', createdAt: '2026-06-15T10:00:00.000Z' },
];

const defaultDb = () => ({
  assignments: [
    {
      id: 'assignment_001',
      courseId: 'course_001',
      title: 'Requirements Analysis Report',
      description: 'Complete the product background, user roles, workflow, and acceptance criteria.',
      status: 'published',
      dueAt: '2026-06-30T15:59:59.000Z',
      createdBy: 'user_teacher_001',
      publishedAt: '2026-06-15T10:00:00.000Z',
    },
  ],
  submissions: [],
  grades: [],
  notifications: [],
  auditLogs: [],
  peerReviews: [],
  peerAssignments: [],
  registeredUsers: [],
});

const db = loadDb();
['peerReviews', 'peerAssignments', 'registeredUsers'].forEach(key => {
  if (!Array.isArray(db[key])) db[key] = [];
});

function loadDb() {
  try {
    if (!fs.existsSync(dataFile)) return defaultDb();
    const saved = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    return { ...defaultDb(), ...saved };
  } catch (error) {
    console.error(`Failed to load data file: ${error.message}`);
    return defaultDb();
  }
}

function saveDb() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(db, null, 2), 'utf8');
}

function requestId() {
  return `req_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
}

function entityId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
}

function publicUser(user) {
  if (!user) return null;
  const { password, ...safeUser } = user;
  return safeUser;
}

function send(res, code, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type });
  res.end(body);
}

function sendJson(res, code, payload) {
  send(res, code, JSON.stringify(payload, null, 2), 'application/json; charset=utf-8');
}

function ok(res, data) {
  sendJson(res, 200, { data, requestId: requestId() });
}

function fail(res, code, errorCode, message, details = []) {
  sendJson(res, code, {
    error: { code: errorCode, message, details },
    requestId: requestId(),
  });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getTokenUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token.startsWith('demo-token-')) return null;
  const userId = token.replace('demo-token-', '');
  return users.find(user => user.id === userId)
    || (db.registeredUsers || []).find(user => user.id === userId)
    || null;
}

function requireUser(req, res) {
  const user = getTokenUser(req);
  if (!user) fail(res, 401, 'UNAUTHORIZED', 'Login is required.');
  return user;
}

function requireRole(req, res, roles) {
  const user = requireUser(req, res);
  if (!user) return null;
  if (!roles.includes(user.role)) {
    fail(res, 403, 'FORBIDDEN', 'Current role is not allowed to perform this action.');
    return null;
  }
  return user;
}

function addNotification(role, title, body, recipientId = null) {
  const notification = {
    id: entityId('notice'),
    role,
    recipientId,
    title,
    body,
    read: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notification);
  saveDb();
  return notification;
}

function addAuditLog(actor, action, targetType, targetId, targetText) {
  const log = {
    id: entityId('audit'),
    actorId: actor.id,
    actorName: actor.name,
    action,
    targetType,
    targetId,
    targetText,
    createdAt: new Date().toISOString(),
  };
  db.auditLogs.unshift(log);
  saveDb();
  return log;
}

function listAssignments(query) {
  return db.assignments.filter(item => {
    if (query.courseId && item.courseId !== query.courseId) return false;
    if (query.status && item.status !== query.status) return false;
    return true;
  });
}

function handleStatic(req, res, pathname) {
  const filePath = pathname === '/' ? path.join(root, 'index.html') : path.join(root, pathname);
  if (!filePath.startsWith(root)) return send(res, 403, 'Forbidden');
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) return send(res, 404, 'Not Found');
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) return send(res, 500, 'Internal Server Error');
      send(res, 200, data, types[path.extname(filePath).toLowerCase()] || 'application/octet-stream');
    });
  });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method || 'GET';

  if (method === 'GET' && pathname === '/api/v1/health') {
    return ok(res, { status: 'ok', service: 'classhub-api', time: new Date().toISOString() });
  }

  if (method === 'POST' && pathname === '/api/v1/auth/login') {
    const body = await readJson(req);
    const user = users.find(item => item.email === body.email && item.password === body.password && item.role === body.role)
      || (db.registeredUsers || []).find(item => item.email === body.email && item.password === body.password && item.role === body.role);
    if (!user) return fail(res, 401, 'UNAUTHORIZED', 'Email, password, or role is incorrect.');
    return ok(res, { accessToken: `demo-token-${user.id}`, user: publicUser(user) });
  }

  if (method === 'POST' && pathname === '/api/v1/auth/register') {
    const body = await readJson(req);
    if (!body.name || !body.email || !body.password || !body.role) {
      return fail(res, 400, 'VALIDATION_ERROR', 'name, email, password, and role are required.');
    }
    if (!['student', 'teacher'].includes(body.role)) {
      return fail(res, 400, 'VALIDATION_ERROR', 'role must be student or teacher.');
    }
    const existing = users.find(u => u.email === body.email)
      || (db.registeredUsers || []).find(u => u.email === body.email);
    if (existing) return fail(res, 409, 'CONFLICT', 'This email is already registered.');
    const newUser = {
      id: entityId('user'),
      name: body.name,
      email: body.email,
      password: body.password,
      role: body.role,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    db.registeredUsers.push(newUser);
    addAuditLog(newUser, 'register', 'user', newUser.id, newUser.name);
    saveDb();
    return ok(res, { accessToken: `demo-token-${newUser.id}`, user: publicUser(newUser) });
  }

  if (method === 'GET' && pathname === '/api/v1/me') {
    const user = requireUser(req, res);
    if (!user) return;
    return ok(res, publicUser(user));
  }

  if (method === 'GET' && pathname === '/api/v1/assignments') {
    return ok(res, listAssignments({
      courseId: url.searchParams.get('courseId'),
      status: url.searchParams.get('status'),
    }));
  }

  if (method === 'POST' && pathname === '/api/v1/assignments') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    const body = await readJson(req);
    if (!body.courseId || !body.title || !body.dueAt) {
      return fail(res, 400, 'VALIDATION_ERROR', 'courseId, title, and dueAt are required.');
    }
    const assignment = {
      id: entityId('assignment'),
      courseId: body.courseId,
      title: body.title,
      description: body.description || '',
      status: body.status || 'published',
      dueAt: body.dueAt,
      createdBy: user.id,
      publishedAt: new Date().toISOString(),
    };
    db.assignments.unshift(assignment);
    addNotification('student', 'New assignment published', `${assignment.title} has been published.`);
    addAuditLog(user, 'publish_assignment', 'assignment', assignment.id, assignment.title);
    saveDb();
    return ok(res, assignment);
  }

  const submissionMatch = pathname.match(/^\/api\/v1\/assignments\/([^/]+)\/submissions$/);
  if (submissionMatch && method === 'GET') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    const assignmentId = submissionMatch[1];
    return ok(res, db.submissions.filter(item => item.assignmentId === assignmentId));
  }

  if (submissionMatch && method === 'POST') {
    const user = requireRole(req, res, ['student']);
    if (!user) return;
    const assignmentId = submissionMatch[1];
    const assignment = db.assignments.find(item => item.id === assignmentId);
    if (!assignment) return fail(res, 404, 'NOT_FOUND', 'Assignment not found.');
    if (assignment.status === 'archived') return fail(res, 409, 'CONFLICT', 'Archived assignments do not accept submissions.');

    const body = await readJson(req);
    const link = (body.link || '').trim();
    const note = (body.note || '').trim();
    if (!link && !note) return fail(res, 400, 'VALIDATION_ERROR', 'link or note is required.');
    if (link && !/^https?:\/\/.+/.test(link)) return fail(res, 400, 'VALIDATION_ERROR', 'link must start with http:// or https://.');

    const ownSubmissions = db.submissions.filter(item => item.assignmentId === assignmentId && item.studentId === user.id);
    const nextVersion = ownSubmissions.length ? Math.max(...ownSubmissions.map(item => item.version)) + 1 : 1;
    const submission = {
      id: entityId('submission'),
      assignmentId,
      studentId: user.id,
      link,
      note,
      version: nextVersion,
      status: 'submitted',
      submittedAt: new Date().toISOString(),
    };
    db.submissions.unshift(submission);
    addNotification('teacher', 'New submission received', `${user.name} submitted ${assignment.title} v${nextVersion}.`);
    addAuditLog(user, 'submit_assignment', 'submission', submission.id, `${assignment.title} v${nextVersion}`);
    saveDb();
    return ok(res, submission);
  }

  // ── Peer Review ──
  if (method === 'GET' && pathname === '/api/v1/me/peer-reviews') {
    const user = requireUser(req, res);
    if (!user) return;
    const mine = db.peerReviews.filter(r => r.reviewerId === user.id || r.revieweeId === user.id);
    return ok(res, mine);
  }

  if (method === 'GET' && pathname === '/api/v1/me/peer-assignments') {
    const user = requireUser(req, res);
    if (!user) return;
    const assignments = db.peerAssignments.filter(a => a.reviewerId === user.id);
    return ok(res, assignments);
  }

  const peerMatch = pathname.match(/^\/api\/v1\/assignments\/([^/]+)\/peer-reviews$/);
  if (peerMatch && method === 'GET') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    return ok(res, db.peerReviews.filter(r => r.assignmentId === peerMatch[1]));
  }

  if (peerMatch && method === 'POST') {
    const user = requireRole(req, res, ['student']);
    if (!user) return;
    const assignmentId = peerMatch[1];
    const assignment = db.assignments.find(a => a.id === assignmentId);
    if (!assignment) return fail(res, 404, 'NOT_FOUND', 'Assignment not found.');
    const body = await readJson(req);
    if (!body.revieweeId || body.score === undefined) {
      return fail(res, 400, 'VALIDATION_ERROR', 'revieweeId and score are required.');
    }
    const score = Number(body.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return fail(res, 400, 'VALIDATION_ERROR', 'score must be between 0 and 100.');
    }
    const reviewee = users.find(u => u.id === body.revieweeId)
      || (db.registeredUsers || []).find(u => u.id === body.revieweeId);
    const review = {
      id: entityId('peer'),
      assignmentId,
      reviewerId: user.id,
      revieweeId: body.revieweeId,
      revieweeName: reviewee?.name || body.revieweeId,
      score,
      comment: body.comment || '',
      status: body.status || 'submitted',
      createdAt: new Date().toISOString(),
    };
    db.peerReviews.unshift(review);
    // Mark peer assignment as completed
    const pa = db.peerAssignments.find(a => a.assignmentId === assignmentId && a.reviewerId === user.id && a.revieweeId === body.revieweeId);
    if (pa) pa.status = 'completed';
    addNotification('teacher', 'Peer review submitted', `${user.name} completed peer review for ${review.revieweeName}.`);
    addAuditLog(user, 'submit_peer_review', 'peer_review', review.id, `${assignment.title} · ${review.revieweeName}`);
    saveDb();
    return ok(res, review);
  }

  if (method === 'POST' && pathname === '/api/v1/peer-assignments') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    const body = await readJson(req);
    if (!body.assignmentId || !body.reviewerId || !body.revieweeId) {
      return fail(res, 400, 'VALIDATION_ERROR', 'assignmentId, reviewerId, and revieweeId are required.');
    }
    const pa = {
      id: entityId('peer_assign'),
      assignmentId: body.assignmentId,
      reviewerId: body.reviewerId,
      revieweeId: body.revieweeId,
      status: 'pending',
      assignedBy: user.id,
      createdAt: new Date().toISOString(),
    };
    db.peerAssignments.unshift(pa);
    const reviewer = users.find(u => u.id === body.reviewerId)
      || (db.registeredUsers || []).find(u => u.id === body.reviewerId);
    if (reviewer) {
      addNotification('student', 'New peer review assignment', `You have been assigned to review a peer's submission.`, reviewer.id);
    }
    addAuditLog(user, 'assign_peer_review', 'peer_assignment', pa.id, `${body.reviewerId} → ${body.revieweeId}`);
    saveDb();
    return ok(res, pa);
  }

  if (method === 'GET' && pathname === '/api/v1/me/submissions') {
    const user = requireRole(req, res, ['student']);
    if (!user) return;
    return ok(res, db.submissions.filter(item => item.studentId === user.id));
  }

  if (method === 'GET' && pathname === '/api/v1/me/grades') {
    const user = requireRole(req, res, ['student']);
    if (!user) return;
    return ok(res, db.grades.filter(item => item.studentId === user.id));
  }

  if (method === 'GET' && pathname === '/api/v1/grades') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    return ok(res, db.grades);
  }

  const gradeMatch = pathname.match(/^\/api\/v1\/submissions\/([^/]+)\/grade$/);
  if (gradeMatch && method === 'POST') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    const submissionId = gradeMatch[1];
    let submission = db.submissions.find(item => item.id === submissionId);
    if (!submission && submissionId === 'latest') {
      submission = db.submissions[0] || null;
    }
    if (!submission) return fail(res, 404, 'NOT_FOUND', 'Submission not found.');

    const body = await readJson(req);
    const score = Number(body.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return fail(res, 400, 'VALIDATION_ERROR', 'score must be between 0 and 100.');
    }
    const assignment = db.assignments.find(item => item.id === submission.assignmentId);
    const grade = {
      id: entityId('grade'),
      assignmentId: submission.assignmentId,
      submissionId: submission.id,
      studentId: submission.studentId,
      score,
      comment: body.comment || '',
      source: body.source || 'manual',
      publishedBy: user.id,
      publishedAt: new Date().toISOString(),
    };
    db.grades.unshift(grade);
    submission.status = 'reviewed';
    addNotification('student', 'Grade published', `${assignment?.title || 'Assignment'} grade has been published: ${score}.`, submission.studentId);
    addAuditLog(user, 'publish_grade', 'grade', grade.id, `${assignment?.title || 'Assignment'} · ${score}`);
    saveDb();
    return ok(res, grade);
  }

  if (method === 'GET' && pathname === '/api/v1/notifications') {
    const user = requireUser(req, res);
    if (!user) return;
    const readParam = url.searchParams.get('read');
    const readFilter = readParam === null ? null : readParam === 'true';
    const notifications = db.notifications.filter(item => {
      const visible = item.recipientId === user.id || item.role === user.role || item.role === 'all';
      if (!visible) return false;
      if (readFilter !== null && item.read !== readFilter) return false;
      return true;
    });
    return ok(res, notifications);
  }

  const notificationMatch = pathname.match(/^\/api\/v1\/notifications\/([^/]+)$/);
  if (notificationMatch && method === 'PATCH') {
    const user = requireUser(req, res);
    if (!user) return;
    const notification = db.notifications.find(item => item.id === notificationMatch[1]);
    if (!notification) return fail(res, 404, 'NOT_FOUND', 'Notification not found.');
    const visible = notification.recipientId === user.id || notification.role === user.role || notification.role === 'all';
    if (!visible) return fail(res, 403, 'FORBIDDEN', 'Notification is not visible to current user.');
    const body = await readJson(req);
    if (typeof body.read === 'boolean') notification.read = body.read;
    saveDb();
    return ok(res, notification);
  }

  if (method === 'POST' && pathname === '/api/v1/notifications/mark-all-read') {
    const user = requireUser(req, res);
    if (!user) return;
    let updated = 0;
    db.notifications.forEach(item => {
      const visible = item.recipientId === user.id || item.role === user.role || item.role === 'all';
      if (visible && !item.read) {
        item.read = true;
        updated += 1;
      }
    });
    saveDb();
    return ok(res, { updated });
  }

  if (method === 'GET' && pathname === '/api/v1/audit-logs') {
    const user = requireRole(req, res, ['admin']);
    if (!user) return;
    const action = url.searchParams.get('action');
    const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit') || 20)));
    const logs = db.auditLogs.filter(item => !action || item.action === action).slice(0, limit);
    return ok(res, logs);
  }

  return fail(res, 404, 'NOT_FOUND', 'API route not found.');
}

http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
  if (url.pathname.startsWith('/api/v1/')) {
    handleApi(req, res, url).catch(error => {
      fail(res, 500, 'INTERNAL_ERROR', error.message || 'Internal server error.');
    });
    return;
  }
  handleStatic(req, res, decodeURIComponent(url.pathname));
}).listen(port, host, () => {
  console.log(`ClassHub app running at http://${host}:${port}`);
});
