const API_ORIGIN = window.location.protocol === 'file:' || !['127.0.0.1:4173', 'localhost:4173'].includes(window.location.host)
  ? 'http://127.0.0.1:4173'
  : '';
const API_BASE = `${API_ORIGIN}/api/v1`;
const PRODUCT_AUTH_KEY = 'classhub_auth_session_v1';

let apiSession = loadApiSession();

function loadApiSession() {
  try {
    return JSON.parse(localStorage.getItem(PRODUCT_AUTH_KEY) || 'null');
  } catch (error) {
    return null;
  }
}

function saveApiSession(session) {
  apiSession = session;
  if (session) {
    localStorage.setItem(PRODUCT_AUTH_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(PRODUCT_AUTH_KEY);
  }
}

async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (apiSession?.accessToken) headers.Authorization = `Bearer ${apiSession.accessToken}`;

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || 'Request failed.';
    const error = new Error(message);
    error.status = response.status;
    error.code = payload?.error?.code;
    throw error;
  }
  return payload.data;
}

function roleEmail(currentRole) {
  if (currentRole === 'teacher') return 'teacher@classhub.com';
  if (currentRole === 'admin') return 'admin@classhub.com';
  return 'student@classhub.com';
}

const ProductStore = {
  getToken() {
    return apiSession?.accessToken || null;
  },

  async login({ email, password, role: loginRole }) {
    const session = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role: loginRole }),
    });
    saveApiSession(session);
    return session;
  },

  async ensureSession(currentRole) {
    if (apiSession?.accessToken && apiSession?.user?.role === currentRole) return apiSession;
    return this.login({ email: roleEmail(currentRole), password: '123456', role: currentRole });
  },

  syncAssignmentsLocally(assignments) {
    productState.assignments = assignments.map(item => ({
      id: item.id,
      courseId: item.courseId,
      title: item.title,
      description: item.description,
      status: item.status,
      dueAt: item.dueAt ? Date.parse(item.dueAt) : null,
      publishedAt: item.publishedAt ? Date.parse(item.publishedAt) : null,
    }));
    return productState.assignments;
  },

  syncSubmissionsLocally(submissions) {
    productState.submissions = submissions.map(item => {
      const assignment = productState.assignments.find(next => next.id === item.assignmentId);
      const studentNameMap = {
        user_student_001: '林小雨',
        user_student_002: '陈明',
      };
      return {
        id: item.id,
        assignmentId: item.assignmentId,
        studentId: item.studentId,
        studentName: item.studentName || studentNameMap[item.studentId] || item.studentId,
        assignmentTitle: assignment?.title || ASSIGNMENT.title,
        link: item.link,
        note: item.note,
        files: Array.isArray(item.files) ? item.files : [],
        version: item.version,
        status: item.status,
        submittedAt: item.submittedAt ? Date.parse(item.submittedAt) : Date.now(),
      };
    });
    return productState.submissions;
  },

  syncGradesLocally(grades) {
    productState.grades = grades.map(item => {
      const assignment = productState.assignments.find(next => next.id === item.assignmentId);
      return {
        id: item.id,
        assignmentId: item.assignmentId,
        submissionId: item.submissionId,
        assignmentTitle: assignment?.title || ASSIGNMENT.title,
        score: item.score,
        comment: item.comment,
        source: item.source,
        publishedAt: item.publishedAt ? Date.parse(item.publishedAt) : Date.now(),
      };
    });
    return productState.grades;
  },

  async listAssignments() {
    const assignments = await apiRequest('/assignments');
    this.syncAssignmentsLocally(assignments);
    return productState.assignments;
  },

  async listSubmissions(currentRole = role) {
    if (currentRole === 'student') {
      const submissions = await apiRequest('/me/submissions');
      this.syncSubmissionsLocally(submissions);
      return productState.submissions;
    }
    const assignments = productState.assignments.length ? productState.assignments : await this.listAssignments();
    const batches = await Promise.all(assignments.map(item => apiRequest(`/assignments/${item.id}/submissions`).catch(() => [])));
    this.syncSubmissionsLocally(batches.flat());
    return productState.submissions;
  },

  async listGrades(currentRole = role) {
    const grades = await apiRequest(currentRole === 'student' ? '/me/grades' : '/grades');
    this.syncGradesLocally(grades);
    return productState.grades;
  },

  async syncCoreData(currentRole = role) {
    try {
      await this.ensureSession(currentRole);
      await this.listAssignments();
      await this.listSubmissions(currentRole);
      await this.listGrades(currentRole);
      return { mode: 'api', assignments: productState.assignments, submissions: productState.submissions, grades: productState.grades };
    } catch (error) {
      return { mode: 'local', error, assignments: productState.assignments, submissions: productState.submissions, grades: productState.grades };
    }
  },

  publishAssignmentLocally(payload) {
    const newAssignment = {
      id: productId('assignment'),
      courseId: payload.courseId || 'course_001',
      title: payload.title,
      description: payload.description || '',
      status: payload.status || 'published',
      dueAt: new Date(payload.dueAt || Date.now() + 7 * 864e5).getTime(),
      publishedAt: Date.now(),
    };
    productState.assignments.unshift(newAssignment);
    productState.publishedAssignments += 1;
    return newAssignment;
  },

  async publishAssignment(payload) {
    try {
      await this.ensureSession(role === 'student' ? 'teacher' : role);
      const assignment = await apiRequest('/assignments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      this.syncAssignmentsLocally([assignment, ...productState.assignments]);
      productState.publishedAssignments += 1;
      return { assignment, mode: 'api' };
    } catch (error) {
      const localAssignment = this.publishAssignmentLocally(payload);
      return { assignment: localAssignment, mode: 'local', error };
    }
  },

  getLatestSubmission() {
    return productState.submissions[0] || null;
  },

  addSubmissionLocally(submission) {
    productState.submissions.unshift(submission);
    return submission;
  },

  async addSubmission(submission) {
    try {
      await this.ensureSession('student');
      const assignments = await apiRequest('/assignments');
      const assignmentId = assignments[0]?.id || 'assignment_001';
      const apiSubmission = await apiRequest(`/assignments/${assignmentId}/submissions`, {
        method: 'POST',
        body: JSON.stringify({ link: submission.link, note: submission.note, files: submission.files || [] }),
      });
      const mergedSubmission = {
        ...submission,
        id: apiSubmission.id || submission.id,
        assignmentId: apiSubmission.assignmentId || assignmentId || submission.assignmentId,
        studentId: apiSubmission.studentId || submission.studentId,
        studentName: apiSubmission.studentName || submission.studentName,
        assignmentTitle: assignments.find(item => item.id === (apiSubmission.assignmentId || assignmentId))?.title || submission.assignmentTitle,
        version: apiSubmission.version || submission.version,
        status: apiSubmission.status || submission.status,
        files: Array.isArray(apiSubmission.files) ? apiSubmission.files : (submission.files || []),
        submittedAt: apiSubmission.submittedAt ? Date.parse(apiSubmission.submittedAt) : submission.submittedAt,
      };
      this.addSubmissionLocally(mergedSubmission);
      return { submission: mergedSubmission, mode: 'api' };
    } catch (error) {
      this.addSubmissionLocally(submission);
      return { submission, mode: 'local', error };
    }
  },

  markVisibleNotificationsReadLocally(currentRole) {
    productState.notifications.forEach(item => {
      if (item.role === currentRole || item.role === 'all') item.read = true;
    });
  },

  async markVisibleNotificationsRead(currentRole) {
    try {
      await this.ensureSession(currentRole);
      const result = await apiRequest('/notifications/mark-all-read', { method: 'POST' });
      this.markVisibleNotificationsReadLocally(currentRole);
      return { updated: result.updated || 0, mode: 'api' };
    } catch (error) {
      this.markVisibleNotificationsReadLocally(currentRole);
      return { updated: 0, mode: 'local', error };
    }
  },

  getFirstUnreadNotification(currentRole) {
    return productState.notifications.find(notice => (notice.role === currentRole || notice.role === 'all') && !notice.read) || null;
  },

  syncNotificationsLocally(notifications) {
    const localOnly = productState.notifications.filter(item => !String(item.id || '').startsWith('notice_'));
    productState.notifications = [
      ...notifications.map(item => ({
        id: item.id,
        role: item.role,
        title: item.title,
        body: item.body,
        read: item.read,
        createdAt: item.createdAt ? Date.parse(item.createdAt) : Date.now(),
      })),
      ...localOnly,
    ];
    return productState.notifications;
  },

  async listNotifications(currentRole) {
    try {
      await this.ensureSession(currentRole);
      const notifications = await apiRequest('/notifications');
      this.syncNotificationsLocally(notifications);
      return { notifications: productState.notifications, mode: 'api' };
    } catch (error) {
      return { notifications: productState.notifications, mode: 'local', error };
    }
  },

  async markNotificationRead(notification, currentRole) {
    if (!notification) return { notification: null, mode: 'local' };
    try {
      await this.ensureSession(currentRole);
      const apiNotification = notification.id?.startsWith('notice_')
        ? await apiRequest(`/notifications/${notification.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ read: true }),
        })
        : null;
      notification.read = true;
      return { notification: apiNotification || notification, mode: apiNotification ? 'api' : 'local' };
    } catch (error) {
      notification.read = true;
      return { notification, mode: 'local', error };
    }
  },

  async addPeerReview(peerReview) {
    try {
      await this.ensureSession(role);
      const assignments = productState.assignments.length
        ? productState.assignments
        : await this.listAssignments();
      const assignmentId = assignments[0]?.id || 'assignment_001';
      const apiReview = await apiRequest(`/assignments/${assignmentId}/peer-reviews`, {
        method: 'POST',
        body: JSON.stringify({
          revieweeId: peerReview.revieweeId || 'user_student_002',
          score: peerReview.score,
          comment: peerReview.comment,
          status: peerReview.status || 'submitted',
        }),
      });
      const merged = {
        ...peerReview,
        id: apiReview.id || peerReview.id,
        revieweeName: apiReview.revieweeName || peerReview.revieweeName,
        status: apiReview.status || peerReview.status,
        createdAt: apiReview.createdAt ? Date.parse(apiReview.createdAt) : peerReview.submittedAt,
      };
      productState.peerReviews.unshift(merged);
      return { review: merged, mode: 'api' };
    } catch (error) {
      productState.peerReviews.unshift(peerReview);
      return { review: peerReview, mode: 'local', error };
    }
  },

  async publishPeerAssignments(submissions) {
    const items = (submissions || productState.submissions || []).filter(item => item.assignmentId);
    try {
      await this.ensureSession('teacher');
      const assignments = await Promise.all(items.map(item => {
        const revieweeId = item.studentId || 'user_student_002';
        const reviewerId = revieweeId === 'user_student_001' ? 'user_student_002' : 'user_student_001';
        return apiRequest('/peer-assignments', {
          method: 'POST',
          body: JSON.stringify({
            assignmentId: item.assignmentId,
            reviewerId,
            revieweeId,
          }),
        });
      }));
      return { assignments, mode: 'api' };
    } catch (error) {
      return { assignments: [], mode: 'local', error };
    }
  },

  async listPeerReviews() {
    try {
      await this.ensureSession(role);
      const reviews = await apiRequest('/me/peer-reviews');
      productState.peerReviews = reviews.map(r => {
        const assignment = productState.assignments.find(a => a.id === r.assignmentId);
        return {
          id: r.id,
          assignmentTitle: assignment?.title || '课程作业',
          revieweeName: r.revieweeName,
          reviewerId: r.reviewerId,
          revieweeId: r.revieweeId,
          score: r.score,
          comment: r.comment,
          status: r.status,
          submittedAt: r.createdAt ? Date.parse(r.createdAt) : Date.now(),
        };
      });
      return { reviews: productState.peerReviews, mode: 'api' };
    } catch (error) {
      return { reviews: productState.peerReviews, mode: 'local', error };
    }
  },

  async addAiSuggestion(submissionIdOrObj, rubric) {
    if (typeof submissionIdOrObj === 'object') {
      // Legacy call: addAiSuggestion({suggestedScore, assignmentTitle, ...})
      productState.aiSuggestions.unshift(submissionIdOrObj);
      return { suggestion: submissionIdOrObj, mode: 'local' };
    }
    try {
      await this.ensureSession('teacher');
      const result = await apiRequest(`/submissions/${submissionIdOrObj}/ai-suggestions`, {
        method: 'POST',
        body: JSON.stringify({ rubric }),
      });
      const mapped = {
        id: result.id,
        submissionId: result.submissionId,
        assignmentId: result.assignmentId,
        assignmentTitle: result.assignmentTitle,
        suggestedScore: result.suggestedScore,
        comment: result.comment,
        rubric: result.rubric,
        createdAt: Date.parse(result.createdAt),
      };
      productState.aiSuggestions.unshift(mapped);
      return { suggestion: mapped, mode: 'api' };
    } catch (error) {
      console.warn('addAiSuggestion API failed', error);
      return { suggestion: null, mode: 'local', error };
    }
  },

  getLatestAiSuggestion() {
    return productState.aiSuggestions[0] || null;
  },

  addGradeLocally(grade) {
    productState.grades.unshift(grade);
    return grade;
  },

  async addGrade(grade) {
    try {
      await this.ensureSession('teacher');
      const submissionId = grade.submissionId || 'latest';
      const apiGrade = await apiRequest(`/submissions/${submissionId}/grade`, {
        method: 'POST',
        body: JSON.stringify({
          score: grade.score,
          comment: grade.comment,
          source: grade.source,
        }),
      });
      const mergedGrade = {
        ...grade,
        id: apiGrade.id || grade.id,
        assignmentId: apiGrade.assignmentId || grade.assignmentId,
        submissionId: apiGrade.submissionId || grade.submissionId,
        studentId: apiGrade.studentId || grade.studentId,
        score: apiGrade.score ?? grade.score,
        source: apiGrade.source || grade.source,
        publishedAt: apiGrade.publishedAt ? Date.parse(apiGrade.publishedAt) : grade.publishedAt,
      };
      this.addGradeLocally(mergedGrade);
      return { grade: mergedGrade, mode: 'api' };
    } catch (error) {
      this.addGradeLocally(grade);
      return { grade, mode: 'local', error };
    }
  },

  async listAuditLogs() {
    try {
      await this.ensureSession('admin');
      const logs = await apiRequest('/audit-logs');
      productState.audit = logs.map(item => ({
        id: item.id,
        actor: item.actorName,
        action: item.action,
        target: item.targetText,
        createdAt: item.createdAt ? Date.parse(item.createdAt) : Date.now(),
      }));
      return { logs: productState.audit, mode: 'api' };
    } catch (error) {
      return { logs: productState.audit, mode: 'local', error };
    }
  },

  async fetchTeacherAnalytics(courseId) {
    try {
      await this.ensureSession('teacher');
      const query = courseId ? `?courseId=${encodeURIComponent(courseId)}` : '';
      const result = await apiRequest(`/analytics/teacher${query}`);
      productState.teacherAnalytics = result;
      return { data: result, mode: 'api' };
    } catch (error) {
      return { data: null, mode: 'local', error };
    }
  },

  async fetchStudentAnalytics() {
    try {
      await this.ensureSession('student');
      const result = await apiRequest('/analytics/student');
      productState.studentAnalytics = result;
      return { data: result, mode: 'api' };
    } catch (error) {
      return { data: null, mode: 'local', error };
    }
  },

  async fetchAdminAnalytics() {
    try {
      await this.ensureSession('admin');
      const result = await apiRequest('/analytics/admin');
      productState.adminAnalytics = result;
      return { data: result, mode: 'api' };
    } catch (error) {
      return { data: null, mode: 'local', error };
    }
  },

  async fetchAssignmentScoreDistribution(assignmentId) {
    try {
      await this.ensureSession('teacher');
      const result = await apiRequest(`/analytics/assignment/${assignmentId}`);
      productState.assignmentAnalytics = productState.assignmentAnalytics || {};
      productState.assignmentAnalytics[assignmentId] = result;
      return { data: result, mode: 'api' };
    } catch (error) {
      return { data: null, mode: 'local', error };
    }
  },
};
