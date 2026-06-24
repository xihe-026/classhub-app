    let role = 'student';
    let currentPage = 'studentHome';
    let currentAssignmentId = null;
    let selectedLoginRole = 'student';
    let pendingLoginRole = null;
    let authMode = 'login';
    let isLoggedIn = false;
    let pendingConfirmAction = null;

    renderPages();
    renderNav();
    bindTopNavigation();
    updateProductStateBadges();
    showLogin();
  
