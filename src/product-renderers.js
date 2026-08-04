// Productized page renderers and formatting helpers extracted from app.js.
    function formatProductTime(value) {
      if (!value) return '刚刚';
      return new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    }
    function escapeHtml(value = '') {
      return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    }
    function gradeSourceLabel(source) {
      return source === 'ai-confirmed' ? 'AI 建议经老师确认' : '老师人工评分';
    }
    function attachmentUrl(file) {
      return typeof file === 'string' ? file : (file?.url || '#');
    }
    function attachmentName(file) {
      if (typeof file === 'string') return file.split('/').pop();
      return file?.name || attachmentUrl(file).split('/').pop();
    }
    function renderSubmissionReviewPanel(submission) {
      if (!submission) {
        return `<div id="submissionReviewPanel" class="card content-stack">${emptyState('暂无提交详情', '学生提交作业后，可在左侧队列中打开具体提交。')}</div>`;
      }
      const name = escapeHtml(submission.studentName || submission.studentId || '学生');
      const title = escapeHtml(submission.assignmentTitle || ASSIGNMENT.title);
      const link = escapeHtml(submission.link || '未填写链接');
      const note = escapeHtml(submission.note || '无说明');
      const time = formatProductTime(submission.submittedAt);
      const files = (submission.files && submission.files.length)
        ? submission.files.map(f => `<a href="${attachmentUrl(f)}" target="_blank" style="color:#2979FF">${escapeHtml(attachmentName(f))}</a>`).join('<br/>')
        : '无附件';
      return `<div id="submissionReviewPanel" class="card content-stack"><span class="badge">提交详情</span><h3 style="margin-top:12px">${name} · ${title}</h3><p class="desc">v${submission.version || 1} · ${time}</p><div class="comment-box" style="margin-top:16px">学生：${name}<br/>文档链接：${link}<br/>说明：${note}<br/>附件：${files}</div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px"><button class="btn btn-secondary" onclick="openStudentDocumentLink('${submission.id}')">打开文档链接</button><button class="btn btn-ghost" onclick="go('assignments')">查看作业要求</button></div><div class="grid grid-3" style="margin-top:16px"><div class="card"><h3>完整性 40 分</h3><input id="rubricCompleteness" class="field" type="number" min="0" max="40" value="0" oninput="updateRubricTotal()"></div><div class="card"><h3>可用性 35 分</h3><input id="rubricUsability" class="field" type="number" min="0" max="35" value="0" oninput="updateRubricTotal()"></div><div class="card"><h3>表达规范性 25 分</h3><input id="rubricVisual" class="field" type="number" min="0" max="25" value="0" oninput="updateRubricTotal()"></div></div><div class="field-group full" style="margin-top:16px"><label>老师评语</label><textarea id="teacherComment" placeholder="填写评语后发布成绩到学生端反馈页。"></textarea></div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px"><button class="btn btn-primary" onclick="publishGradeFromPage('${submission.id}')">发布成绩</button><button class="btn btn-secondary" onclick="saveGradeDraft()">保存草稿</button><button class="btn btn-ghost" onclick="enterAiGradingForSubmission('${submission.id}')">AI 辅助批改</button></div></div>`;
    }
    function latestSubmission() {
      return productState.submissions[0] || null;
    }
    function latestGrade() {
      return productState.grades[0] || null;
    }
    function gradeForSubmission(submission) {
      if (!submission) return null;
      return productState.grades.find(item => item.submissionId && item.submissionId === submission.id)
        || productState.grades.find(item => item.assignmentId && item.assignmentId === submission.assignmentId)
        || null;
    }
    function pendingAiSuggestions() {
      return productState.aiSuggestions.filter(item => {
        const submission = productState.submissions.find(s => item.submissionId && s.id === item.submissionId)
          || productState.submissions.find(s => item.assignmentId && s.assignmentId === item.assignmentId);
        if (submission) return !gradeForSubmission(submission);
        return !productState.grades.some(grade =>
          (item.submissionId && grade.submissionId === item.submissionId)
          || (item.assignmentId && grade.assignmentId === item.assignmentId)
        );
      });
    }
    function submissionStatusBadge(submission) {
      const grade = gradeForSubmission(submission);
      if (grade) return '<span class="badge success">已评分</span>';
      if (submission?.status === 'submitted') return '<span class="badge warning">待评分</span>';
      return '<span class="badge neutral">草稿</span>';
    }
    function renderProductSubmissionRows() {
      if (!productState.submissions.length) {
        return emptyState('暂无提交记录', '你还没有提交过作业，可以先去课程页查看待完成作业。', '<button class="btn btn-secondary" onclick="go(\'course\')">去课程页查看作业</button>');
      }
      return productState.submissions.map((item, index) => {
        const grade = gradeForSubmission(item);
        const link = escapeHtml(item.link || '未填写链接');
        const note = item.note ? `<span>${escapeHtml(item.note)}</span>` : '';
        return `<div class="assignment-row" data-submission-state="${grade ? 'graded' : 'submitted'}"><div><div class="row-title">${escapeHtml(item.assignmentTitle)}</div><div class="meta"><span>提交时间：${formatProductTime(item.submittedAt)}</span><span>v${item.version}${index === 0 ? ' · 当前版本' : ''}</span><span title="${link}">链接：${link}</span>${note}${submissionStatusBadge(item)}</div></div><div class="row-actions"><button class="btn btn-secondary" onclick="openMySubmissionReceipt()">查看回执</button><button class="btn btn-secondary" onclick="openMySubmissionFeedback()">查看反馈</button><button class="btn btn-ghost" onclick="compareMySubmissionVersions()">对比版本</button></div></div>`;
      }).join('');
    }
    function renderProductSubmissionTimeline() {
      if (!productState.submissions.length) {
        return '<div class="workflow-step"><div class="step-number">0</div><p class="desc"><strong>尚无版本</strong><br/>提交后会自动生成版本时间线。</p></div>';
      }
      return productState.submissions.map(item => `<div class="workflow-step"><div class="step-number">${item.version}</div><p class="desc"><strong>v${item.version}${item === productState.submissions[0] ? ' · 当前版本' : ''}</strong><br/>${formatProductTime(item.submittedAt)}，${escapeHtml(item.note || '提交作业文档链接。')}</p></div>`).join('');
    }
    function renderSubmissionReceiptGrid() {
      const item = latestSubmission();
      if (!item) {
        return `<div class="content-stack">${emptyState('暂无提交回执', '提交作业后，系统会在这里生成提交编号、版本号、提交时间和文档链接。', '<button class="btn btn-secondary" onclick="document.getElementById(\'submissionLink\')?.focus()">填写提交链接</button>')}</div>`;
      }
      const code = `CH-SUB-${new Date(item.submittedAt).toISOString().slice(0, 10).replace(/-/g, '')}-${String(item.version).padStart(3, '0')}`;
      const filesHtml = (item.files && item.files.length) ? `<div class="card" style="grid-column:1/-1"><h4>附件（${item.files.length}）</h4><div>${item.files.map(f => `<a href="${attachmentUrl(f)}" target="_blank" style="color:#2979FF;display:block;padding:4px 0">${escapeHtml(attachmentName(f))}</a>`).join('')}</div></div>` : '';
      return `<div class="grid grid-2" style="margin-top:16px"><div class="card"><h4>提交编号</h4><div class="stat-number" style="font-size:26px">${code}</div></div><div class="card"><h4>版本号</h4><div class="stat-number" style="font-size:26px">v${item.version} · 当前版本</div></div><div class="card"><h4>提交时间</h4><p class="desc">${formatProductTime(item.submittedAt)}</p></div><div class="card"><h4>文档链接</h4><p class="desc">${escapeHtml(item.link || '未填写链接')}</p></div>${filesHtml}</div>`;
    }
    function renderProductSubmissionsPage() {
      const gradedCount = productState.submissions.filter(item => gradeForSubmission(item)).length;
      return `
        <div class="section-head" style="margin-top:0"><div><span class="badge">作业版本历史</span><h2 style="margin-top:12px">我的提交版本历史</h2><p>集中查看提交记录、版本历史、评分反馈和复核状态，提交与反馈形成连续闭环。</p></div><button class="btn btn-primary" onclick="go('submit')">提交新作业</button></div>
        <div class="grid grid-4"><div class="card"><div class="stat-number" data-product-count="submissions">${productState.submissions.length}</div><div class="stat-label">累计提交</div></div><div class="card"><div class="stat-number" data-product-count="grades">${gradedCount}</div><div class="stat-label">已评分</div></div><div class="card"><div class="stat-number">0</div><div class="stat-label">追问中</div></div><div class="card card-blue"><div class="stat-number">0</div><div class="stat-label">复核中</div></div></div>
        <div id="mySubmissionHistoryPanel" class="split"><div><div class="card"><h3>提交记录汇总</h3><div class="list" style="margin-top:16px">${renderProductSubmissionRows()}</div></div></div><aside class="card card-blue"><h3>版本时间线</h3><div class="workflow" style="margin-top:16px">${renderProductSubmissionTimeline()}</div><button class="btn btn-dark" style="margin-top:16px" onclick="compareMySubmissionVersions()">对比版本</button></aside></div>`;
    }
    function renderProductGradeSummary() {
      const grade = latestGrade();
      if (!grade) {
        return `<div id="feedbackScoreSummary" class="card" style="text-align:center;padding:42px">${emptyState('暂无成绩反馈', '老师发布成绩后，这里会显示总分、评语、评分来源和提交版本信息。', '<button class="btn btn-secondary" onclick="go(\'mySubmissions\')">查看我的提交</button>')}</div>`;
      }
      const comment = escapeHtml(grade.comment || '老师已发布成绩，暂无额外评语。');
      return `<div id="feedbackScoreSummary" class="card" style="text-align:center;padding:42px"><span class="badge success">已发布成绩</span><h2 style="font-size:52px;margin:18px 0 8px;letter-spacing:-.05em">${grade.score} / 100</h2><p class="desc" style="max-width:680px;margin:0 auto">${comment}</p><div class="meta" style="justify-content:center;margin-top:16px"><span>${gradeSourceLabel(grade.source)}</span><span>${formatProductTime(grade.publishedAt)}</span></div><div style="margin-top:24px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap"><button class="btn btn-primary" onclick="go('assignmentDetail')">查看作业详情</button><button class="btn btn-secondary" onclick="toast('已打开学生原提交链接')">查看原提交</button></div></div>`;
    }
    function assignmentStatusFor(item) {
      const submitted = productState.submissions.some(submission => submission.assignmentId === item.id);
      const graded = productState.grades.some(grade => grade.assignmentId === item.id);
      if (graded) return 'graded';
      if (submitted) return 'submitted';
      if (item.status === 'archived') return 'closed';
      return 'pending';
    }
    function renderProductAssignmentRows() {
      if (!productState.assignments.length) return '';
      const isTeacher = role === 'teacher' || role === 'admin';
      return productState.assignments.map(item => {
        const status = assignmentStatusFor(item);
        const badgeClass = status === 'graded' ? 'success' : status === 'pending' ? 'warning' : status === 'closed' ? 'neutral' : '';
        const badgeText = status === 'graded' ? '已评分' : status === 'submitted' ? '已提交' : status === 'closed' ? '已截止' : '待提交';
        let action;
        if (isTeacher) {
          action = `<div class="row-actions"><button class="btn btn-primary" onclick="showAssignmentDetail('${item.id}')">查看详情</button><button class="btn btn-secondary" onclick="go('grade')">查看提交</button></div>`;
        } else if (status === 'graded') {
          action = '<button class="btn btn-secondary" onclick="go(\'feedback\')">查看反馈</button>';
        } else {
          action = `<div class="row-actions"><button class="btn btn-primary" onclick="go('assignmentDetail')">查看详情</button><button class="btn btn-secondary" onclick="go('submit')">提交作业</button></div>`;
        }
        return `<div class="assignment-row" data-assignment-card data-status="${status}" data-title="${escapeHtml(item.title)}"><div><div class="row-title">${escapeHtml(item.title)}</div><div class="meta"><span>截止：${item.dueAt ? formatProductTime(item.dueAt) : '未设置'}</span><span>${escapeHtml(item.description || '课程作业')}</span><span class="badge ${badgeClass}">${badgeText}</span></div><div class="progress"><span style="width:${isTeacher ? 50 : status === 'graded' ? 100 : status === 'submitted' ? 76 : 42}%"></span></div></div>${action}</div>`;
      }).join('');
    }
    function renderProductGradeComment() {
      const grade = latestGrade();
      const comment = grade?.comment || '成绩发布后，老师评语会同步显示在这里。';
      return `<div class="comment-box">${escapeHtml(comment)}</div><h3 style="margin-top:20px">扣分点 / 改进建议</h3><div class="list" style="margin-top:14px"><div class="assignment-row"><div><div class="row-title">对照 Rubric 继续完善作业证据</div><div class="meta"><span>结合老师评语补充边界场景、验收标准或说明材料。</span></div></div><span class="badge warning">可优化</span></div><div class="assignment-row"><div><div class="row-title">必要时发起反馈追问</div><div class="meta"><span>围绕具体评分项向老师确认下一步修改方向。</span></div></div><span class="badge">建议</span></div></div>`;
    }
    function renderProductFeedbackSubmissionInfo() {
      const item = latestSubmission();
      if (!item) return '暂无提交版本信息';
      return `版本 v${item.version} · 当前提交<br/>提交时间：${formatProductTime(item.submittedAt)}<br/>提交链接：${escapeHtml(item.link || '未填写链接')}`;
    }
    function renderProductFeedbackPage() {
      return `
        <div class="split"><div>${renderProductGradeSummary()}<div class="section-head"><div><h2>Rubric 评分明细</h2><p>学生端与老师评分页使用同一套 Rubric 口径，方便理解每一项得分。</p></div></div><div class="grid grid-3"><div id="feedbackRubricCompleteness" class="card"><h3>完整性 36 / 40</h3><p class="desc">需求范围覆盖较完整，异常场景和验收标准还可以继续补强。</p><div class="progress"><span style="width:90%"></span></div></div><div id="feedbackRubricUsability" class="card"><h3>可用性 32 / 35</h3><p class="desc">主流程清楚，提交要求、状态筛选和确认信息都比较完整。</p><div class="progress"><span style="width:91%"></span></div></div><div id="feedbackRubricVisual" class="card"><h3>表达规范性 24 / 25</h3><p class="desc">报告层级清楚，术语使用准确，格式规范。</p><div class="progress"><span style="width:96%"></span></div></div></div><div class="section-head"><div><h2>老师评语</h2><p>反馈页只展示与当前学生相关的评分结果、评语和后续沟通入口。</p></div></div><div class="card">${renderProductGradeComment()}</div><div id="feedbackQuestionThread" class="card content-stack"><span class="badge">评分追问线程</span><h3 style="margin-top:12px">学生追问 / 老师回复</h3><p class="desc">围绕 Rubric 的具体扣分项沟通，避免学生只看到分数却不知道下一步怎么改。</p><div class="list" style="margin-top:16px"><div class="assignment-row" data-question-status="student-asked"><div><div class="row-title">学生追问</div><div class="meta"><span>为什么这一项扣分？希望老师补充具体说明。</span><span class="badge warning">等待老师回复</span></div></div></div><div class="assignment-row" data-question-status="teacher-replied"><div><div class="row-title">老师回复</div><div class="meta"><span>老师可引用 Rubric 说明并回复扣分依据。</span><span class="badge success">可回复</span></div></div></div></div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px"><button class="btn btn-secondary" onclick="submitFeedbackQuestion()">发送追问</button><button class="btn btn-secondary" onclick="replyFeedbackQuestion()">老师回复</button><button class="btn btn-ghost" onclick="syncFeedbackQuestionNotification()">通知同步</button><button class="btn btn-primary" onclick="resolveFeedbackQuestion()">确认已解决</button></div></div></div><aside class="card card-blue"><h3>成绩状态</h3><div class="list" style="margin-top:14px"><div class="assignment-row"><div><div class="row-title">待评分</div><div class="meta"><span>老师尚未开始评分时显示。</span></div></div><span class="badge neutral">等待</span></div><div class="assignment-row"><div><div class="row-title">草稿未发布</div><div class="meta"><span>老师已保存草稿，但学生暂不可见。</span></div></div><span class="badge warning">未发布</span></div><div class="assignment-row"><div><div class="row-title">已发布成绩</div><div class="meta"><span>学生可查看总分、评语和评分来源。</span></div></div><span class="badge success">可见</span></div><div class="assignment-row"><div><div class="row-title">可申诉 / 可留言追问</div><div class="meta"><span>学生可围绕评分标准向老师提问。</span></div></div><span class="badge">开放</span></div></div><h3 style="margin-top:20px">提交版本信息</h3><div class="comment-box" style="margin-top:12px">${renderProductFeedbackSubmissionInfo()}</div><h3 style="margin-top:20px">反馈追问</h3><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:14px"><button class="btn btn-primary" onclick="askTeacherQuestion()">向老师提问</button><button class="btn btn-secondary" onclick="requestGradeReview()">申请复核</button><button class="btn btn-ghost" onclick="viewRubricExplanation()">查看评分说明</button></div></aside></div>`;
    }
    function peerReviewSubmissionPool() {
      return [...productState.submissions].sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
    }
    function peerSubmissionLink(submission) {
      if (submission?.files?.length) return attachmentUrl(submission.files[0]);
      return submission?.link || '#';
    }
    function renderProductPeerReviewRows() {
      const pendingRows = peerReviewSubmissionPool().map(item => {
        const fileInfo = item.files?.length ? `<span>附件 ${item.files.length} 个</span>` : '';
        return `<div class="assignment-row" data-peer-review-state="pending"><div><div class="row-title">${escapeHtml(item.studentName || item.studentId || '学生')} · ${escapeHtml(item.assignmentTitle || ASSIGNMENT.title)}</div><div class="meta"><span>v${item.version || 1}</span><span>${formatProductTime(item.submittedAt)}</span>${fileInfo}<span class="badge warning">待互评</span></div></div><button class="btn btn-secondary" onclick="openPeerSubmission('${peerSubmissionLink(item)}')">查看作品</button></div>`;
      }).join('');
      const doneRows = productState.peerReviews.map(item => `<div class="assignment-row" data-peer-review-state="${item.status}"><div><div class="row-title">${escapeHtml(item.revieweeName)} · ${escapeHtml(item.assignmentTitle)}</div><div class="meta"><span>评分：${item.score}</span><span>${formatProductTime(item.submittedAt)}</span><span>${escapeHtml(item.comment || '已提交互评')}</span><span class="badge success">已完成</span></div></div><button class="btn btn-secondary" onclick="openPeerSubmission()">查看作品</button></div>`).join('');
      return pendingRows || doneRows || `<div class="assignment-row" data-peer-review-state="pending"><div><div class="row-title">暂无待互评作品</div><div class="meta"><span>老师发布互评任务或有学生提交后会出现在这里。</span><span class="badge neutral">空队列</span></div></div></div>`;
    }
    function renderPeerReviewScoringForm(current) {
      if (!current) return '<div id="peerReviewScoringForm" class="comment-box">暂无可评分的互评作品。</div>';
      return `<div id="peerReviewScoringForm" class="peer-scoring-form card"><div class="section-head" style="margin-top:0"><div><span class="badge">互评打分</span><h3 style="margin-top:12px">填写互评分数和评价</h3><p>按 Rubric 给被评作品打分，提交后老师端可以查看互评完成情况。</p></div></div><div class="grid grid-3"><div class="field-group"><label>完整性（40分）</label><input id="peerScoreCompleteness" class="field" type="number" min="0" max="40" value="34"></div><div class="field-group"><label>可用性（35分）</label><input id="peerScoreUsability" class="field" type="number" min="0" max="35" value="30"></div><div class="field-group"><label>表达规范性（25分）</label><input id="peerScoreVisual" class="field" type="number" min="0" max="25" value="20"></div></div><div class="field-group full" style="margin-top:16px"><label>互评意见</label><textarea id="peerReviewComment" placeholder="写下你认为做得好的地方，以及可以改进的地方。">报告结构比较完整，建议补充异常场景和验收标准。</textarea></div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px"><button class="btn btn-secondary" onclick="savePeerReviewDraft()">保存草稿</button><button class="btn btn-primary" onclick="submitPeerReview()">提交互评</button></div></div>`;
    }
    function renderProductPeerReviewPage() {
      const done = productState.peerReviews.filter(item => item.status === 'done').length;
      const pending = peerReviewSubmissionPool().length;
      const current = peerReviewSubmissionPool()[0];
      const currentLink = peerSubmissionLink(current);
      return `
        <div class="section-head" style="margin-top:0"><div><span class="badge">学生互评</span><h2 style="margin-top:12px">互评中心</h2><p>学生收到互评任务后，在这里查看被分配作品、按 Rubric 填写评价并提交，提交后老师端能看到完成率和异常记录。</p></div><button class="btn btn-primary" onclick="submitPeerReview()">提交互评</button></div>
        <div class="grid grid-4"><div class="card card-blue"><div class="stat-number">${pending}</div><div class="stat-label">待互评作品</div></div><div class="card"><div class="stat-number" data-product-count="peerReviews">${done}</div><div class="stat-label">已完成</div></div><div class="card"><div class="stat-number">18:00</div><div class="stat-label">明天截止</div></div><div class="card"><div class="stat-number">100%</div><div class="stat-label">排除自评</div></div></div>
        <div class="split"><div class="card content-stack"><div class="peer-work-brief"><div class="peer-work-titlebar"><div><h3>被评作品</h3><p>${current ? `当前待评作品来自 ${escapeHtml(current.studentName || current.studentId || '学生')} 的《${escapeHtml(current.assignmentTitle || ASSIGNMENT.title)}》。` : '暂无待互评作品。'}</p></div><span class="badge warning">${pending ? '待提交' : '已完成'}</span></div><div class="peer-meta-grid peer-meta-grid-readable"><div class="peer-meta"><span>作品链接</span><strong title="${escapeHtml(currentLink)}">${escapeHtml(currentLink)}</strong></div><div class="peer-meta"><span>版本</span><strong>v${current?.version || '--'}</strong></div><div class="peer-meta"><span>时间</span><strong>${current ? formatProductTime(current.submittedAt) : '--'}</strong></div><div class="peer-meta"><span>规则</span><strong>Rubric 评分</strong></div></div><div class="peer-work-actions"><button class="btn btn-secondary" onclick="openPeerSubmission('${currentLink}')">打开被评作品</button><button class="btn btn-ghost" onclick="flagPeerReviewIssue()">标记异常</button></div></div>${renderPeerReviewScoringForm(current)}<h3 class="peer-rubric-title">互评提交记录</h3><div class="list">${renderProductPeerReviewRows()}</div></div><aside class="card card-blue compact-side"><h3>互评状态</h3><div class="side-step-list"><div class="side-step"><strong>1</strong><span>老师生成分配矩阵</span></div><div class="side-step"><strong>2</strong><span>学生完成 Rubric 评价</span></div><div class="side-step"><strong>3</strong><span>老师查看完成率和异常</span></div></div><h3>最近完成</h3><div class="list">${productState.peerReviews.length ? productState.peerReviews.map(item => `<div class="assignment-row"><div><div class="row-title">${escapeHtml(item.revieweeName)} · ${escapeHtml(item.assignmentTitle)}</div><div class="meta"><span>${formatProductTime(item.submittedAt)}</span><span class="badge success">已完成</span></div></div></div>`).join('') : '<div class="comment-box">暂无已完成互评。</div>'}</div></aside></div>`;
    }
    function renderProductPeerAssignPage() {
      const done = productState.peerReviews.filter(item => item.status === 'done').length;
      const submissions = peerReviewSubmissionPool();
      const rows = submissions.length ? submissions.map((item, index) => `<tr><td>${index % 2 ? '陈明' : '林小雨'}</td><td>${escapeHtml(item.studentName || item.studentId || '学生')} · ${escapeHtml(item.assignmentTitle || ASSIGNMENT.title)} · v${item.version || 1}</td><td>排除自评</td><td><span class="badge warning">待发布</span></td><td><button class="btn btn-ghost" onclick="openPeerSubmission('${peerSubmissionLink(item)}')">查看</button></td></tr>`).join('') : `<tr><td colspan="5">暂无学生提交，提交后会出现在这里。</td></tr>`;
      return `
        <div class="section-head" style="margin-top:0"><div><span class="badge">课程互评</span><h2 style="margin-top:12px">互评分配页</h2><p>为当前课程生成互评分配：选择作业、生成分配矩阵、排除自评、处理补交学生，并跟踪提交后的完成率。</p></div><button class="btn btn-primary" onclick="toast('已按极简轮询生成草稿分配')">生成轮询分配</button></div>
        <div class="grid grid-4"><div class="card"><div class="stat-number">${submissions.length}</div><div class="stat-label">可分配提交</div></div><div class="card card-blue"><div class="stat-number">${done}</div><div class="stat-label">已完成互评</div></div><div class="card"><div class="stat-number">${Math.max(0, submissions.length - done)}</div><div class="stat-label">待完成</div></div><div class="card"><div class="stat-number">0</div><div class="stat-label">异常标记</div></div></div>
        <div class="split"><div class="card"><h3>分配矩阵</h3><div class="table-wrap" style="margin-top:16px"><table><thead><tr><th>评审人</th><th>被评作品</th><th>规则</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div><div style="margin-top:18px"><button class="btn btn-primary" onclick="publishPeerAssignments()">发布互评任务</button></div></div><aside class="card card-blue"><h3>业务规则</h3><div class="workflow"><div class="workflow-step"><div class="step-number">1</div><p class="desc">reviewerId 不能等于 submission.studentId。</p></div><div class="workflow-step"><div class="step-number">2</div><p class="desc">补交学生不自动加入已生成轮次，避免破坏已有关系。</p></div><div class="workflow-step"><div class="step-number">3</div><p class="desc">已完成互评不能直接删除，只能作废并记录原因。</p></div></div></aside></div>`;
    }
    function renderProductAiSuggestions() {
      const pending = pendingAiSuggestions();
      if (!pending.length) return '<div class="comment-box">暂无待确认 AI 建议。已发布成绩的建议会自动移出这里。</div>';
      return pending.map(item => `<div class="assignment-row" data-ai-suggestion-id="${item.id}"><div><div class="row-title">${escapeHtml(item.assignmentTitle)}</div><div class="meta"><span>建议分：${item.suggestedScore}</span><span>${formatProductTime(item.createdAt)}</span><span class="badge warning">待老师确认</span></div></div><button class="btn btn-secondary" onclick="enterAiSuggestionGrading('${item.id}')">进入评分</button></div>`).join('');
    }
    function renderProductAiGradingPage() {
      const latest = productState.aiSuggestions.find(item => item.id === window._activeAiSuggestionId)
        || productState.aiSuggestions.find(item => item.submissionId === window._gradingTargetSubmissionId)
        || pendingAiSuggestions()[0]
        || productState.aiSuggestions[0];
      const currentSubmission = productState.submissions.find(item => item.id === window._gradingTargetSubmissionId)
        || productState.submissions.find(item => latest?.submissionId && item.id === latest.submissionId)
        || latestSubmission();
      const summaryStudent = escapeHtml(currentSubmission?.studentName || currentSubmission?.studentId || '学生');
      const summaryTitle = escapeHtml(currentSubmission?.assignmentTitle || latest?.assignmentTitle || ASSIGNMENT.title);
      const summaryLink = escapeHtml(currentSubmission?.link || '未填写链接');
      const summaryNote = escapeHtml(currentSubmission?.note || latest?.comment || '系统已根据提交材料生成初评建议。');
      return `
        <div class="section-head" style="margin-top:0"><div><span class="badge">智能增强</span><h2 style="margin-top:12px">AI 辅助批改</h2><p>AI 只生成初评建议、Rubric 理由和风险提示，最终分数必须由老师确认后发布。</p></div><div style="display:flex;gap:12px;flex-wrap:wrap"><button class="btn btn-secondary" onclick="runAiGrading()">重新生成初评</button><button class="btn btn-primary" onclick="applyAiSuggestion()">采纳建议</button></div></div>
        <div class="grid grid-4"><div class="card card-blue"><div class="stat-number">${latest?.suggestedScore || 88}</div><div class="stat-label">AI 建议分</div></div><div class="card"><div class="stat-number">3</div><div class="stat-label">Rubric 命中项</div></div><div class="card"><div class="stat-number">2</div><div class="stat-label">风险提示</div></div><div class="card"><div class="stat-number">${latest ? '待确认' : '未采纳'}</div><div class="stat-label">老师最终状态</div></div></div>
        <div class="split"><div class="card content-stack"><div class="ai-summary"><div><h3>学生提交摘要</h3><div class="comment-box">${summaryStudent} · ${summaryTitle}<br/>提交链接：${summaryLink}<br/>AI 摘要：${summaryNote}</div></div><div><h3>老师确认</h3><p class="desc">AI 不直接发布成绩。老师核对、修改或拒绝建议后，学生端只看到老师确认后的结果。</p></div></div><h3>AI 建议记录</h3><div class="list">${renderProductAiSuggestions()}</div><h3>AI Rubric 建议</h3><div class="grid grid-3"><div class="card card-blue"><h4>完整性 34 / 40</h4><p class="desc">覆盖主流程，但缺少异常状态和验收标准。</p></div><div class="card"><h4>可用性 31 / 35</h4><p class="desc">角色路径清晰，提交与反馈入口明确。</p></div><div class="card"><h4>表达规范性 23 / 25</h4><p class="desc">层级清晰，部分术语需要统一。</p></div></div><div style="display:flex;gap:12px;flex-wrap:wrap"><button class="btn btn-primary" onclick="applyAiSuggestion()">写入评分区</button><button class="btn btn-secondary" onclick="rejectAiSuggestion()">保留人工评分</button><button class="btn btn-ghost" onclick="go('grade')">回到评分页</button></div></div><aside class="card card-blue compact-side"><h3>确认流程</h3><div class="side-step-list"><div class="side-step"><strong>1</strong><span>AI 生成建议</span></div><div class="side-step"><strong>2</strong><span>老师修改确认</span></div><div class="side-step"><strong>3</strong><span>发布到学生端</span></div></div><button class="btn btn-primary side-primary-action" onclick="publishAiConfirmedGrade()">确认发布</button></aside></div>`;
    }
    function renderProductStudentHome() {
      const submission = latestSubmission();
      const grade = latestGrade();
      const peerDone = productState.peerReviews.filter(item => item.status === 'done').length;
      const unread = productState.notifications.filter(item => (item.role === 'student' || item.role === 'all') && !item.read).length;
      const analytics = productState.studentAnalytics;
      const submissionBadge = submission ? '<span class="badge success">已提交</span>' : '<span class="badge warning">待提交</span>';
      const gradeBadge = grade ? `<span class="badge success">${grade.score} / 100</span>` : '<span class="badge neutral">待评分</span>';
      const enrolledCourses = analytics ? analytics.enrolledCourses : 3;
      const pendingSubmissions = analytics ? analytics.pendingSubmissions : (submission ? 0 : 1);
      const pendingFeedback = analytics ? analytics.pendingFeedback : (grade ? 0 : 1);
      const onTimeRate = analytics ? analytics.onTimeRate : 94;
      return `
        ${hero(submission ? '当前作业已提交，等待后续反馈' : '今天最重要的一件事：完成《需求分析报告》提交', '首页按学生今天需要处理的事情排序：提交状态、成绩反馈、互评任务和通知都会随操作更新。', '学生工作台', '<button class="btn btn-primary" onclick="go(\'submit\')">去提交作业</button><button class="btn btn-secondary" onclick="go(\'feedback\')">查看最新反馈</button>')}
        <div class="section-head"><div><h2>我的待办</h2><p>把提交、评分和互评状态放在首屏，减少漏交和漏看反馈。</p></div><button class="btn btn-ghost" onclick="go('assignments')">查看全部作业</button></div>
        <div class="grid grid-3">
          <div class="card card-blue interactive"><div class="icon-box">${icon.file}</div><h3>需求分析报告</h3><p class="desc">${submission ? `最新版本 v${submission.version} · ${formatProductTime(submission.submittedAt)}` : '课程：软件工程实践 · 截止：今晚 22:00'}</p><div class="progress"><span style="width:${submission ? 100 : 72}%"></span></div><div style="margin-top:16px">${submissionBadge}</div></div>
          <div class="card interactive"><div class="icon-box">${icon.edit}</div><h3>互评任务</h3><p class="desc">已完成 ${peerDone} 项，老师端可查看互评完成率。</p><div class="progress"><span style="width:${Math.min(100, peerDone * 50)}%"></span></div><div style="margin-top:16px"><span class="badge ${peerDone ? 'success' : 'warning'}">${peerDone ? '已开始' : '待提交'}</span></div></div>
          <div class="card interactive"><div class="icon-box">${icon.check}</div><h3>成绩反馈</h3><p class="desc">${grade ? `${gradeSourceLabel(grade.source)} · ${formatProductTime(grade.publishedAt)}` : '老师发布后会在这里出现。'}</p><div class="progress"><span style="width:${grade ? 100 : 0}%"></span></div><div style="margin-top:16px">${gradeBadge}</div></div>
        </div>
        <div class="section-head"><div><h2>课程提交与反馈</h2><p>从提交到评分、互评和通知，形成学生自己的学习记录。</p></div></div>
        <div class="grid grid-4"><div class="card"><div class="stat-number">${enrolledCourses}</div><div class="stat-label">已加入课程</div></div><div class="card"><div class="stat-number">${pendingSubmissions}</div><div class="stat-label">待提交作业</div></div><div class="card"><div class="stat-number">${pendingFeedback}</div><div class="stat-label">待查看反馈</div></div><div class="card card-blue"><div class="stat-number">${onTimeRate}%</div><div class="stat-label">按时提交率</div></div></div>
        <div class="split"><div class="card"><h3>最近提交</h3><div class="list" style="margin-top:16px">${submission ? renderProductSubmissionRows() : emptyState('暂无提交记录', '提交作业后，最新版本会显示在这里。', '<button class="btn btn-secondary" onclick="go(\'submit\')">去提交</button>')}</div></div><aside class="card card-blue"><h3>最新反馈</h3><div class="comment-box" style="margin-top:12px">${grade ? `${grade.score} / 100<br/>${escapeHtml(grade.comment || '老师已发布成绩。')}` : '暂无成绩反馈。老师发布后会同步到这里和通知中心。'}</div><button class="btn btn-dark" style="margin-top:16px" onclick="go('feedback')">查看反馈</button></aside></div>`;
    }
    function renderProductTeacherHome() {
      const submitted = productState.submissions.length;
      const graded = productState.grades.length;
      const pendingGrades = Math.max(0, submitted - graded);
      const peerDone = productState.peerReviews.filter(item => item.status === 'done').length;
      const aiPending = pendingAiSuggestions().length;
      const analytics = productState.teacherAnalytics;
      const courseCount = analytics ? 1 : 4;
      const studentCount = analytics ? analytics.totalStudents : 126;
      const pendingGradingCount = Math.max(0, analytics ? analytics.pendingGrading : pendingGrades);
      const rawGradingRate = analytics
        ? (analytics.submittedCount > 0 ? Math.round((analytics.gradedCount / analytics.submittedCount) * 100) : 0)
        : (submitted ? Math.round((graded / submitted) * 100) : 0);
      const gradingRate = Math.max(0, Math.min(100, rawGradingRate));
      const analyticsAvgScore = analytics ? analytics.avgScore : '--';
      const analyticsRiskCount = analytics ? analytics.riskStudentCount : '--';
      return `
        ${hero('用一个清晰工作台，掌握课程、提交和待评分', '老师/助教首页强调效率：快速建课、发布作业、查看提交、进入评分，并把 AI 建议和互评完成情况集中呈现。', '老师 / 助教工作台', '<button class="btn btn-primary" onclick="go(\'create\')">创建课程 / 发布作业</button><button class="btn btn-secondary" onclick="go(\'grade\')">处理待评分</button>')}
        <div class="section-head"><div><h2>课程教学概览</h2><p>先看提交、待评分、AI 建议和互评完成情况，再进入具体处理。</p></div></div>
        <div class="grid grid-4"><div class="card"><div class="stat-number">${courseCount}</div><div class="stat-label">负责 / 协助课程</div></div><div class="card"><div class="stat-number">${studentCount}</div><div class="stat-label">课程成员</div></div><div class="card card-blue"><div class="stat-number">${pendingGradingCount}</div><div class="stat-label">待评分提交</div></div><div class="card"><div class="stat-number">${gradingRate}%</div><div class="stat-label">当前作业评分率</div></div></div>
        <div class="split"><div class="card"><h3>待处理队列</h3><div class="list" style="margin-top:16px"><div class="assignment-row"><div><div class="row-title">学生提交</div><div class="meta"><span>${analytics ? `${analytics.submittedCount} 个提交版本` : `${submitted} 个提交版本`}</span><span class="badge ${pendingGradingCount ? 'warning' : 'success'}">${pendingGradingCount ? `${pendingGradingCount} 个待评分` : '已处理'}</span></div></div><button class="btn btn-secondary" onclick="go('grade')">进入评分</button></div><div class="assignment-row"><div><div class="row-title">AI 辅助批改建议</div><div class="meta"><span>${aiPending} 条建议记录</span><span class="badge warning">需老师确认</span></div></div><button class="btn btn-secondary" onclick="go('aiGrading')">查看 AI 建议</button></div><div class="assignment-row"><div><div class="row-title">互评完成情况</div><div class="meta"><span>已完成 ${peerDone} 项互评</span><span class="badge ${peerDone ? 'success' : 'warning'}">${peerDone ? '有记录' : '待推进'}</span></div></div><button class="btn btn-secondary" onclick="go('peerAssign')">查看互评</button></div></div></div><aside class="card card-blue"><h3>课程数据分析看板</h3>${analytics ? `<div class="grid grid-2" style="margin-top:8px;gap:8px"><div class="card" style="padding:10px"><div class="stat-number" style="font-size:22px">${analyticsAvgScore}</div><div class="stat-label">平均分</div></div><div class="card" style="padding:10px"><div class="stat-number" style="font-size:22px">${analytics.scoreDistribution ? analytics.scoreDistribution['90-100'] : 0}</div><div class="stat-label">90分以上</div></div><div class="card" style="padding:10px"><div class="stat-number" style="font-size:22px">${analyticsRiskCount}</div><div class="stat-label">需关注学生</div></div><div class="card" style="padding:10px"><div class="stat-number" style="font-size:22px">${analytics.submissionRate}%</div><div class="stat-label">提交率</div></div></div>` : `<div class="comment-box" style="margin-top:12px">${latestSubmission() ? `${escapeHtml(latestSubmission().assignmentTitle)}<br/>v${latestSubmission().version} · ${formatProductTime(latestSubmission().submittedAt)}<br/>${escapeHtml(latestSubmission().link)}` : '暂无新的学生提交。'}</div>`}<button class="btn btn-dark" style="margin-top:16px" onclick="go('grade')">处理提交</button></aside></div>`;
    }
    function renderProductAdminHome() {
      const auditTotal = productState.audit.length;
      const notices = productState.notifications.length;
      const activeEvents = auditTotal + notices;
      const analytics = productState.adminAnalytics;
      const activeCourses = analytics ? analytics.activeCourses : 32;
      const weeklyAssignments = analytics ? analytics.weeklyAssignments : productState.publishedAssignments;
      const atRiskCount = analytics ? analytics.atRiskCourses : 4;
      const successRate = analytics ? analytics.submissionSuccessRate : 91;
      const adminRows = productState.audit.length ? renderProductAuditLogs().rows : `<div class="assignment-row"><div><div class="row-title">暂无新的高影响操作</div><div class="meta"><span>发布、评分、互评和 AI 确认后会进入审计日志。</span><span class="badge success">正常</span></div></div><button class="btn btn-secondary" onclick="go('adminAuditLogs')">查看日志</button></div>`;
      return `
        ${hero('平台管理总览', '管理员端不参与具体作业批改，重点看全局运营：活跃事件、异常风险、通知流转和平台规则。', '管理员工作台', '<button class="btn btn-primary" onclick="go(\'adminRisks\')">处理风险预警</button><button class="btn btn-secondary" onclick="go(\'adminClasses\')">查看班级治理</button>')}
        <div class="section-head"><div><h2>平台关键指标</h2><p>管理员先看全局健康度，再下钻到班级、用户或规则配置。</p></div></div>
        <div class="grid grid-4 admin-kpi-grid"><div class="card"><div class="stat-number">${activeCourses}</div><div class="stat-label">活跃课程</div></div><div class="card"><div class="stat-number">${weeklyAssignments}</div><div class="stat-label">本周作业发布</div></div><div class="card card-blue"><div class="stat-number">${atRiskCount}</div><div class="stat-label">异常班级</div></div><div class="card"><div class="stat-number">${successRate}%</div><div class="stat-label">平台提交成功率</div></div></div>
        <div class="split content-stack admin-overview-split"><div class="card"><h3>运营动态</h3><div class="list" style="margin-top:16px">${adminRows}</div></div><aside class="card card-blue"><h3>平台治理提醒</h3><div class="comment-box" style="margin-top:12px">${analytics ? `当前活跃课程 ${activeCourses} 门，健康课程 ${analytics.healthyCourses} 门，异常班级 ${atRiskCount} 个，平均健康分 ${analytics.avgHealth}。审计日志 ${auditTotal} 条，通知 ${notices} 条。` : `当前本地业务事件 ${activeEvents} 条，审计日志 ${auditTotal} 条，通知 ${notices} 条。管理员可从风险和审计页继续下钻。`}</div><button class="btn btn-dark" style="margin-top:16px" onclick="go('adminAuditLogs')">查看审计日志</button></aside></div>`;
    }
    function renderProductGradePage() {
      const submissions = productState.submissions;
      const graded = submissions.filter(s => gradeForSubmission(s));
      const pending = submissions.filter(s => !gradeForSubmission(s));
      const pendingCount = pending.length;
      const gradedCount = graded.length;
      const scores = graded.map(s => gradeForSubmission(s)?.score || 0).filter(s => s > 0);
      const avgScore = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '--';
      const maxScore = scores.length ? Math.max(...scores) : '--';
      const minScore = scores.length ? Math.min(...scores) : '--';

      const queueRows = submissions.length
        ? submissions.map(s => {
            const g = gradeForSubmission(s);
            const isGraded = !!g;
            const statusClass = isGraded ? 'success' : 'warning';
            const statusText = isGraded ? `已评分 · ${g.score}分` : '待评分';
            const studentName = escapeHtml(s.studentName || '学生');
            return `<div class="assignment-row" data-grading-card data-status="${isGraded ? 'graded' : 'pending'}"><div><div class="row-title">${studentName} · ${escapeHtml(s.assignmentTitle)}</div><div class="meta"><span>${formatProductTime(s.submittedAt)}</span><span>v${s.version}</span><span class="badge ${statusClass}">${statusText}</span></div></div><div class="row-actions"><button class="btn btn-secondary" onclick="openSubmissionDetail('${s.id}')">查看提交详情</button><button class="btn btn-ghost" onclick="loadSubmissionForGrading('${s.id}')">载入评分</button></div></div>`;
          }).join('')
        : `<div class="assignment-row"><div><div class="row-title">暂无学生提交</div><div class="meta"><span>学生提交作业后会出现在这里，等待老师评分。</span><span class="badge">空队列</span></div></div></div>`;

      const firstSubmission = submissions[0];
      const detailStudent = firstSubmission ? escapeHtml(firstSubmission.studentName || '学生') : '--';
      const detailTitle = firstSubmission ? escapeHtml(firstSubmission.assignmentTitle) : '暂无提交';
      const detailVersion = firstSubmission ? `v${firstSubmission.version}` : '--';
      const detailLink = firstSubmission ? escapeHtml(firstSubmission.link || '未填写链接') : '--';
      const detailNote = firstSubmission ? escapeHtml(firstSubmission.note || '无说明') : '--';
      const detailFiles = (firstSubmission && firstSubmission.files && firstSubmission.files.length) ? firstSubmission.files.map(f => `<a href="${attachmentUrl(f)}" target="_blank" style="color:#2979FF">${escapeHtml(attachmentName(f))}</a>`).join('<br/>') : '无附件';
      const detailTime = firstSubmission ? formatProductTime(firstSubmission.submittedAt) : '--';

      return `
        <div class="section-head" style="margin-top:0"><div><span class="badge">老师评分</span><h2 style="margin-top:12px">提交详情 / 老师评分</h2><p>按学生查看提交内容、链接和说明，进入 Rubric 给分并写评语，学生随后能在反馈页查看。</p></div><div style="display:flex;gap:12px;flex-wrap:wrap"><button class="btn btn-secondary" onclick="toast('已切到上一份提交')">上一份</button><button class="btn btn-primary" onclick="toast('已切到下一份提交')">下一份</button></div></div>
        <div class="grid grid-4"><div class="card"><div class="stat-number">${pendingCount}</div><div class="stat-label">当前待评分</div></div><div class="card"><div class="stat-number">${avgScore}</div><div class="stat-label">平均分</div></div><div class="card"><div class="stat-number">${maxScore} / ${minScore}</div><div class="stat-label">最高分 / 最低分</div></div><div class="card card-blue"><div class="stat-number">${submissions.length}</div><div class="stat-label">提交总数</div></div></div>
        <div class="section-head"><div><h2>待评分统计</h2><p>先看整体提交量和评分进度，再逐份打分。</p></div></div>
        <div class="tabs"><button id="gradingFilterAll" class="tab-pill active" data-grading-status="all" onclick="filterGrading('all')">全部 ${submissions.length}</button><button class="tab-pill" data-grading-status="pending" onclick="filterGrading('pending')">未评分 ${pendingCount}</button><button class="tab-pill" data-grading-status="graded" onclick="filterGrading('graded')">已评分 ${gradedCount}</button></div>
        <div class="split"><div><div class="card"><h3>提交队列</h3><div class="list" style="margin-top:16px">${queueRows}</div><div id="gradingEmptyState" style="display:none">${emptyState('没有匹配的提交', '切换到「全部」查看当前作业的所有提交。')}</div></div></div>${renderSubmissionReviewPanel(firstSubmission)}</div>`;
    }

    function hydrateAssignmentDetail() {
      if (role !== 'teacher' && role !== 'admin') return;
      const analytics = (productState.assignmentAnalytics || {})[currentAssignmentId || 'assignment_001'];
      if (!analytics) return;
      // Update KPI cards
      const panels = document.querySelectorAll('#assignmentDetail .card .stat-number');
      // KPI layout: totalStudents, submittedCount, gradedCount, avgScore
      const kpiValues = [
        analytics.totalStudents,
        analytics.submittedCount,
        analytics.gradedCount,
        analytics.avgScore
      ];
      panels.forEach((el, i) => {
        if (i < kpiValues.length) {
          const suffix = i === 0 ? '' : i === 1 ? ` <span style="font-size:14px;color:#888">${analytics.submissionRate}%</span>` : i === 2 ? ` <span style="font-size:14px;color:#888">${analytics.gradedCount > 0 ? Math.round(analytics.gradedCount / (analytics.totalStudents || 1) * 100) : 0}%</span>` : ` / 100`;
          el.innerHTML = kpiValues[i] + suffix;
        }
      });
      // Update max/min/median cards
      const scoreCards = document.querySelectorAll('#assignmentDetail .grid.grid-3 .card .stat-number');
      if (scoreCards.length >= 3) {
        scoreCards[0].textContent = analytics.maxScore;
        scoreCards[1].textContent = analytics.minScore;
        scoreCards[2].textContent = `${analytics.median} / 100`;
      }
      // Update score distribution bars
      if (analytics.scoreDistribution) {
        const dist = analytics.scoreDistribution;
        const barRows = document.querySelectorAll('#gradeDistChart .bar-row');
        const keys = ['90-100', '80-89', '70-79', '60-69', '<60'];
        const totalGraded = analytics.gradedCount || 1;
        barRows.forEach((row, i) => {
          if (i < keys.length) {
            const count = dist[keys[i]] || 0;
            const pct = Math.round((count / totalGraded) * 100);
            const fill = row.querySelector('.bar-fill');
            const countEl = row.querySelector('.bar-count');
            if (fill) fill.style.width = pct + '%';
            if (countEl) countEl.textContent = count + '人';
          }
        });
      }
      // Update student submission list
      if (analytics.students) {
        const listParent = document.querySelector('#assignmentDetail [data-grade-submission]')?.parentElement;
        if (listParent) {
          listParent.innerHTML = analytics.students.map(stu => {
            const statusBadge = stu.status === 'graded'
              ? `<span class="badge success">${stu.score}分</span>`
              : stu.status === 'submitted'
                ? '<span class="badge warning">待评分</span>'
                : '<span class="badge neutral">缺交</span>';
            const actionBtn = stu.status === 'graded'
              ? `<button class="btn btn-ghost" onclick="go('grade')">查看详情</button>`
              : stu.status === 'submitted'
                ? `<button class="btn btn-primary" onclick="go('grade')">去评分</button>`
                : `<button class="btn btn-secondary" onclick="toast('已发送提醒给${stu.studentName}')">发送提醒</button>`;
            return `<div class="assignment-row" data-grade-submission data-status="${stu.status}"><div><div class="row-title">${stu.studentName}</div><div class="meta"><span>${stu.submittedAt ? `提交时间：${new Date(stu.submittedAt).toLocaleString('zh-CN')}` : '未提交'}</span><span>${stu.version || '--'}</span>${statusBadge}</div></div>${actionBtn}</div>`;
          }).join('');
        }
      }
    }
    function hydrateProductizedPages() {
      const studentHome = document.getElementById('studentHome');
      if (studentHome) studentHome.innerHTML = renderProductStudentHome();
      const teacherHome = document.getElementById('teacherHome');
      if (teacherHome) teacherHome.innerHTML = renderProductTeacherHome();
      const adminHome = document.getElementById('adminHome');
      if (adminHome) adminHome.innerHTML = renderProductAdminHome();
      hydrateAssignmentDetail();
      const submissionsPage = document.getElementById('mySubmissions');
      if (submissionsPage) submissionsPage.innerHTML = renderProductSubmissionsPage();
      const feedbackPage = document.getElementById('feedback');
      if (feedbackPage) feedbackPage.innerHTML = renderProductFeedbackPage();
      const peerReviewPage = document.getElementById('peerReview');
      if (peerReviewPage) peerReviewPage.innerHTML = renderProductPeerReviewPage();
      const peerAssignPage = document.getElementById('peerAssign');
      if (peerAssignPage) peerAssignPage.innerHTML = renderProductPeerAssignPage();
      const aiGradingPage = document.getElementById('aiGrading');
      if (aiGradingPage) aiGradingPage.innerHTML = renderProductAiGradingPage();
      const gradePage = document.getElementById('grade');
      if (gradePage) gradePage.innerHTML = renderProductGradePage();
      if (currentPage === 'grade' && typeof applyPendingAiGradeSuggestion === 'function') {
        setTimeout(applyPendingAiGradeSuggestion, 0);
      }
      const receipt = document.getElementById('submissionReceiptCard');
      if (receipt) {
        receipt.innerHTML = `<span class="badge ${latestSubmission() ? 'success' : 'warning'}">${latestSubmission() ? `已提交 v${latestSubmission().version}` : '等待提交'}</span><h3 style="margin-top:12px">提交凭证</h3><p class="desc">提交成功后给学生一个可追溯凭证，证明自己已经提交，也能知道后续是否还能修改。</p>${renderSubmissionReceiptGrid()}<div class="section-head"><div><h3>状态流转</h3><p>回执页让学生知道当前提交已经进入哪个环节。</p></div></div><div class="workflow"><div class="workflow-step" data-receipt-step="submitted"><div class="step-number">1</div><p class="desc">已提交：系统保存提交编号和当前版本。</p></div><div class="workflow-step" data-receipt-step="notified"><div class="step-number">2</div><p class="desc">通知确认：老师端提交队列和通知中心已同步。</p></div><div class="workflow-step" data-receipt-step="grading"><div class="step-number">3</div><p class="desc">等待评分：老师评分后进入成绩反馈页。</p></div></div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px"><button class="btn btn-secondary" onclick="viewSubmissionReceipt()">查看回执</button><button class="btn btn-secondary" onclick="editSubmittedWork()">可修改入口</button><button class="btn btn-ghost" onclick="downloadSubmissionReceipt()">下载提交凭证</button><button class="btn btn-primary" onclick="confirmSubmissionNotification()">通知确认</button></div>`;
      }
    }
    function applyProductAssignmentRows() {
      const assignmentRows = renderProductAssignmentRows();
      const assignmentList = document.querySelector('#assignments .list');
      if (assignmentRows && assignmentList) {
        assignmentList.innerHTML = `${assignmentRows}<div id="assignmentEmptyState" style="display:none">${emptyState('没有找到匹配的作业', '换个关键词，或切换到全部状态查看当前课程下的作业。')}</div>`;
      }
    }
    function notificationTypeFromTitle(title = '', body = '') {
      const text = `${title} ${body}`;
      const normalized = text.toLowerCase();
      if (text.includes('互评') || normalized.includes('peer review') || normalized.includes('peer')) return 'peer';
      if (text.includes('作业') || normalized.includes('assignment')) return 'assignment';
      if (text.includes('提交') || normalized.includes('submission')) return 'submission';
      if (text.includes('成绩') || text.includes('评分') || normalized.includes('grade')) return 'grade';
      if (text.includes('风险') || normalized.includes('risk')) return 'risk';
      return 'system';
    }
    function localizeNotificationTitle(title = '') {
      const normalized = String(title).toLowerCase();
      if (normalized.includes('new assignment published')) return '新作业已发布';
      if (normalized.includes('new submission received')) return '收到新的作业提交';
      if (normalized.includes('peer review submitted')) return '学生已提交互评';
      if (normalized.includes('new peer review assignment')) return '互评任务已发布';
      if (normalized.includes('grade published')) return '成绩已发布';
      return title;
    }
    function localizeNotificationBody(body = '') {
      return String(body)
        .replace(/ has been published\.$/, ' 已发布。')
        .replace(/^(.+) submitted (.+) v(\d+)\.$/, '$1 提交了 $2 v$3。')
        .replace(/^(.+) completed peer review for (.+)\.$/, '$1 已完成对 $2 的互评。')
        .replace(/^You have been assigned to review a peer's submission\.$/, '老师已发布互评任务，请到互评中心查看被分配的作品。')
        .replace(/^(.+) grade has been published: (.+)\.$/, '$1 成绩已发布：$2 分。');
    }
    function targetPageFromNotification(item) {
      const type = notificationTypeFromTitle(item.title, item.body);
      if (type === 'assignment') return 'assignmentDetail';
      if (type === 'submission') return role === 'teacher' ? 'grade' : 'submit';
      if (type === 'grade') return 'feedback';
      if (type === 'peer') return role === 'teacher' ? 'peerAssign' : 'peerReview';
      if (type === 'risk') return 'adminRisks';
      return 'notifications';
    }
    function renderProductNotifications() {
      const seed = [
        { id: 'seed-n1', role: 'student', title: '作业发布通知：需求分析报告已发布', body: '事件来源：老师发布作业', read: false, createdAt: Date.now() - 3600000 },
        { id: 'seed-n2', role: 'student', title: '评分完成通知：数据库建模练习已评分', body: '事件来源：老师发布成绩', read: false, createdAt: Date.now() - 7200000 },
        { id: 'seed-n3', role: 'admin', title: '管理员风险提醒：软件工程实践提交率低于 60%', body: '事件来源：平台风险预警', read: false, createdAt: Date.now() - 86400000 },
      ];
      const list = [...productState.notifications, ...seed].filter(item => item.role === role || item.role === 'all');
      const unread = list.filter(item => !item.read).length;
      const studentTodo = list.filter(item => item.role === 'student').length;
      const teacherTodo = list.filter(item => item.role === 'teacher').length;
      const adminTodo = list.filter(item => item.role === 'admin').length;
      const rows = list.length ? list.map(item => {
        const type = notificationTypeFromTitle(item.title, item.body);
        const badge = item.read ? '<span class="badge success">已读</span>' : '<span class="badge warning">未读</span>';
        const defaultHidden = item.read ? ' style="display:none"' : '';
        return `<div class="assignment-row" data-notification-id="${item.id}" data-notification-type="${type}" data-notification-read="${item.read ? 'true' : 'false'}"${defaultHidden}><div><div class="row-title">${escapeHtml(localizeNotificationTitle(item.title))}</div><div class="meta"><span>${escapeHtml(localizeNotificationBody(item.body || '业务事件'))}</span><span>${formatProductTime(item.createdAt)}</span>${badge}</div></div><button class="btn btn-secondary" onclick="jumpFromNotification('${targetPageFromNotification(item)}','${item.id}')">查看</button></div>`;
      }).join('') : emptyState('暂无通知', '当前没有新的截止提醒、评分反馈或老师端预警。有新动态时会出现在这里。');
      return {
        unread,
        studentTodo,
        teacherTodo,
        adminTodo,
        rows,
      };
    }
    function renderProductAuditLogs() {
      const seed = [
        { id: 'seed-a1', actor: '王老师', action: '截止时间修改', target: '需求分析报告从 20:00 调整到 22:00', createdAt: Date.now() - 2800000 },
        { id: 'seed-a2', actor: '运营负责人', action: '课程归档', target: '需求访谈训练', createdAt: Date.now() - 10800000 },
      ];
      const list = [...productState.audit, ...seed];
      const highActions = ['发布成绩', 'AI 建议确认发布', '课程归档', '截止时间修改', 'publish_grade', 'publish_assignment'];
      const highCount = list.filter(item => highActions.includes(item.action)).length;
      const rows = list.map(item => {
        const action = String(item.action || '');
        const high = highActions.includes(action);
        const type = action.includes('权限') ? 'permission' : action.includes('风险') || action.includes('risk') ? 'risk' : action.includes('发布') || action.includes('publish') ? 'config' : 'class';
        return `<div class="assignment-row" data-audit-type="${type}" data-audit-severity="${high ? 'high' : 'medium'}"><div><div class="row-title">${item.action}：${item.target}</div><div class="meta"><span>操作者：${item.actor}</span><span>${formatProductTime(item.createdAt)}</span><span class="badge ${high ? 'warning' : ''}">${high ? '高影响操作' : '中影响'}</span></div></div><button class="btn btn-secondary" onclick="openAuditDetail()">详情</button></div>`;
      }).join('');
      return { total: list.length, highCount, rows };
    }
