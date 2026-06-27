const http = require('http');
const fs = require('fs');
const path = require('path');
const formidableLib = require('formidable');
const formidable = formidableLib.formidable || formidableLib;

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const dataDir = process.env.CLASSHUB_DATA_DIR || path.join(root, 'data');
const dataFile = path.join(dataDir, 'classhub-db.json');
const uploadsDir = path.join(root, 'uploads');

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
  aiSuggestions: [],
});

const db = loadDb();
['peerReviews', 'peerAssignments', 'registeredUsers', 'aiSuggestions'].forEach(key => {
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
  res.writeHead(code, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(body);
}

function sendJson(res, code, payload) {
  send(res, code, JSON.stringify(payload, null, 2), 'application/json; charset=utf-8');
}

function userNameById(userId) {
  return users.find(user => user.id === userId)?.name
    || (db.registeredUsers || []).find(user => user.id === userId)?.name
    || userId;
}

function withSubmissionStudentName(submission) {
  return { ...submission, studentName: userNameById(submission.studentId) };
}

function noContent(res) {
  res.writeHead(204, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end();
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

function normalizeUploadName(filename) {
  const raw = String(filename || 'file');
  const decoded = Buffer.from(raw, 'latin1').toString('utf8');
  const rawHasCjk = /[\u4e00-\u9fff]/.test(raw);
  const decodedHasCjk = /[\u4e00-\u9fff]/.test(decoded);
  return !rawHasCjk && decodedHasCjk && !decoded.includes('�') ? decoded : raw;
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
    addNotification('student', '新作业已发布', `${assignment.title} 已发布。`);
    addAuditLog(user, 'publish_assignment', 'assignment', assignment.id, assignment.title);
    saveDb();
    return ok(res, assignment);
  }

  const submissionMatch = pathname.match(/^\/api\/v1\/assignments\/([^/]+)\/submissions$/);
  if (submissionMatch && method === 'GET') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    const assignmentId = submissionMatch[1];
    return ok(res, db.submissions.filter(item => item.assignmentId === assignmentId).map(withSubmissionStudentName));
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
    const files = Array.isArray(body.files) ? body.files : [];
    if (!link && !note && !files.length) return fail(res, 400, 'VALIDATION_ERROR', 'link, note, or files is required.');
    if (link && !/^https?:\/\/.+/.test(link)) return fail(res, 400, 'VALIDATION_ERROR', 'link must start with http:// or https://.');

    const ownSubmissions = db.submissions.filter(item => item.assignmentId === assignmentId && item.studentId === user.id);
    const nextVersion = ownSubmissions.length ? Math.max(...ownSubmissions.map(item => item.version)) + 1 : 1;
    const submission = {
      id: entityId('submission'),
      assignmentId,
      studentId: user.id,
      link,
      note,
      files,
      version: nextVersion,
      status: 'submitted',
      submittedAt: new Date().toISOString(),
    };
    db.submissions.unshift(submission);
    addNotification('teacher', '收到新的作业提交', `${user.name} 提交了 ${assignment.title} v${nextVersion}。`);
    addAuditLog(user, 'submit_assignment', 'submission', submission.id, `${assignment.title} v${nextVersion}`);
    saveDb();
    return ok(res, withSubmissionStudentName(submission));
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
    addNotification('teacher', '学生已提交互评', `${user.name} 已完成对 ${review.revieweeName} 的互评。`);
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
      addNotification('student', '互评任务已发布', '老师已发布互评任务，请到互评中心查看被分配的作品。', reviewer.id);
    }
    addAuditLog(user, 'assign_peer_review', 'peer_assignment', pa.id, `${body.reviewerId} → ${body.revieweeId}`);
    saveDb();
    return ok(res, pa);
  }

  if (method === 'GET' && pathname === '/api/v1/me/submissions') {
    const user = requireRole(req, res, ['student']);
    if (!user) return;
    return ok(res, db.submissions.filter(item => item.studentId === user.id).map(withSubmissionStudentName));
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
    addNotification('student', '成绩已发布', `${assignment?.title || '作业'} 成绩已发布：${score} 分。`, submission.studentId);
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

  // ===== Analytics APIs =====

  if (method === 'GET' && pathname === '/api/v1/analytics/teacher') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    const courseId = url.searchParams.get('courseId') || 'course_001';

    const courseAssignments = db.assignments.filter(a => a.courseId === courseId);
    const assignmentIds = courseAssignments.map(a => a.id);
    const courseSubmissions = db.submissions.filter(s => assignmentIds.includes(s.assignmentId));
    const courseGrades = db.grades.filter(g => courseSubmissions.some(s => s.id === g.submissionId));

    const allStudents = users.filter(u => u.role === 'student').concat(db.registeredUsers.filter(u => u.role === 'student'));
    const totalStudents = allStudents.length;
    const submittedCount = new Set(courseSubmissions.map(s => s.studentId)).size;
    const gradedCount = courseGrades.length;
    const submissionRate = totalStudents > 0 ? Math.min(100, Math.round((submittedCount / totalStudents) * 100)) : 0;

    const scores = courseGrades.map(g => g.score).filter(s => typeof s === 'number');
    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10 : 0;
    const maxScore = scores.length > 0 ? Math.max(...scores) : 0;
    const minScore = scores.length > 0 ? Math.min(...scores) : 0;
    const sortedScores = [...scores].sort((a, b) => a - b);
    const median = sortedScores.length > 0 ? sortedScores[Math.floor(sortedScores.length / 2)] : 0;

    // Score distribution buckets
    const buckets = { '90-100': 0, '80-89': 0, '70-79': 0, '60-69': 0, '<60': 0 };
    scores.forEach(s => { if (s >= 90) buckets['90-100']++; else if (s >= 80) buckets['80-89']++; else if (s >= 70) buckets['70-79']++; else if (s >= 60) buckets['60-69']++; else buckets['<60']++; });

    // Risk students: late submissions or score < 60
    const lateSubmissions = courseSubmissions.filter(s => s.status === 'late');
    const riskStudentIds = new Set(lateSubmissions.map(s => s.studentId));
    courseGrades.filter(g => g.score < 60).forEach(g => {
      const sub = courseSubmissions.find(s => s.id === g.submissionId);
      if (sub) riskStudentIds.add(sub.studentId);
    });

    // Per-assignment submission stats
    const assignmentStats = courseAssignments.map(assn => {
      const subs = courseSubmissions.filter(s => s.assignmentId === assn.id);
      const graded = courseGrades.filter(g => subs.some(s => s.id === g.submissionId));
      return {
        id: assn.id,
        title: assn.title,
        status: assn.status,
        dueAt: assn.dueAt,
        submitted: subs.length,
        graded: graded.length,
        rate: totalStudents > 0 ? Math.round((subs.length / totalStudents) * 100) : 0,
      };
    });

    return ok(res, {
      courseId,
      totalStudents,
      submittedCount,
      gradedCount,
      pendingGrading: Math.max(0, submittedCount - gradedCount),
      submissionRate,
      avgScore,
      maxScore,
      minScore,
      median,
      scoreDistribution: buckets,
      riskStudentCount: riskStudentIds.size,
      assignmentStats,
    });
  }

  if (method === 'GET' && pathname === '/api/v1/analytics/student') {
    const user = requireUser(req, res);
    if (!user) return;

    const mySubmissions = db.submissions.filter(s => s.studentId === user.id);
    const submissionIds = mySubmissions.map(s => s.id);
    const myGrades = db.grades.filter(g => submissionIds.includes(g.submissionId));
    const myNotifications = db.notifications.filter(n => n.recipientId === user.id && !n.read);

    const courseIds = new Set(db.assignments.filter(a => mySubmissions.some(s => s.assignmentId === a.id)).map(a => a.courseId));
    const allAssignments = db.assignments.filter(a => a.courseId && courseIds.has(a.courseId) && a.status === 'published');
    const pendingSubmit = allAssignments.filter(a => !mySubmissions.some(s => s.assignmentId === a.id));

    const scores = myGrades.map(g => g.score).filter(s => typeof s === 'number');
    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10 : 0;
    const onTimeCount = mySubmissions.filter(s => s.status !== 'late').length;
    const onTimeRate = mySubmissions.length > 0 ? Math.round((onTimeCount / mySubmissions.length) * 100) : 100;

    // Submission history by date
    const historyMap = {};
    mySubmissions.forEach(s => {
      const date = s.createdAt ? s.createdAt.slice(0, 10) : 'unknown';
      historyMap[date] = (historyMap[date] || 0) + 1;
    });
    const submissionHistory = Object.entries(historyMap).map(([date, count]) => ({ date, count }));

    return ok(res, {
      enrolledCourses: courseIds.size,
      pendingSubmissions: pendingSubmit.length,
      pendingFeedback: myGrades.filter(g => g.feedback && g.feedback.length > 0).length,
      unreadNotifications: myNotifications.length,
      totalSubmissions: mySubmissions.length,
      gradedCount: myGrades.length,
      avgScore,
      onTimeRate,
      submissionHistory,
    });
  }

  if (method === 'GET' && pathname === '/api/v1/analytics/admin') {
    const user = requireRole(req, res, ['admin']);
    if (!user) return;

    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const allStudents = users.filter(u => u.role === 'student').concat(db.registeredUsers.filter(u => u.role === 'student'));
    const totalStudents = allStudents.length;
    const totalAssignments = db.assignments.length;
    const weeklyAssignments = db.assignments.filter(a => a.publishedAt && a.publishedAt >= weekAgo).length;
    const totalSubmissions = db.submissions.length;
    const lateSubmissions = db.submissions.filter(s => s.status === 'late').length;

    // Course health: based on submission rate and average score
    const courseStats = [];
    const courseMap = {};
    db.assignments.forEach(a => {
      if (!courseMap[a.courseId]) courseMap[a.courseId] = { id: a.courseId, assignmentCount: 0 };
      courseMap[a.courseId].assignmentCount++;
    });

    Object.keys(courseMap).forEach(cid => {
      const submissions = db.submissions.filter(s => {
        const assn = db.assignments.find(a => a.id === s.assignmentId);
        return assn && assn.courseId === cid;
      });
      const grades = db.grades.filter(g => submissions.some(s => s.id === g.submissionId));
      const courseTotalStudents = totalStudents;
      const subRate = courseTotalStudents > 0 ? Math.round((new Set(submissions.map(s => s.studentId)).size / courseTotalStudents) * 100) : 0;
      const gScores = grades.map(g => g.score).filter(s => typeof s === 'number');
      const gAvg = gScores.length > 0 ? Math.round(gScores.reduce((a, b) => a + b, 0) / gScores.length * 10) / 10 : 0;
      const health = Math.round((subRate * 0.6 + Math.min(gAvg, 100) * 0.4));
      courseStats.push({ id: cid, assignmentCount: courseMap[cid].assignmentCount, submissionRate: subRate, avgScore: gAvg, health });
    });

    const healthyCourses = courseStats.filter(c => c.health >= 70).length;
    const atRiskCourses = courseStats.filter(c => c.health < 70).length;
    const avgHealth = courseStats.length > 0 ? Math.round(courseStats.reduce((a, b) => a + b.health, 0) / courseStats.length) : 0;

    const submissionSuccessRate = totalSubmissions > 0 ? Math.round(((totalSubmissions - lateSubmissions) / totalSubmissions) * 100) : 100;

    // Risk alerts
    const lowSubmissionCourses = courseStats.filter(c => c.submissionRate < 50);
    const pendingGradingCount = db.submissions.filter(s => {
      return !db.grades.some(g => g.submissionId === s.id);
    }).length;

    return ok(res, {
      activeCourses: Object.keys(courseMap).length,
      totalStudents,
      totalAssignments,
      weeklyAssignments,
      totalSubmissions,
      lateSubmissions,
      submissionSuccessRate,
      atRiskCourses,
      healthyCourses,
      avgHealth,
      pendingGradingCount,
      courseStats,
      lowSubmissionCourses: lowSubmissionCourses.map(c => c.id),
    });
  }

  if (method === 'GET' && pathname.startsWith('/api/v1/analytics/assignment/')) {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    const parts = pathname.split('/');
    const assignmentId = parts[parts.indexOf('assignment') + 1];
    if (!assignmentId) return fail(res, 400, 'BAD_REQUEST', 'Assignment ID is required.');

    const assignment = db.assignments.find(a => a.id === assignmentId);
    if (!assignment) return fail(res, 404, 'NOT_FOUND', 'Assignment not found.');

    const allStudents = users.filter(u => u.role === 'student').concat(db.registeredUsers.filter(u => u.role === 'student'));
    const totalStudents = allStudents.length;
    const submissions = db.submissions.filter(s => s.assignmentId === assignmentId);
    const grades = db.grades.filter(g => submissions.some(s => s.id === g.submissionId));
    const submittedCount = submissions.length;
    const gradedCount = grades.length;
    const scores = grades.map(g => g.score).filter(s => typeof s === 'number');
    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10 : 0;
    const maxScore = scores.length > 0 ? Math.max(...scores) : 0;
    const minScore = scores.length > 0 ? Math.min(...scores) : 0;
    const sortedScores = [...scores].sort((a, b) => a - b);
    const median = sortedScores.length > 0 ? sortedScores[Math.floor(sortedScores.length / 2)] : 0;

    const buckets = { '90-100': 0, '80-89': 0, '70-79': 0, '60-69': 0, '<60': 0 };
    scores.forEach(s => { if (s >= 90) buckets['90-100']++; else if (s >= 80) buckets['80-89']++; else if (s >= 70) buckets['70-79']++; else if (s >= 60) buckets['60-69']++; else buckets['<60']++; });

    const studentList = allStudents.map(stu => {
      const sub = submissions.find(s => s.studentId === stu.id);
      const grade = sub ? grades.find(g => g.submissionId === sub.id) : null;
      return {
        studentId: stu.id,
        studentName: stu.name,
        status: !sub ? 'missing' : grade ? 'graded' : 'submitted',
        submittedAt: sub ? (sub.submittedAt || sub.createdAt) : null,
        version: sub ? (sub.version || 'v1') : null,
        score: grade ? grade.score : null,
      };
    });

    return ok(res, {
      assignmentId,
      title: assignment.title,
      totalStudents,
      submittedCount,
      gradedCount,
      pendingGrading: Math.max(0, submittedCount - gradedCount),
      submissionRate: totalStudents > 0 ? Math.min(100, Math.round((submittedCount / totalStudents) * 100)) : 0,
      avgScore,
      maxScore,
      minScore,
      median,
      scoreDistribution: buckets,
      students: studentList,
    });
  }

  // AI 初评建议
  const aiSuggestionMatch = pathname.match(/^\/api\/v1\/submissions\/([^/]+)\/ai-suggestions$/);
  if (aiSuggestionMatch && method === 'POST') {
    const user = requireRole(req, res, ['teacher', 'admin']);
    if (!user) return;
    const submissionId = aiSuggestionMatch[1];
    const submission = db.submissions.find(item => item.id === submissionId);
    if (!submission) return fail(res, 404, 'NOT_FOUND', 'Submission not found.');

    const body = await readJson(req);
    const rubric = body.rubric || {};
    const completeness = Number(rubric.completeness) || 0;
    const usability = Number(rubric.usability) || 0;
    const visual = Number(rubric.visual) || 0;
    const totalMax = completeness + usability + visual;
    if (totalMax <= 0) return fail(res, 400, 'VALIDATION_ERROR', 'rubric must have at least one non-zero dimension.');

    // Generate AI score based on rubric weights and submission content
    const noteLen = (submission.note || '').length;
    const hasLink = !!(submission.link);
    const effortScore = Math.min(1, (noteLen / 200) + (hasLink ? 0.2 : 0) + 0.3);
    const completenessScore = Math.round(completeness * (0.5 + effortScore * 0.5));
    const usabilityScore = Math.round(usability * (0.4 + effortScore * 0.6));
    const visualScore = Math.round(visual * (0.45 + effortScore * 0.55));
    let suggestedScore = completenessScore + usabilityScore + visualScore;
    const jitter = Math.floor(Math.random() * 7) - 3;
    suggestedScore = Math.max(0, Math.min(100, suggestedScore + jitter));

    const comments = [];
    if (completeness > 0) {
      if (noteLen < 50) comments.push('建议补充更详细的说明');
      else if (noteLen < 150) comments.push('结构基本完整，可补充异常场景');
      else comments.push('结构完整，需求边界较清晰');
    }
    if (usability > 0) {
      if (!hasLink) comments.push('建议补充作品链接以便评估可用性');
      else comments.push('建议验证关键交互流程');
    }
    if (visual > 0) {
      comments.push('建议补充视觉规范说明或截图');
    }

    const assignment = db.assignments.find(a => a.id === submission.assignmentId);
    const aiRec = {
      id: entityId('ai'),
      submissionId: submission.id,
      assignmentId: submission.assignmentId,
      assignmentTitle: assignment?.title || 'Unknown',
      suggestedScore,
      comment: comments.join('；') || '报告整体符合要求，建议继续完善。',
      rubric: { completeness, usability, visual },
      requestedBy: user.id,
      createdAt: new Date().toISOString(),
    };
    db.aiSuggestions.unshift(aiRec);
    addAuditLog(user, 'request_ai_suggestion', 'submission', submission.id, `${assignment?.title || 'Submission'} · AI suggested ${suggestedScore}`);
    saveDb();
    return ok(res, aiRec);
  }

  // ── File Upload ──
  if (method === 'POST' && pathname === '/api/v1/upload') {
    const user = requireUser(req, res);
    if (!user) return;
    fs.mkdirSync(uploadsDir, { recursive: true });
    const form = formidable({
      uploadDir: uploadsDir,
      keepExtensions: true,
      maxFileSize: 50 * 1024 * 1024,
      filename: (name, ext, part) => {
        const safeName = normalizeUploadName(part.originalFilename);
        const base = safeName.replace(/[^a-zA-Z0-9._\u4e00-\u9fff-]/g, '_').slice(0, 80);
        return `${Date.now()}_${base}`;
      },
    });
    form.parse(req, (err, fields, files) => {
      if (err) return fail(res, 400, 'UPLOAD_ERROR', err.message || 'File upload failed.');
      const fileArr = Array.isArray(files.file) ? files.file : (files.file ? [files.file] : []);
      if (!fileArr.length) return fail(res, 400, 'VALIDATION_ERROR', 'No file provided.');
      const uploaded = fileArr.map(f => ({
        url: `/uploads/${path.basename(f.filepath || f.newFilename || '')}`,
        name: normalizeUploadName(f.originalFilename),
        size: f.size,
      }));
      return ok(res, { files: uploaded });
    });
    return;
  }

  return fail(res, 404, 'NOT_FOUND', 'API route not found.');
}

http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
  if (req.method === 'OPTIONS') {
    noContent(res);
    return;
  }
  if (url.pathname === '/favicon.ico') {
    noContent(res);
    return;
  }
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
