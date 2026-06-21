const icon = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10.5V20h14v-9.5"/><path d="M9 20v-6h6v6"/></svg>',
  course: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-1.5Z"/><path d="M8 7h7"/><path d="M8 11h6"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16V9"/><path d="M13 16V6"/><path d="M18 16v-4"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
};

const navs = {
  student: [
    ['studentHome', '首页', icon.home], ['course', '课程详情', icon.course], ['assignments', '作业列表', icon.file], ['assignmentDetail', '作业详情', icon.file], ['submit', '作业提交', icon.send], ['mySubmissions', '我的提交', icon.file], ['peerReview', '互评中心', icon.users], ['feedback', '成绩反馈', icon.check], ['qaBot', '课程答疑', icon.bell], ['notifications', '通知中心', icon.bell], ['studentAnnouncements', '公告中心', icon.bell], ['profile', '个人中心', icon.user]
  ],
  teacher: [
    ['teacherHome', '首页', icon.home], ['create', '创建/发布', icon.edit], ['course', '课程详情', icon.course], ['members', '成员管理', icon.users], ['assignments', '作业列表', icon.file], ['assignmentDetail', '作业详情', icon.file], ['grade', '提交评分', icon.check], ['aiGrading', 'AI 辅助批改', icon.chart], ['peerAssign', '互评分配', icon.users], ['notifications', '通知中心', icon.bell], ['profile', '个人中心', icon.user]
  ],
  admin: [
    ['adminHome', '系统总览', icon.chart], ['adminClasses', '班级治理', icon.course], ['adminUsers', '用户与权限', icon.users], ['adminRisks', '风险预警', icon.bell], ['adminSettings', '系统规则', icon.edit], ['adminAuditLogs', '审计日志', icon.file], ['adminComplianceReports', '合规报表', icon.chart], ['adminAnnouncements', '系统公告', icon.bell], ['notifications', '通知中心', icon.bell], ['profile', '个人中心', icon.user]
  ]
};

const utilityNavs = [
  ['settings', '设置', icon.user], ['appFeedback', '应用与反馈', icon.bell]
];

const dashboardPageByRole = { student: 'studentHome', teacher: 'teacherHome', admin: 'adminHome' };
