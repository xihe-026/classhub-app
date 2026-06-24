// Product state layer extracted from the original productized prototype.
const PRODUCT_STORAGE_KEY = 'classhub_productized_state_v1';
const defaultProductState = () => ({
  assignments: [],
  submissions: [],
  grades: [],
  peerReviews: [],
  notifications: [],
  audit: [],
  aiSuggestions: [],
  publishedAssignments: 0,
  teacherAnalytics: null,
  studentAnalytics: null,
  adminAnalytics: null,
  assignmentAnalytics: {},
});
let productState = loadProductState();
function loadProductState() {
  try {
    const raw = localStorage.getItem(PRODUCT_STORAGE_KEY);
    return raw ? { ...defaultProductState(), ...JSON.parse(raw) } : defaultProductState();
  } catch (error) {
    return defaultProductState();
  }
}
function saveProductState() {
  localStorage.setItem(PRODUCT_STORAGE_KEY, JSON.stringify(productState));
  updateProductStateBadges();
}
function productId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;
}
function addProductNotification(targetRole, title, body) {
  productState.notifications.unshift(createNotification({ role: targetRole, title, body }));
}
function addProductAudit(action, target) {
  const actor = role === 'teacher' ? CURRENT_USER.teacherName : role === 'admin' ? CURRENT_USER.adminName : CURRENT_USER.studentName;
  productState.audit.unshift(createAuditLog({ actor, action, target }));
}
function updateProductStateBadges() {
  const submissionBadge = document.querySelector('#submissionReceiptCard .badge');
  if (submissionBadge && productState.submissions.length) submissionBadge.textContent = `已提交 v${productState.submissions[0].version}`;
  const feedbackScore = document.querySelector('#feedbackScoreSummary h2');
  if (feedbackScore && productState.grades.length) feedbackScore.textContent = `${productState.grades[0].score} / 100`;
  document.querySelectorAll('[data-product-count]').forEach(el => {
    const key = el.dataset.productCount;
    if (key === 'submissions') el.textContent = productState.submissions.length;
    if (key === 'grades') el.textContent = productState.grades.length;
    if (key === 'peerReviews') el.textContent = productState.peerReviews.filter(item => item.status === 'done').length;
    if (key === 'notifications') el.textContent = productState.notifications.filter(item => item.role === role || item.role === 'all').length;
  });
}
