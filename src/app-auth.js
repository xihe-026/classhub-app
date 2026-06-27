// Auth, form validation, and button-loading helpers extracted from app.js.
    function clearFieldErrors(scope = document) {
      scope.querySelectorAll('.field.invalid, textarea.invalid, select.invalid').forEach(field => field.classList.remove('invalid'));
      scope.querySelectorAll('[data-error-for]').forEach(error => error.textContent = '');
    }
    function setFieldError(fieldId, message) {
      const field = document.getElementById(fieldId);
      const error = document.querySelector(`[data-error-for="${fieldId}"]`);
      if (field) field.classList.add('invalid');
      if (error) error.textContent = message;
    }
    function isValidEmail(value) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    }
    function validateLoginForm() {
      clearFieldErrors(document.querySelector('[data-auth-panel="login"]'));
      const account = document.getElementById('account').value.trim();
      const password = document.getElementById('password').value.trim();
      let ok = true;
      if (!account) { setFieldError('account', '请输入账号或邮箱'); ok = false; }
      if (account && account.includes('@') && !isValidEmail(account)) { setFieldError('account', '请输入正确的邮箱格式'); ok = false; }
      if (!password) { setFieldError('password', '请输入密码'); ok = false; }
      if (password && password.length < 6) { setFieldError('password', '密码至少需要 6 位'); ok = false; }
      return ok;
    }
    function validateRegisterForm() {
      clearFieldErrors(document.querySelector('[data-auth-panel="register"]'));
      const name = document.getElementById('registerName').value.trim();
      const account = document.getElementById('registerAccount').value.trim();
      const password = document.getElementById('registerPassword').value.trim();
      let ok = true;
      if (!name) { setFieldError('registerName', '请输入姓名'); ok = false; }
      if (!account) { setFieldError('registerAccount', '请输入账号或邮箱'); ok = false; }
      if (account && !isValidEmail(account)) { setFieldError('registerAccount', '请输入正确的邮箱格式'); ok = false; }
      if (!password) { setFieldError('registerPassword', '请输入密码'); ok = false; }
      if (password && password.length < 6) { setFieldError('registerPassword', '密码至少需要 6 位'); ok = false; }
      return ok;
    }
    function withButtonLoading(buttonId, loadingText, action) {
      const button = document.getElementById(buttonId);
      if (!button) { action(); return; }
      const originalText = button.textContent;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.textContent = loadingText;
      window.setTimeout(() => {
        Promise.resolve(action()).finally(() => {
          button.disabled = false;
          button.removeAttribute('aria-busy');
          button.textContent = originalText;
        });
      }, 360);
    }
    function loginBySelectedRole() {
      if (!validateLoginForm()) { toast('请先修正登录信息', 'error'); return; }
      withButtonLoading('loginSubmit', '正在登录...', async () => {
        try {
          await ProductStore.login({
            email: document.getElementById('account').value.trim(),
            password: document.getElementById('password').value.trim(),
            role: selectedLoginRole,
          });
          showApp(selectedLoginRole);
        } catch (error) {
          if (error.status === 401 || error.status === 403) {
            toast('账号、密码或选择的身份不匹配，请确认后重试', 'error');
            return;
          }
          toast('后端不可用，已使用本地演示模式进入', 'warning');
          showApp(selectedLoginRole);
        }
      });
    }
    async function registerBySelectedRole() {
      if (!validateRegisterForm()) { toast('请先修正注册信息'); return; }
      if (selectedLoginRole === 'admin') {
        submitAdminApprovalRequest();
        return;
      }
      await withButtonLoading('registerSubmit', '正在注册...', async () => {
        try {
          const session = await ProductStore.login({
            email: document.getElementById('registerAccount').value.trim(),
            password: document.getElementById('registerPassword').value.trim(),
            role: selectedLoginRole,
          });
          saveApiSession(session);
          toast('注册成功，已创建账号', 'success');
          showApp(selectedLoginRole);
          return;
        } catch (loginErr) {
          // Login failed (not registered yet), try register API
        }
        try {
          const response = await fetch('/api/v1/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: document.getElementById('registerName').value.trim(),
              email: document.getElementById('registerAccount').value.trim(),
              password: document.getElementById('registerPassword').value.trim(),
              role: selectedLoginRole,
            }),
          });
          const payload = await response.json();
          if (!response.ok) {
            toast(payload?.error?.message || '注册失败，请重试', 'error');
            return;
          }
          saveApiSession(payload.data);
          toast('注册成功，已创建账号', 'success');
          showApp(selectedLoginRole);
        } catch (error) {
          toast('后端不可用，已使用本地演示模式', 'warning');
          showApp(selectedLoginRole);
        }
      });
    }
    function submitAdminApprovalRequest() {
      withButtonLoading('registerSubmit', '正在提交...', () => {
        toast('管理员注册申请已提交，等待第一管理员审批', 'success');
        switchAuthMode('login');
      });
    }
    function validateAssignmentForm() {
      const form = document.getElementById('assignmentForm');
      if (form) clearFieldErrors(form);
      const title = document.getElementById('assignmentTitle')?.value.trim() || '';
      const description = document.getElementById('assignmentDescription')?.value.trim() || '';
      const score = Number(document.getElementById('assignmentScore')?.value || 0);
      const deadline = document.getElementById('assignmentDeadline')?.value || '';
      let ok = true;
      if (!title) { setFieldError('assignmentTitle', '请输入作业标题'); ok = false; }
      if (!description) { setFieldError('assignmentDescription', '请输入作业说明'); ok = false; }
      if (!score || score <= 0) { setFieldError('assignmentScore', '满分必须大于 0'); ok = false; }
      if (!deadline) { setFieldError('assignmentDeadline', '请选择截止时间'); ok = false; }
      return ok;
    }
