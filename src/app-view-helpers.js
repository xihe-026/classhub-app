// View helpers and list filters extracted from app.js.
    function emptyState(title, desc, actionHtml = '') {
      return `<div class="empty-state"><div class="icon-box">${icon.file}</div><h3>${title}</h3><p>${desc}</p>${actionHtml ? `<div>${actionHtml}</div>` : ''}</div>`;
    }
    function updateAssignmentVisibility() {
      const search = (document.getElementById('assignmentSearch')?.value || '').trim().toLowerCase();
      const active = document.querySelector('[data-assignment-status].active')?.dataset.assignmentStatus || 'all';
      const cards = Array.from(document.querySelectorAll('[data-assignment-card]'));
      let visibleCount = 0;
      cards.forEach(card => {
        const title = (card.dataset.title || '').toLowerCase();
        const status = card.dataset.status || '';
        const matchedStatus = active === 'all' || status === active;
        const matchedSearch = !search || title.includes(search);
        const visible = matchedStatus && matchedSearch;
        card.style.display = visible ? '' : 'none';
        if (visible) visibleCount += 1;
      });
      const empty = document.getElementById('assignmentEmptyState');
      if (empty) empty.style.display = visibleCount ? 'none' : 'grid';
    }
    function filterAssignments(status) {
      document.querySelectorAll('[data-assignment-status]').forEach(btn => btn.classList.toggle('active', btn.dataset.assignmentStatus === status));
      updateAssignmentVisibility();
    }
    function searchAssignments() {
      updateAssignmentVisibility();
    }
    function renderSubmissionStateCards() {
      const states = [
        ['notSubmitted', '未提交', '还没有提交文档，主操作应该是去提交。', 'warning'],
        ['submitted', '已提交', '已生成提交回执，可查看当前提交。', 'success'],
        ['editable', '已提交，可修改', '截止前允许替换链接和说明。', 'warning'],
        ['closed', '已截止', '超过截止时间后只允许查看，不允许修改。', 'neutral'],
        ['graded', '已评分', '老师已发布成绩，可进入反馈页查看。', 'success']
      ];
      return `
        <div class="assignment-row" data-submission-state="notSubmitted"><div><div class="row-title">未提交</div><div class="meta"><span>还没有提交文档，主操作应该是去提交。</span><span class="badge warning">未提交</span></div></div></div>
        <div class="assignment-row" data-submission-state="submitted"><div><div class="row-title">已提交</div><div class="meta"><span>已生成提交回执，可查看当前提交。</span><span class="badge success">已提交</span></div></div></div>
        <div class="assignment-row" data-submission-state="editable"><div><div class="row-title">已提交，可修改</div><div class="meta"><span>截止前允许替换链接和说明。</span><span class="badge warning">可修改</span></div></div></div>
        <div class="assignment-row" data-submission-state="closed"><div><div class="row-title">已截止</div><div class="meta"><span>超过截止时间后只允许查看，不允许修改。</span><span class="badge neutral">已截止</span></div></div></div>
        <div class="assignment-row" data-submission-state="graded"><div><div class="row-title">已评分</div><div class="meta"><span>老师已发布成绩，可进入反馈页查看。</span><span class="badge success">已评分</span></div></div></div>`;
    }
    function filterGrading(status) {
      document.querySelectorAll('[data-grading-status]').forEach(btn => btn.classList.toggle('active', btn.dataset.gradingStatus === status));
      const cards = Array.from(document.querySelectorAll('[data-grading-card]'));
      let visibleCount = 0;
      cards.forEach(card => {
        const cardStatus = card.dataset.status || '';
        const visible = status === 'all' || cardStatus === status;
        card.style.display = visible ? '' : 'none';
        if (visible) visibleCount += 1;
      });
      const empty = document.getElementById('gradingEmptyState');
      if (empty) empty.style.display = visibleCount ? 'none' : 'grid';
    }

    function filterGradeSubmissions(status) {
      const cards = Array.from(document.querySelectorAll('[data-grade-submission]'));
      cards.forEach(card => {
        const cardStatus = card.dataset.status || '';
        card.style.display = status === 'all' || cardStatus === status ? '' : 'none';
      });
    }

