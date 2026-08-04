// Business actions extracted from app.js: assignment, submission, notifications, grading, AI, and platform operations.
    function carouselSubmission(studentName, link, note) {
      document.querySelectorAll('[data-grading-card]').forEach(el => el.style.outline = '');
      const card = document.querySelector(`[data-grading-student="${studentName}"]`);
      if (card) card.style.outline = '2px solid #2979FF';
      const material = document.getElementById('submissionMaterialContent');
      if (material) material.innerHTML = `学生：${studentName}<br/>文档链接：${link}<br/>说明：${note}`;
      const panel = document.getElementById('submissionReviewPanel');
      if (panel) {
        const h3 = panel.querySelector('h3');
        if (h3) h3.textContent = `${studentName} · 软件工程需求分析报告`;
        panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    function publishAssignment() {
      if (!validateAssignmentForm()) { toast('请先补全作业信息'); return; }
      withButtonLoading('publishSubmit', '发布中...', () => syncAssignmentToStudents());
    }
    function previewAssignment() {
      if (!validateAssignmentForm()) { toast('请先补全作业信息，再核对发布内容', 'error'); return; }
      const preview = document.getElementById('assignmentPreviewCard');
      if (preview) preview.classList.add('card-blue');
      toast('已完成发布内容检查，学生收到的作业信息可核对', 'success');
    }
    function saveAssignmentDraft() {
      if (!validateAssignmentForm()) { toast('请先补全作业信息，再保存草稿', 'error'); return; }
      toast('草稿已保存到草稿箱', 'success');
    }
    function scheduleAssignmentPublish() {
      if (!validateAssignmentForm()) { toast('请先补全作业信息，再设置定时发布', 'error'); return; }
      toast('已设置定时发布：今晚 20:00', 'success');
    }
    async function syncAssignmentToStudents() {
      const title = document.getElementById('assignmentTitle')?.value?.trim() || '新作业';
      const description = document.getElementById('assignmentDescription')?.value?.trim() || '课程作业说明';
      const deadline = document.getElementById('assignmentDeadline')?.value || '2026-06-30T23:59';
      const result = await ProductStore.publishAssignment({
        courseId: 'course_001',
        title,
        description,
        dueAt: new Date(deadline).toISOString(),
        status: 'published',
      });
      addProductNotification('student', '新作业已发布', '老师发布了新的课程作业，请查看要求并按时提交。');
      addProductAudit('发布作业', title);
      saveProductState();
      renderPages();
      toast(result.mode === 'api' ? '已通过后端 API 发布并同步到学生端' : '后端暂不可用，已保存到本地演示状态', result.mode === 'api' ? 'success' : 'warning');
    }
    function validateSubmissionForm() {
      const form = document.getElementById('submissionForm');
      if (form) clearFieldErrors(form);
      const link = document.getElementById('submissionLink')?.value.trim() || '';
      const note = document.getElementById('submissionNote')?.value.trim() || '';
      const filesLen = (window.__uploadedFiles || []).length;
      let ok = true;
      if (!link && !note && !filesLen) {
        setFieldError('submissionLink', '文档链接、提交说明、附件至少提供一项');
        setFieldError('submissionNote', '文档链接、提交说明、附件至少提供一项');
        ok = false;
      }
      if (link && !/^https?:\/\/.+/.test(link)) { setFieldError('submissionLink', '链接需要以 http:// 或 https:// 开头'); ok = false; }
      return ok;
    }
    async function uploadSubmissionFiles() {
      const input = document.getElementById('submissionFiles');
      if (!input || !input.files.length) return;
      const listEl = document.getElementById('uploadedFilesList');
      if (listEl) listEl.innerHTML = '<span style="color:#2979FF">上传中...</span>';
      const formData = new FormData();
      for (let i = 0; i < input.files.length; i++) formData.append('file', input.files[i]);
      try {
        const token = ProductStore.getToken ? ProductStore.getToken() : localStorage.getItem('classhub_token');
        const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
        const resp = await fetch('/api/v1/upload', { method: 'POST', headers, body: formData });
        const result = await resp.json();
        const uploadedFiles = result.data?.files || result.files;
        if (!resp.ok || !uploadedFiles) {
          if (listEl) listEl.innerHTML = `<span style="color:#E53935">上传失败：${result.error?.message || '未知错误'}</span>`;
          return;
        }
        window.__uploadedFiles = (window.__uploadedFiles || []).concat(uploadedFiles);
        renderUploadedFilesList();
        if (listEl) toast(`已上传 ${uploadedFiles.length} 个文件`, 'success');
        input.value = '';
      } catch (err) {
        if (listEl) listEl.innerHTML = `<span style="color:#E53935">上传失败：${err.message}</span>`;
      }
    }
    function renderUploadedFilesList() {
      const listEl = document.getElementById('uploadedFilesList');
      if (!listEl) return;
      const files = window.__uploadedFiles || [];
      if (!files.length) { listEl.innerHTML = ''; return; }
      listEl.innerHTML = files.map((f, i) => `<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #eee"><a href="${f.url}" target="_blank" style="color:#2979FF">${escapeHtml(f.name)}</a><span style="color:#999;font-size:12px">${Math.round(f.size/1024)}KB</span><button class="btn btn-ghost" style="padding:2px 8px;font-size:12px" onclick="removeUploadedFile(${i})">移除</button></div>`).join('');
    }
    function removeUploadedFile(index) {
      window.__uploadedFiles = (window.__uploadedFiles || []).filter((_, i) => i !== index);
      renderUploadedFilesList();
    }
    function createAutoAiSuggestionForSubmission(submission) {
      if (!submission || productState.aiSuggestions.some(item => item.submissionId === submission.id)) return null;
      const noteText = `${submission.note || ''} ${submission.link || ''}`.trim();
      const hasFiles = Array.isArray(submission.files) && submission.files.length > 0;
      let suggestedScore = 88;
      if (!hasFiles && !submission.link) suggestedScore -= 8;
      if (noteText.length < 12) suggestedScore -= 4;
      suggestedScore = Math.max(60, Math.min(96, suggestedScore));
      const suggestion = createAiSuggestion({
        assignmentId: submission.assignmentId,
        submissionId: submission.id,
        assignmentTitle: submission.assignmentTitle || ASSIGNMENT.title,
        suggestedScore,
        rubric: { completeness: 40, usability: 35, visual: 25 },
        comment: 'AI 初评建议：作业已提交，系统根据提交材料完整性、链接/附件和说明内容生成初评，等待老师确认后发布。',
        createdAt: Date.now(),
      });
      ProductStore.addAiSuggestion(suggestion);
      return suggestion;
    }
    async function submitAssignment() {
      if (!validateSubmissionForm()) { toast('请先修正提交信息'); return; }
      const previous = ProductStore.getLatestSubmission();
      const nextVersion = previous ? previous.version + 1 : 1;
      const files = (window.__uploadedFiles || []).map(f => ({
        url: f.url,
        name: f.name || (f.url || '').split('/').pop(),
        size: f.size || 0,
      }));
      const result = await ProductStore.addSubmission(createSubmission({
        link: document.getElementById('submissionLink')?.value.trim() || '',
        note: document.getElementById('submissionNote')?.value.trim() || '',
        version: nextVersion,
        files,
      }));
      window.__uploadedFiles = [];
      renderUploadedFilesList();
      const aiSuggestion = createAutoAiSuggestionForSubmission(result.submission);
      addProductNotification('teacher', '收到新的作业提交', `林小雨提交了需求分析报告 v${result.submission.version}。`);
      if (aiSuggestion) addProductNotification('teacher', 'AI 初评建议已生成', `${result.submission.assignmentTitle || ASSIGNMENT.title} 建议分：${aiSuggestion.suggestedScore}，请进入 AI 辅助批改确认。`);
      addProductAudit('提交作业', `需求分析报告 v${result.submission.version}`);
      if (aiSuggestion) addProductAudit('AI 自动初评', `${result.submission.assignmentTitle || ASSIGNMENT.title} · ${aiSuggestion.suggestedScore} 分`);
      saveProductState();
      toast(result.mode === 'api' ? '已通过后端 API 提交作业' : '后端暂不可用，已保存到本地演示状态', result.mode === 'api' ? 'success' : 'warning');
      viewSubmissionReceipt();
    }
    function viewSubmissionReceipt() {
      toast('已打开提交成功回执', 'success');
    }
    function editSubmittedWork() {
      toast('已进入可修改提交模式', 'info');
    }
    function downloadSubmissionReceipt() {
      toast('提交凭证已下载', 'success');
    }
    function confirmSubmissionNotification() {
      toast('已确认收到提交通知', 'success');
    }
    function toast(msg, type = 'info') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = `toast ${type}`;
      window.requestAnimationFrame(() => el.classList.add('show'));
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
    }
    function openConfirmDialog(options) {
      const modal = document.getElementById('confirmModal');
      const dialog = document.getElementById('confirmDialog');
      const tone = options.tone || 'warning';
      pendingConfirmAction = options.onConfirm || null;
      document.getElementById('confirmTitle').textContent = options.title || '确认操作';
      document.getElementById('confirmDesc').textContent = options.desc || '请确认是否继续。';
      document.getElementById('confirmAction').textContent = options.confirmText || '确认';
      document.getElementById('confirmAction').className = tone === 'danger' ? 'btn btn-danger' : 'btn btn-primary';
      document.getElementById('confirmTone').textContent = tone === 'danger' ? '危险操作' : '确认操作';
      dialog.classList.toggle('danger', tone === 'danger');
      modal.classList.add('show');
    }
    function closeConfirmDialog() {
      pendingConfirmAction = null;
      document.getElementById('confirmModal').classList.remove('show');
    }
    function confirmDialogAction() {
      const action = pendingConfirmAction;
      closeConfirmDialog();
      if (typeof action === 'function') action();
    }
    function confirmPublishGrade() {
      openConfirmDialog({ title: '确认发布成绩吗？', desc: '发布后学生将立即看到成绩和评语。', confirmText: '发布成绩', onConfirm: publishGrade });
    }
    function confirmRemoveMember() {
      toast('移出课程需要二次确认', 'warning');
      openConfirmDialog({ title: '确认移出课程成员吗？', desc: '移出后该成员将无法继续访问课程内容。', confirmText: '移出成员', tone: 'danger', onConfirm: () => toast('成员已移出课程', 'success') });
    }
    function confirmArchiveAssignment() {
      openConfirmDialog({ title: '确认归档作业吗？', desc: '归档后作业默认只读，不再允许新提交。', confirmText: '归档作业', tone: 'danger', onConfirm: () => toast('作业已归档', 'success') });
    }
    function confirmMarkAllRead() {
      openConfirmDialog({ title: '确认全部标为已读吗？', desc: '所有未读通知会变为已读状态，后续只保留历史记录。', confirmText: '全部标为已读', onConfirm: async () => {
        const result = await ProductStore.markVisibleNotificationsRead(role);
        saveProductState();
        renderPages();
        go('notifications');
        toast(result.mode === 'api' ? '已通过后端 API 全部标记为已读' : '后端暂不可用，已在本地标记为已读', result.mode === 'api' ? 'success' : 'warning');
      } });
    }
    function confirmLogout() {
      openConfirmDialog({ title: '确认退出登录吗？', desc: '退出后将返回登录页，当前未保存的页面状态可能丢失。', confirmText: '退出登录', tone: 'warning', onConfirm: showLogin });
    }
    function filterNotifications(type) {
      document.querySelectorAll('[data-notification-type]').forEach(item => {
        const matchesType = type === 'all' || type === 'unread' || item.dataset.notificationType === type;
        const matchesUnread = type !== 'unread' || item.dataset.notificationRead === 'false';
        item.style.display = matchesType && matchesUnread ? '' : 'none';
      });
      toast(`已筛选通知：${type}`, 'info');
    }
    async function markNotificationRead() {
      const item = ProductStore.getFirstUnreadNotification(role);
      if (item) {
        const result = await ProductStore.markNotificationRead(item, role);
        saveProductState();
        renderPages();
        go('notifications');
        toast(result.mode === 'api' ? '已通过后端 API 标记为已读' : '已在本地标记为已读', result.mode === 'api' ? 'success' : 'warning');
        return;
      }
      toast('通知已标记为已读', 'success');
    }
    async function jumpFromNotification(target, notificationId) {
      if (notificationId) {
        const item = productState.notifications.find(n => n.id === notificationId);
        if (item && !item.read) {
          const result = await ProductStore.markNotificationRead(item, role);
          saveProductState();
          // Update DOM attributes
          const domEl = document.querySelector(`[data-notification-id="${notificationId}"]`);
          if (domEl) {
            domEl.setAttribute('data-notification-read', 'true');
            const badge = domEl.querySelector('.badge');
            if (badge) {
              badge.classList.replace('warning', 'success');
              badge.textContent = '已读';
            }
          }
          if (typeof updateProductStateBadges === 'function') updateProductStateBadges();
        }
      }
      go(target);
    }
    async function syncNotificationCenter() {
      const result = await ProductStore.listNotifications(role);
      saveProductState();
      renderPages();
      go('notifications');
      toast(result.mode === 'api' ? '已通过后端 API 同步通知中心' : '后端暂不可用，已显示本地通知', result.mode === 'api' ? 'success' : 'warning');
    }
    function openMySubmissionReceipt() {
      toast('已打开该提交回执', 'success');
      go('submit');
    }
    function openMySubmissionFeedback() {
      toast('已打开该提交的成绩反馈', 'success');
      go('feedback');
    }
    function requestMySubmissionReview() {
      toast('该提交已进入复核流程', 'warning');
    }
    function compareMySubmissionVersions() {
      toast('已打开版本对比视图', 'info');
    }
    function openStudentLearningProfile() {
      toast('已打开学生学习档案', 'success');
    }
    function exportStudentLearningProfile() {
      toast('学生学习档案已导出', 'success');
    }
    function sendStudentPersonalReminder() {
      toast('已发送个性化提醒', 'success');
    }
    function createStudentFollowUpPlan() {
      toast('已生成老师跟进计划', 'success');
    }
    function openCourseAnalytics() {
      toast('已打开课程数据分析看板', 'success');
    }
    function exportCourseAnalytics() {
      toast('课程分析报表已导出', 'success');
    }
    function remindRiskStudents() {
      toast('已提醒风险学生', 'warning');
    }
    function assignPendingGrading() {
      toast('待评分任务已分配给助教', 'success');
    }
    function askTeacherQuestion() {
      toast('已打开反馈追问输入框，老师会收到站内消息', 'success');
    }
    function requestGradeReview() {
      openConfirmDialog({ title: '确认申请复核吗？', desc: '申请复核后老师会重新查看 Rubric 分项与原提交内容。', confirmText: '申请复核', onConfirm: () => toast('复核申请已提交', 'success') });
    }
    function viewRubricExplanation() {
      toast('评分说明：需求完整性、流程清晰度、表达规范性三项合计 100 分', 'info');
    }
    function submitFeedbackQuestion() {
      toast('追问已发送给老师', 'success');
    }
    function replyFeedbackQuestion() {
      toast('老师回复已同步给学生', 'success');
    }
    function resolveFeedbackQuestion() {
      toast('追问已标记为已解决', 'success');
    }
    function syncFeedbackQuestionNotification() {
      toast('追问通知已同步到双方通知中心', 'success');
    }

// Peer review, AI grading, grading, admin, and announcement actions.
    async function submitPeerReview() {
      const current = peerReviewSubmissionPool()[0];
      const completeness = Number(document.getElementById('peerScoreCompleteness')?.value || 0);
      const usability = Number(document.getElementById('peerScoreUsability')?.value || 0);
      const visual = Number(document.getElementById('peerScoreVisual')?.value || 0);
      const total = Math.max(0, Math.min(100, completeness + usability + visual));
      if (!current) { toast('暂无可提交的互评作品', 'warning'); return; }
      if (!total) { toast('请先填写互评分数', 'warning'); return; }
      const comment = document.getElementById('peerReviewComment')?.value?.trim() || '已完成互评。';
      const result = await ProductStore.addPeerReview(createPeerReview({
        assignmentTitle: current.assignmentTitle || ASSIGNMENT.title,
        revieweeName: current.studentName || current.studentId || '学生',
        revieweeId: current.studentId || 'user_student_002',
        score: total,
        comment,
      }));
      addProductNotification('teacher', '学生已提交互评', `${current.assignmentTitle || ASSIGNMENT.title} 互评已提交：${total} 分。`);
      addProductAudit('提交互评', `${current.assignmentTitle || ASSIGNMENT.title} · ${total} 分`);
      saveProductState();
      renderPages();
      go('peerReview');
      toast(result.mode === 'api' ? '已通过后端 API 提交互评' : '后端暂不可用，已保存到本地', result.mode === 'api' ? 'success' : 'warning');
    }
    function savePeerReviewDraft() {
      toast('互评草稿已保存，截止前仍可修改');
    }
    function openPeerSubmission(url) {
      if (url && url !== '#') {
        window.open(url, '_blank');
        toast('已打开被评作品链接', 'success');
        return;
      }
      toast('暂无可打开的被评作品链接');
    }
    function flagPeerReviewIssue() {
      toast('已标记该互评为需老师复核', 'warning');
    }
    async function publishPeerAssignments() {
      const submissions = [...productState.submissions];
      if (!submissions.length) {
        toast('暂无可发布的互评任务，请等学生先提交作业', 'warning');
        return;
      }
      const result = await ProductStore.publishPeerAssignments(submissions);
      addProductNotification('student', '互评任务已发布', '老师已发布互评任务，请到互评中心查看被分配的作品。');
      addProductAudit('发布互评任务', `共 ${submissions.length} 份提交`);
      saveProductState();
      renderPages();
      toast(result.mode === 'api'
        ? `已发布 ${result.assignments.length} 个互评任务，学生通知中心可见`
        : '后端暂不可用，已在本地生成学生互评通知',
        result.mode === 'api' ? 'success' : 'warning');
    }
    async function runAiGrading() {
      const submissionId = window._gradingTargetSubmissionId;
      if (!submissionId) { toast('请先在评分页选择一份提交再使用 AI 批改', 'warning'); return; }
      const completeness = parseInt(document.getElementById('rubricCompleteness')?.value || 40, 10);
      const usability = parseInt(document.getElementById('rubricUsability')?.value || 35, 10);
      const visual = parseInt(document.getElementById('rubricVisual')?.value || 25, 10);
      const rubric = { completeness, usability, visual };
      const result = await ProductStore.addAiSuggestion(submissionId, rubric);
      if (result.mode === 'api' && result.suggestion) {
        const s = result.suggestion;
        const statNumbers = document.querySelectorAll('#aiGrading .card .stat-number');
        if (statNumbers[0]) statNumbers[0].textContent = s.suggestedScore;
        if (statNumbers[1]) statNumbers[1].textContent = '3';
        saveProductState();
        renderPages();
        toast(`AI 初评已生成：建议 ${s.suggestedScore} 分，等待老师确认`, 'success');
      } else {
        toast('AI 初评请求失败，请检查网络连接后重试', 'error');
      }
    }
    function applyAiSuggestion() {
      const latest = productState.aiSuggestions.find(item => item.id === window._activeAiSuggestionId)
        || productState.aiSuggestions.find(item => item.submissionId === window._gradingTargetSubmissionId)
        || ProductStore.getLatestAiSuggestion();
      if (currentPage === 'aiGrading' && latest?.id) {
        enterAiSuggestionGrading(latest.id);
        return;
      }
      const completenessEl = document.getElementById('rubricCompleteness');
      const usabilityEl = document.getElementById('rubricUsability');
      const visualEl = document.getElementById('rubricVisual');
      const comment = document.getElementById('teacherComment');
      if (latest && latest.rubric) {
        if (completenessEl) completenessEl.value = Math.round(latest.rubric.completeness * (latest.suggestedScore / 100));
        if (usabilityEl) usabilityEl.value = Math.round(latest.rubric.usability * (latest.suggestedScore / 100));
        if (visualEl) visualEl.value = Math.round(latest.rubric.visual * (latest.suggestedScore / 100));
      } else {
        if (completenessEl) completenessEl.value = 34;
        if (usabilityEl) usabilityEl.value = 31;
        if (visualEl) visualEl.value = 23;
      }
      if (comment) comment.value = latest?.comment || 'AI 建议：报告结构完整，需求边界较清晰；建议补充异常场景、验收标准和数据字段说明。老师已确认后发布。';
      const suggestedScore = document.getElementById('rubricTotal') ? updateRubricTotal() : (latest?.suggestedScore || 88);
      ProductStore.addAiSuggestion(createAiSuggestion({ suggestedScore }));
      addProductAudit('采纳 AI 建议', latest?.assignmentTitle || '需求分析报告');
      saveProductState();
      renderPages();
      toast('已采纳 AI 建议并写入 Rubric 评分区', 'success');
    }
    function rejectAiSuggestion() {
      toast('已保留人工评分，AI 建议仅作为参考');
    }
    async function publishAiConfirmedGrade() {
      const suggestion = productState.aiSuggestions.find(item => item.id === window._pendingAiGradeSuggestionId) || ProductStore.getLatestAiSuggestion();
      const total = document.getElementById('rubricTotal') ? updateRubricTotal() : (suggestion?.suggestedScore || 88);
      const submissionId = suggestion?.submissionId || window._gradingTargetSubmissionId;
      const submission = productState.submissions.find(item => item.id === submissionId);
      const result = await ProductStore.addGrade(createGrade({
        assignmentId: submission?.assignmentId || suggestion?.assignmentId,
        submissionId,
        assignmentTitle: submission?.assignmentTitle || suggestion?.assignmentTitle || ASSIGNMENT.title,
        score: total,
        comment: document.getElementById('teacherComment')?.value || 'AI 初评建议已由老师确认，建议继续补充异常场景、验收标准和关键字段说明。',
        source: 'ai-confirmed',
      }));
      addProductNotification('student', '成绩已发布', `需求分析报告成绩已发布：${total} 分。`);
      addProductAudit('AI 建议确认发布', `需求分析报告 · ${total} 分`);
      saveProductState();
      renderPages();
      toast(result.mode === 'api' ? `已通过后端 API 发布成绩：${total} 分` : `后端暂不可用，已在本地发布成绩：${total} 分`, result.mode === 'api' ? 'success' : 'warning');
    }
    function askCourseBot() {
      const input = document.getElementById('botQuestionInput');
      const answer = document.getElementById('botAnswer');
      const question = input?.value?.trim() || '这次作业需要重点补哪些内容？';
      if (answer) {
        answer.innerHTML = `<strong>答疑机器人：</strong>关于“${question}”，本次《需求分析报告》优先看 3 点：需求范围是否完整、业务流程是否清楚、验收标准是否可执行。依据来自作业要求和 Rubric。若你要确认自己的具体扣分，请转老师处理。`;
      }
      toast('机器人已根据作业要求和 Rubric 生成回答', 'success');
    }
    function escalateBotQuestion() {
      toast('该问题已转给老师确认，并同步到通知中心', 'warning');
    }
    function saveBotAnswerToFaq() {
      toast('已沉淀为课程高频问题，老师端可转为公告');
    }

    function updateRubricTotal() {
      const completeness = Number(document.getElementById('rubricCompleteness')?.value || 0);
      const usability = Number(document.getElementById('rubricUsability')?.value || 0);
      const visual = Number(document.getElementById('rubricVisual')?.value || 0);
      const total = Math.max(0, Math.min(100, completeness + usability + visual));
      const totalEl = document.getElementById('rubricTotal');
      if (totalEl) totalEl.textContent = `${total} / 100`;
      return total;
    }
    function splitAiScoreToRubric(suggestion) {
      const total = Math.max(0, Math.min(100, Number(suggestion?.suggestedScore || 88)));
      const maxScores = [40, 35, 25];
      const weights = suggestion?.rubric
        ? [Number(suggestion.rubric.completeness) || 40, Number(suggestion.rubric.usability) || 35, Number(suggestion.rubric.visual) || 25]
        : maxScores;
      const weightTotal = weights.reduce((sum, item) => sum + item, 0) || 100;
      let completeness = Math.min(maxScores[0], Math.round(total * weights[0] / weightTotal));
      let usability = Math.min(maxScores[1], Math.round(total * weights[1] / weightTotal));
      let visual = Math.min(maxScores[2], Math.max(0, total - completeness - usability));
      let diff = total - completeness - usability - visual;
      if (diff > 0) {
        const addToVisual = Math.min(diff, maxScores[2] - visual);
        visual += addToVisual;
        diff -= addToVisual;
      }
      if (diff > 0) {
        const addToUsability = Math.min(diff, maxScores[1] - usability);
        usability += addToUsability;
        diff -= addToUsability;
      }
      if (diff > 0) completeness = Math.min(maxScores[0], completeness + diff);
      return { completeness, usability, visual };
    }
    function fillRubricFromAiSuggestion(suggestion) {
      if (!suggestion) return false;
      const scores = splitAiScoreToRubric(suggestion);
      const completenessEl = document.getElementById('rubricCompleteness');
      const usabilityEl = document.getElementById('rubricUsability');
      const visualEl = document.getElementById('rubricVisual');
      if (completenessEl) completenessEl.value = scores.completeness;
      if (usabilityEl) usabilityEl.value = scores.usability;
      if (visualEl) visualEl.value = scores.visual;
      const comment = document.getElementById('teacherComment');
      if (comment && suggestion.comment) comment.value = suggestion.comment;
      updateRubricTotal();
      return !!(completenessEl || usabilityEl || visualEl);
    }
    function applyPendingAiGradeSuggestion() {
      const suggestionId = window._pendingAiGradeSuggestionId;
      if (!suggestionId || currentPage !== 'grade') return;
      const suggestion = productState.aiSuggestions.find(item => item.id === suggestionId);
      if (!suggestion) return;
      const submissionId = suggestion.submissionId || productState.submissions[0]?.id;
      if (submissionId) {
        loadSubmissionForGrading(submissionId);
      }
      fillRubricFromAiSuggestion(suggestion);
      const panel = document.getElementById('submissionReviewPanel');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function enterAiSuggestionGrading(suggestionId) {
      window._pendingAiGradeSuggestionId = suggestionId;
      window._activeAiSuggestionId = suggestionId;
      go('grade');
      setTimeout(applyPendingAiGradeSuggestion, 80);
      setTimeout(applyPendingAiGradeSuggestion, 500);
    }
    function enterAiGradingForSubmission(submissionId) {
      window._gradingTargetSubmissionId = submissionId;
      const suggestion = productState.aiSuggestions.find(item => item.submissionId === submissionId);
      if (suggestion) window._activeAiSuggestionId = suggestion.id;
      go('aiGrading');
    }
    function applyCommentTemplate(template) {
      const comment = document.getElementById('teacherComment');
      if (comment) comment.value = template;
      toast('已套用评语模板');
    }
    function saveGradeDraft() {
      const total = updateRubricTotal();
      toast(`评分草稿已保存：${total} 分，暂不通知学生`);
    }
    function openSubmissionDetail(submissionId) {
      const s = productState.submissions.find(item => item.id === submissionId);
      if (!s) { toast('未找到该提交记录'); return; }
      const panel = document.getElementById('submissionReviewPanel');
      if (!panel) return;
      panel.outerHTML = renderSubmissionReviewPanel(s);
      window._gradingTargetSubmissionId = submissionId;
    }
    function loadSubmissionForGrading(submissionId) {
      const s = productState.submissions.find(item => item.id === submissionId);
      if (!s) { toast('未找到该提交记录'); return; }
      document.querySelectorAll('[data-grading-card]').forEach(el => el.style.outline = '');
      const card = document.querySelector(`[data-grading-card] [onclick*="${submissionId}"]`)?.closest('[data-grading-card]');
      if (card) card.style.outline = '2px solid #2979FF';
      openSubmissionDetail(submissionId);
    }
    function openStudentDocumentLink(submissionId) {
      const s = productState.submissions.find(item => item.id === submissionId) || productState.submissions[0];
      if (!s?.link) { toast('学生未填写文档链接'); return; }
      window.open(s.link, '_blank');
      toast('已打开学生文档链接', 'success');
    }
    async function publishGradeFromPage(submissionId) {
      const coverage = parseInt(document.getElementById('rubricCompleteness')?.value || 0, 10);
      const clarity = parseInt(document.getElementById('rubricUsability')?.value || 0, 10);
      const expression = parseInt(document.getElementById('rubricVisual')?.value || 0, 10);
      const total = coverage + clarity + expression;
      if (total === 0) { toast('请至少填写一项 Rubric 分数'); return; }
      const comment = document.getElementById('teacherComment')?.value || '';
      const s = productState.submissions.find(item => item.id === submissionId);
      const title = s?.assignmentTitle || '课程作业';
      const result = await ProductStore.addGrade(createGrade({
        assignmentId: s?.assignmentId,
        submissionId,
        score: total,
        comment: comment,
        source: 'manual',
        assignmentTitle: title,
      }));
      addProductNotification('student', '成绩已发布', `${title} 成绩已发布：${total} 分。`);
      addProductAudit('发布成绩', `${title} · ${total} 分`);
      saveProductState();
      renderPages();
      go('grade');
      toast(`成绩已发布：${total} 分`, 'success');
    }
    async function publishGrade() {
      const total = updateRubricTotal();
      const result = await ProductStore.addGrade(createGrade({
        score: total,
        comment: document.getElementById('teacherComment')?.value || '',
        source: 'manual',
      }));
      addProductNotification('student', '成绩已发布', `需求分析报告成绩已发布：${total} 分。`);
      addProductAudit('发布成绩', `需求分析报告 · ${total} 分`);
      saveProductState();
      toast(result.mode === 'api' ? `已通过后端 API 发布成绩：${total} 分` : `后端暂不可用，已在本地发布成绩：${total} 分`, result.mode === 'api' ? 'success' : 'warning');
    }
    function openSubmissionWork() {
      toast('文档链接已打开', 'success');
    }
    function compareSubmissionVersions() {
      toast('已打开历史版本对比', 'success');
    }
    function flagSubmissionRisk() {
      toast('已标记为需复核提交', 'warning');
    }
    function addInlineComment() {
      toast('批注已保存到当前段落', 'success');
    }
    function jumpToGradeFromSubmission() {
      toast('从提交详情进入评分', 'info');
      go('grade');
    }
    function publishCourseAnnouncement() {
      toast('课程公告已发布，学生端通知中心可见', 'success');
    }
    function remindCourseStudents() {
      toast('已提醒未提交学生', 'success');
    }
    function confirmArchiveInactiveCourse() {
      openConfirmDialog({ title: '确认归档低活跃课程吗？', desc: '归档后课程将从默认列表隐藏，但历史作业和成绩仍保留只读入口。', confirmText: '归档课程', tone: 'danger', onConfirm: () => toast('低活跃课程已归档', 'success') });
    }
    function importStudents() {
      toast('批量导入学生入口已打开', 'success');
    }
    function resolveRiskAlert() {
      toast('风险预警已标记为处理中', 'warning');
    }
    function savePlatformConfig() {
      toast('系统规则已保存', 'success');
    }
    function filterAuditLogs(type) {
      document.querySelectorAll('[data-audit-type]').forEach(item => {
        const matchesType = type === 'all' || item.dataset.auditType === type;
        const matchesHigh = type !== 'high' || item.dataset.auditSeverity === 'high';
        item.style.display = matchesType && matchesHigh ? '' : 'none';
      });
      toast('已筛选审计日志', 'info');
    }
    async function syncAuditLogs() {
      const result = await ProductStore.listAuditLogs();
      saveProductState();
      renderPages();
      go('adminAuditLogs');
      toast(result.mode === 'api' ? '已通过后端 API 同步审计日志' : '后端暂不可用，已显示本地审计日志', result.mode === 'api' ? 'success' : 'warning');
    }
    function exportAuditLogs() {
      syncAuditLogs();
      toast('审计日志已准备导出', 'success');
    }
    function openAuditDetail() {
      toast('已打开操作详情', 'info');
    }
    function confirmRollbackAuditAction() {
      openConfirmDialog({ title: '确认发起回滚申请吗？', desc: '回滚前需二次确认并通知相关老师，系统会保留原操作记录和回滚原因。', confirmText: '发起回滚申请', tone: 'danger', onConfirm: () => toast('回滚申请已提交，等待管理员复核', 'warning') });
    }
    function chooseComplianceReport(type) {
      document.querySelectorAll('[data-report-type]').forEach(item => item.classList.toggle('card-blue', item.dataset.reportType === type));
      toast('已选择合规报表类型', 'info');
    }
    function toggleDataMasking() {
      toast('已切换数据脱敏规则', 'success');
    }
    function previewComplianceReport() {
      toast('已生成合规报表草稿', 'success');
    }
    function submitExportRequest() {
      openConfirmDialog({ title: '确认提交数据导出申请吗？', desc: '导出范围包含本学期课程健康度、风险处理汇总和审计日志关联记录，提交后需要负责人审批。', confirmText: '提交申请', tone: 'warning', onConfirm: () => toast('导出申请已提交，等待负责人审批', 'success') });
    }
    function approveExportRequest() {
      toast('导出申请已审批通过', 'success');
    }
    function composeAnnouncement() {
      const target = document.querySelector('[data-target].card-blue')?.dataset.target || 'all-students';
      toast('公告已撰写，对象：' + target, 'success');
    }
    function scheduleAnnouncement() {
      toast('公告已定时发布', 'info');
    }
    function sendMaintenanceNotice() {
      toast('维护通知已发送给所有在线用户', 'warning');
    }
    function confirmAnnouncementRead() {
      toast('已确认阅读公告', 'success');
    }
    function submitAnnouncementForApproval() {
      openConfirmDialog({ title: '确认提交公告发布申请吗？', desc: '公告发布前需要负责人审批，确认后系统会通知审批人。', confirmText: '提交申请', tone: 'warning', onConfirm: () => toast('公告发布申请已提交，等待审批', 'success') });
    }
    function filterAnnouncements(type) {
      document.querySelectorAll('[data-announcement-type]').forEach(item => {
        item.style.display = type === 'all' || item.dataset.announcementType === type ? '' : 'none';
      });
      toast('已筛选公告列表', 'info');
    }
    function selectAnnouncementTarget(target) {
      document.querySelectorAll('[data-target]').forEach(item => item.classList.toggle('card-blue', item.dataset.target === target));
      toast('已选择公告对象：' + target, 'info');
    }
    function toggleAnnouncementChannel(channel) {
      document.querySelectorAll('[data-channel]').forEach(item => item.classList.toggle('card-blue', item.dataset.channel === channel));
      toast('已选择发送渠道：' + channel, 'info');
    }
    function filterStudentAnnouncements(type) {
      document.querySelectorAll('[data-announcement-id]').forEach(item => {
        item.style.display = type === 'all' || item.dataset.readStatus === type ? '' : 'none';
      });
      toast('已筛选公告列表', 'info');
    }
    function confirmReadAnnouncement(id) {
      const card = document.querySelector(`[data-announcement-id="${id}"]`);
      if (card) {
        card.dataset.readStatus = 'read';
        const badge = card.querySelector('.badge');
        if (badge) badge.textContent = '已读';
      }
      toast('已确认阅读此公告', 'success');
    }
    function markAllAsRead() {
      document.querySelectorAll('[data-announcement-id]').forEach(item => {
        item.dataset.readStatus = 'read';
        const badge = item.querySelector('.badge');
        if (badge) badge.textContent = '已读';
      });
      toast('已全部标记为已读', 'success');
    }
    function viewAnnouncementDetail(id) {
      toast('已打开公告详情', 'info');
    }
    function exportAnnouncementReadStats() {
      toast('公告阅读明细已导出', 'success');
    }
    function remindUnreadStudents() {
      toast('已提醒未读学生', 'warning');
    }
    function openAnnouncementReadDetail() {
      toast('已打开公告阅读详情', 'info');
    }
    function jumpToStudentAnnouncements() {
      role = 'student';
      renderNav();
      go('studentAnnouncements');
      toast('已切换到学生公告中心', 'info');
    }

