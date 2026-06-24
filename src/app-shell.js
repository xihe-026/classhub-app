// Application shell controls: navigation, role switching, and auth view state.
    function setActiveNav(id) {
      document.querySelectorAll('.side-item').forEach(btn => btn.classList.toggle('active', btn.dataset.page === id));
    }
    function defaultDashboardPage() {
      return dashboardPageByRole[role] || 'studentHome';
    }
    function resolveTopPage(page) {
      if (page === 'dashboard') return defaultDashboardPage();
      return page;
    }
    function setActiveTopNav(id) {
      document.querySelectorAll('[data-top-nav]').forEach(btn => {
        const page = btn.dataset.topPage;
        const isActive = page === id || (page === 'dashboard' && id === defaultDashboardPage());
        btn.classList.toggle('active', isActive);
      });
    }
    function bindTopNavigation() {
      document.querySelectorAll('[data-top-nav]').forEach(btn => {
        btn.addEventListener('click', () => go(resolveTopPage(btn.dataset.topPage)));
      });
    }
    function renderNav() {
      const html = navs[role].map(([id,label,svg]) => `<button class="side-item" data-page="${id}" onclick="go('${id}')">${svg}<span>${label}</span></button>`).join('');
      const utilityHtml = utilityNavs.map(([id,label,svg]) => `<button class="side-item" data-page="${id}" onclick="go('${id}')">${svg}<span>${label}</span></button>`).join('');
      document.getElementById('sideNav').innerHTML = html;
      document.getElementById('utilityNav').innerHTML = utilityHtml;
      document.getElementById('mobileMenu').innerHTML = html + utilityHtml;
      document.querySelectorAll('#mobileMenu .side-item').forEach(btn => btn.onclick = () => go(btn.dataset.page));
      updateRoleSwitchHint();
      setActiveNav(currentPage);
    }
    function updateRoleSwitchHint() {
      const roleLabels = { student: '学生端', teacher: '老师 / 助教端', admin: '管理员端' };
      const allRoles = ['student', 'teacher', 'admin'];
      const currentBadge = document.getElementById('currentRoleBadge');
      const hint = document.getElementById('roleSwitchHint');
      if (currentBadge) currentBadge.textContent = roleLabels[role] || '学生端';
      if (!hint) return;
      if (!isLoggedIn) {
        hint.innerHTML = '';
        return;
      }
      const links = allRoles
        .filter(nextRole => nextRole !== role)
        .map(nextRole => `<button class="role-switch-link" onclick="requestRoleLogin('${nextRole}')">${roleLabels[nextRole]}</button>`)
        .join(' / ');
      hint.innerHTML = `切换身份：${links}`;
    }
    function showAssignmentDetail(id) {
      currentAssignmentId = id;
      go('assignmentDetail');
    }
    function go(id) {
      const target = document.getElementById(id);
      const resolvedId = target ? id : defaultDashboardPage();
      const resolvedTarget = target || document.getElementById(resolvedId);
      document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      if (resolvedTarget) resolvedTarget.classList.add('active');
      currentPage = resolvedId;
      setActiveNav(resolvedId);
      setActiveTopNav(resolvedId);
      if (isLoggedIn) setHeaderMode(true);
      syncPageData(resolvedId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function syncPageData(pageId) {
      if (!isLoggedIn || !window.ProductStore && typeof ProductStore === 'undefined') return;
      if (['studentHome', 'teacherHome', 'assignments', 'mySubmissions', 'feedback', 'grade'].includes(pageId)) {
        ProductStore.syncCoreData(role).then(result => {
          if (result.mode === 'api' && currentPage === pageId) {
            saveProductState();
            renderPages();
            updateProductStateBadges();
          }
        }).catch(() => {});
      }
      if (pageId === 'notifications') {
        ProductStore.listNotifications(role).then(result => {
          if (result.mode === 'api' && currentPage === 'notifications') {
            saveProductState();
            renderPages();
            updateProductStateBadges();
          }
        }).catch(() => {});
      }
      if (pageId === 'adminAuditLogs' && role === 'admin') {
        ProductStore.listAuditLogs().then(result => {
          if (result.mode === 'api' && currentPage === 'adminAuditLogs') {
            saveProductState();
            renderPages();
            updateProductStateBadges();
          }
        }).catch(() => {});
      }
      // Analytics sync for Dashboard pages
      if (pageId === 'teacherHome' && (role === 'teacher' || role === 'admin')) {
        ProductStore.fetchTeacherAnalytics().then(result => {
          if (result.mode === 'api' && currentPage === 'teacherHome') {
            saveProductState();
            renderPages();
          }
        }).catch(() => {});
      }
      if (pageId === 'studentHome' && (role === 'student')) {
        ProductStore.fetchStudentAnalytics().then(result => {
          if (result.mode === 'api' && currentPage === 'studentHome') {
            saveProductState();
            renderPages();
          }
        }).catch(() => {});
      }
      if (['adminHome', 'adminClasses', 'adminRisks'].includes(pageId) && role === 'admin') {
        ProductStore.fetchAdminAnalytics().then(result => {
          if (result.mode === 'api' && currentPage === pageId) {
            saveProductState();
            renderPages();
          }
        }).catch(() => {});
      }
      if (pageId === 'assignmentDetail' && (role === 'teacher' || role === 'admin')) {
        const aid = currentAssignmentId || 'assignment_001';
        ProductStore.fetchAssignmentScoreDistribution(aid).then(result => {
          if (result.mode === 'api' && currentPage === 'assignmentDetail') {
            saveProductState();
            renderPages();
          }
        }).catch(() => {});
      }
    }
    function requestRoleLogin(nextRole) {
      if (nextRole === role) return;
      pendingLoginRole = nextRole;
      renderRoleLoginConfirm(nextRole);
      go('roleLoginConfirm');
    }
    function renderRoleLoginConfirm(nextRole) {
      const roleLabels = { student: '学生端', teacher: '老师 / 助教端', admin: '管理员端' };
      const targetLabel = roleLabels[nextRole] || '学生端';
      const currentLabel = roleLabels[role] || '学生端';
      const targetDesc = nextRole === 'student'
        ? '登录学生端后，可以查看作业、提交文档、查看成绩反馈。'
        : nextRole === 'teacher'
          ? '登录老师 / 助教端后，可以创建课程、发布作业、查看提交并评分。'
          : '登录管理员端后，可以查看系统总览、治理课程、管理账号和处理风险预警。';
      document.getElementById('roleLoginConfirm').innerHTML = `
        <div class="hero">
          <div>
            <span class="eyebrow">Role Verification</span>
            <h1>是否登录${targetLabel}？</h1>
            <p>你当前在${currentLabel}。为了避免无鉴权跨角色切换，需要先确认，再回到登录页选择${targetLabel}账号。</p>
            <div class="hero-actions">
              <button class="btn btn-primary" onclick="confirmRoleLogin()">确认，去登录${targetLabel}</button>
              <button class="btn btn-secondary" onclick="cancelRoleLogin()">取消，留在当前端</button>
            </div>
          </div>
          <div class="hero-panel">
            <div class="panel-top"><div class="signal"><span></span>Permission check</div><span class="badge dark">${targetLabel}</span></div>
            <div class="mock-card"><strong>为什么要重新登录？</strong><div class="mock-line blue" style="width:78%"></div><div class="mock-line" style="width:62%"></div><p style="color:#CBD5E1;line-height:1.6;margin:12px 0 0">学生端和老师端权限不同，发布作业、评分等能力需要对应身份确认。</p></div>
            <div class="mock-card"><strong>${targetLabel}可用能力</strong><p style="color:#CBD5E1;line-height:1.6;margin:12px 0 0">${targetDesc}</p></div>
          </div>
        </div>`;
    }
    function confirmRoleLogin() {
      const nextRole = pendingLoginRole || 'student';
      selectLoginRole(nextRole);
      switchAuthMode('login');
      showLogin();
      toast(nextRole === 'student' ? '请登录学生端账号' : nextRole === 'teacher' ? '请登录老师/助教端账号' : '请登录管理员端账号');
    }
    function cancelRoleLogin() {
      pendingLoginRole = null;
      go(defaultDashboardPage());
    }
    function setHeaderMode(isLoggedIn) {
      document.querySelectorAll('.app-only').forEach(el => {
        el.style.display = isLoggedIn ? '' : 'none';
      });
      updateRoleSwitchHint();
    }
    function openProductIntro() {
      document.getElementById('loginView').style.display = 'none';
      document.getElementById('appView').style.display = 'block';
      setHeaderMode(isLoggedIn);
      renderNav();
      go('productIntro');
    }
    function showLogin() {
      isLoggedIn = false;
      document.getElementById('loginView').style.display = 'grid';
      document.getElementById('appView').style.display = 'none';
      setHeaderMode(false);
      window.scrollTo({top:0, behavior:'smooth'});
    }
    function showApp(nextRole = 'student', page = null) {
      isLoggedIn = true;
      document.getElementById('loginView').style.display = 'none';
      document.getElementById('appView').style.display = 'block';
      setHeaderMode(true);
      role = nextRole;
      currentPage = page || defaultDashboardPage();
      renderPages();
      renderNav();
      updateRoleSwitchHint();
      go(currentPage);
      updateProductStateBadges();
    }
    function switchAuthMode(nextMode) {
      authMode = nextMode;
      document.querySelectorAll('[data-auth-tab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.authTab === nextMode);
      });
      document.querySelectorAll('[data-auth-panel]').forEach(panel => {
        panel.classList.toggle('active', panel.dataset.authPanel === nextMode);
      });
    }
    function selectLoginRole(nextRole) {
      selectedLoginRole = nextRole;
      document.querySelectorAll('[data-login-role]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.loginRole === nextRole);
      });
      const account = document.getElementById('account');
      const submit = document.getElementById('loginSubmit');
      const registerSubmit = document.getElementById('registerSubmit');
      const adminApprovalNotice = document.getElementById('adminApprovalNotice');
      if (adminApprovalNotice) adminApprovalNotice.classList.toggle('show', nextRole === 'admin');
      if (nextRole === 'teacher') {
        account.value = 'teacher@classhub.com';
        submit.textContent = '以老师 / 助教身份进入';
        registerSubmit.textContent = '注册并以老师 / 助教身份进入';
      } else if (nextRole === 'admin') {
        account.value = 'admin@classhub.com';
        submit.textContent = '以管理员身份进入';
        registerSubmit.textContent = '提交管理员审批申请';
      } else {
        account.value = 'student@classhub.com';
        submit.textContent = '以学生身份进入';
        registerSubmit.textContent = '注册并以学生身份进入';
      }
    }
