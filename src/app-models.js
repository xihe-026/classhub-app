const ASSIGNMENT = {
  id: 'assignment-requirements-report',
  title: '软件工程需求分析报告',
  courseTitle: '软件工程实践',
};

const CURRENT_USER = {
  studentName: '林小雨',
  teacherName: '王老师',
  adminName: '运营负责人',
};

function createNotification({ role: targetRole, title, body, read = false, createdAt = Date.now() }) {
  return { id: productId('notice'), role: targetRole, title, body, read, createdAt };
}

function createAuditLog({ actor, action, target, createdAt = Date.now() }) {
  return { id: productId('audit'), actor, action, target, createdAt };
}

function createSubmission({ assignmentTitle = ASSIGNMENT.title, link = '', note = '', files = [], version = 1, status = 'submitted', submittedAt = Date.now(), studentName = CURRENT_USER.studentName }) {
  return { id: productId('submission'), assignmentTitle, link, note, files, version, status, submittedAt, studentName };
}

function createPeerReview({ assignmentTitle = ASSIGNMENT.title, revieweeName = '陈明', score = 84, comment = '', status = 'done', submittedAt = Date.now() }) {
  return { id: productId('peer'), assignmentTitle, revieweeName, score, comment, status, submittedAt };
}

function createAiSuggestion({ assignmentTitle = ASSIGNMENT.title, suggestedScore = 88, createdAt = Date.now() }) {
  return { id: productId('ai'), assignmentTitle, suggestedScore, createdAt };
}

function createGrade({ assignmentTitle = ASSIGNMENT.title, score, comment = '', source = 'manual', publishedAt = Date.now() }) {
  return { id: productId('grade'), assignmentTitle, score, comment, source, publishedAt };
}
