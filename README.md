# ClassHub — 班级作业协作平台

ClassHub 是一个课程作业全流程协作平台，覆盖发布、提交、互评、评分、AI 辅助批改、通知、审计日志和数据分析。当前版本为静态前端 + Node.js 后端，支持本地部署演示。

## 开发历程

### 第 0 阶段：产品规划与原型设计（2026-05-31 ~ 06-09）

| 日期 | 里程碑 |
|------|--------|
| 05-31 | 梳理课程大作业 PPT/DOCX 需求；生成 v1/v2/v3 PRD 产品需求文档；制作高保真 HTML 交互原型；生成页面功能清单和超详细页面拆解 v1-v3 |
| 06-01 | 修复原型登录页顶部导航角色泄露问题 |
| 06-04 | 优化登录流程（身份选择卡/导航切换/确认跳转）；新增通知中心、成员管理、我的提交页面；修复产品介绍页返回后导航消失 bug；实现移动端适配、表单验证、作业筛选空状态、作业详情页增强、老师评分页升级、confirm modal 与多类型 toast |
| 06-05 | 成绩反馈页增强：Rubric 分项明细、追问闭环 |
| 06-06 | 课程详情页升级为班级中枢；完成管理员端完整页面；作业发布流程增强；提交详情/回执/追问闭环；通知中心联动；版本历史；学生学习档案；课程数据分析看板；审计日志 |
| 06-07 | 管理员合规报表、平台公告、学生公告中心、已读统计；演示路径总控台；临时文件清理；登录页视觉修复（对齐/透明度/层级）；退出确认；角色切换交互；管理员审批机制；全局卡片间距整理；学生端权限收口；业务文案课程化；全页面问题审计并修复原型/UI 口吻残留 |
| 06-08 | 三端验收收尾：契约测试 90 项通过、自动点击验收 20 项通过 |
| 06-09 | 生成最终完整 PRD；修复老师评分页动态化；实现文件上传功能（PDF/Word/ZIP，50MB 上限） |

### 第 1 阶段：后端搭建 + 全栈对接（2026-06-09 ~ 06-24）

| 日期 | 里程碑 |
|------|--------|
| 06-09 | 搭建 Node.js 后端 server.js，实现 JSON 文件持久化 |
| 06-24 | 注册与数据隔离修复（按 userId 隔离 localStorage）；教师端/学生端首页动态化（统计卡片实时计算）；剩余 5 个硬编码页面全面动态化；教师端按钮角色感知；提交按钮无反应修复（readFileAsBase64 缺失）；stale token 验证修复；ensureSession 重试 + syncPageData 重试；回退到 Gitee 旧版本并恢复修复 |

### 第 2 阶段：核心功能补齐（2026-06-24）

- **互评机制**：后端新增 peer-reviews / peer-assignments API，前端接入
- **用户注册**：POST /api/v1/auth/register，新用户可正常登录提交
- **作业详情页按角色渲染**：教师端显示评分统计 + 分数分布柱状图 + 学生提交列表
- **通知未读状态修复**：查看通知后自动标记已读并更新侧边栏计数

### 第 3 阶段：数据分析 + AI 初评（2026-06-24 ~ 06-25）

- **数据分析 Dashboard**：新增 4 个 Analytics API（教师/学生/管理员/作业级），前端全部接入替代硬编码
- **作业详情"未提交"bug 修复**：前端硬编码 assignment_001 + 后端 createdAt/submittedAt 字段名错误
- **AI 初评建议**：新增 POST /api/v1/submissions/{id}/ai-suggestions，前端 runAiGrading/applyAiSuggestion 接后端

## 项目结构

```
classhub-app/
  index.html                前端入口（SPA）
  start.bat                 一键启动脚本
  server.js                 后端服务（Node.js，纯原生无框架）
  package.json              npm 脚本
  data/
    classhub-db.json        运行时数据库（用户/作业/提交/评分/互评/AI建议）
  src/
    app.js                  全局状态和初始化
    app-auth.js             登录/注册鉴权
    app-shell.js            页面路由和导航
    app-pages.js            页面模板渲染
    app-services.js         API 调用层（ProductStore）
    app-actions.js          用户交互处理
    app-models.js           数据模型工厂函数
    product-renderers.js    动态页面注入渲染
    app-view-helpers.js     视图辅助函数
    state.js                localStorage 状态管理
    styles.css              全局样式
  docs/
    api-contract.md         API 契约文档（14 个接口完整定义）
    openapi.json            OpenAPI 规范
    backend-mvp.md          后端 MVP 设计说明
    deployment-checklist.md 部署检查清单
    testing.md              测试说明
  scripts/
    integration-test.js     集成测试
```

## 启动方式

```powershell
cd D:\codex\codex_scl\classhub-app
node server.js
```

打开浏览器访问：

```
http://127.0.0.1:4173
```

健康检查：

```
http://127.0.0.1:4173/api/v1/health
```

## 演示账号

| 角色 | 邮箱 | 密码 |
|------|------|------|
| 学生 | student@classhub.com | 123456 |
| 老师/助教 | teacher@classhub.com | 123456 |
| 管理员 | admin@classhub.com | 123456 |

## 已实现功能

### 核心作业流程

- 角色登录（学生/老师/管理员三端）
- 用户注册（调用后端 API）
- 作业发布（含标题、说明、截止时间）
- 作业提交（链接 + 说明 + 文件上传，PDF/Word/ZIP，50MB 上限）
- 文件级版本管理（重复提交自动递增 version）
- 教师评分（Rubric 三项：完整性 40 分 + 可用性 35 分 + 表达规范性 25 分）
- 成绩发布（写入通知 + 审计日志）
- 学生成绩反馈（总分 + Rubric 分项 + 老师评语 + 追问入口）

### 互评机制

- 老师分配互评任务（POST /api/v1/peer-assignments）
- 学生提交互评（POST /api/v1/assignments/{id}/peer-reviews）
- 学生查看被分配的互评任务
- 老师查看互评结果

### AI 辅助批改

- 教师请求 AI 生成评分建议（POST /api/v1/submissions/{id}/ai-suggestions）
- 基于 Rubric 权重 + 提交内容（长度/链接）生成规则化评分
- 教师可采纳 AI 建议写入评分栏
- 结果写入审计日志

### 通知系统

- 作业发布通知、提交成功通知、评分完成通知、追问回复通知
- 单条标记已读 / 全部标记已读
- 侧边栏未读计数实时更新
- 通知查看自动标记已读

### 数据分析

- 教师看板：提交率、评分率、平均分、分数分布、风险学生
- 学生看板：待提交、待反馈、提交历史
- 管理员看板：活跃课程、提交成功率、课程健康度
- 作业详情统计：分数分布柱状图、学生提交列表、筛选

### 审计日志

- 管理员查看操作记录（时间线 + 高影响操作）
- 筛选、导出

### 前端特性

- 全部页面动态渲染（0 硬编码假数据）
- 按 userId 隔离 localStorage，新用户不看到旧数据
- 教师端/学生端按角色显示不同页面内容
- 缓存版本管理（index.html v=20260625c）
- 后端不可用时前端降级，不显示错误 toast

## API 列表

所有接口前缀为 `/api/v1`。

### 认证

| 方法 | 路径 | 权限 |
|------|------|------|
| POST | `/auth/login` | 无 |
| POST | `/auth/register` | 无 |
| GET | `/me` | 已登录 |

### 作业

| 方法 | 路径 | 权限 |
|------|------|------|
| POST | `/assignments` | teacher, admin |
| GET | `/assignments` | 已登录 |

### 提交

| 方法 | 路径 | 权限 |
|------|------|------|
| POST | `/assignments/{id}/submissions` | student |
| GET | `/assignments/{id}/submissions` | teacher, admin |
| GET | `/me/submissions` | 已登录 |

### 评分

| 方法 | 路径 | 权限 |
|------|------|------|
| POST | `/submissions/{id}/grade` | teacher, admin |

### 互评

| 方法 | 路径 | 权限 |
|------|------|------|
| POST | `/assignments/{id}/peer-reviews` | student |
| GET | `/assignments/{id}/peer-reviews` | teacher, admin |
| GET | `/me/peer-reviews` | 已登录 |
| POST | `/peer-assignments` | teacher, admin |
| GET | `/me/peer-assignments` | 已登录 |

### AI 初评

| 方法 | 路径 | 权限 |
|------|------|------|
| POST | `/submissions/{id}/ai-suggestions` | teacher, admin |

### 通知

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/notifications` | 已登录 |
| PATCH | `/notifications/{id}` | 已登录 |
| POST | `/notifications/mark-all-read` | 已登录 |

### 审计

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/audit-logs` | admin |

### 数据分析

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/analytics/teacher` | teacher, admin |
| GET | `/analytics/student` | 已登录 |
| GET | `/analytics/admin` | admin |
| GET | `/analytics/assignment/{id}` | teacher, admin |

## 关键修复记录

| 问题 | 根因 | 修复 |
|------|------|------|
| 新注册用户看到旧用户数据 | localStorage key 全局固定 | 改为按 userId 隔离 `classhub_state_{userId}` |
| 教师端作业详情显示"未提交" | 前端硬编码 assignment_001 + 后端 createdAt 字段名错误 | 引入 currentAssignmentId；submittedAt || createdAt |
| 提交按钮无反应 | readFileAsBase64 函数未定义 | 新增 FileReader base64 读取函数 |
| stale token 导致 API 401 | ensureSession 不验证 token 有效性 | 先调 /me 验证，失败重新登录 |
| "后端暂不可用"偶现 | 网络波动时 login 抛异常无重试 | ensureSession 加 2 次重试；syncPageData 加重试 |
| 通知查看后未读不消 | jumpFromNotification 不调 markNotificationRead | jumpFromNotification 改为 async 调 API |
| 服务器启动崩溃 | db.users 未定义时 find 抛 TypeError | loadDb + getTokenUser 多重防护 |
| 沙箱无法写入 D 盘 | EPERM 权限拒绝 | 数据目录迁移到 E 盘工作区 |

## 数据存储

运行时数据存储在项目内 `data/` 目录：

```
D:\codex\codex_scl\classhub-app\data\classhub-db.json
```

可通过环境变量覆盖：

```powershell
$env:CLASSHUB_DATA_DIR="D:\custom-data"
node server.js
```

## 一键启动

双击项目根目录 `start.bat`，自动清理端口、启动服务器并打开浏览器。

## 测试

```powershell
node scripts/integration-test.js
```

覆盖：登录、作业创建、提交、评分、通知、审计日志、重启持久化。

```
npm run test:integration
```

## 当前局限

- 鉴权为 demo-token 机制，非生产级（无 JWT 过期/刷新）
- JSON 文件存储适合演示，不适合多用户并发
- 前端为静态模块化原型，非框架构建（无 React/Vue）
- 分页、搜索、大量数据性能未优化
- 无 HTTPS、速率限制、CSRF 防护

## 后续方向

- JWT 鉴权替换 demo-token
- SQLite/PostgreSQL 替换 JSON 文件存储
- AI 初评接真实 LLM API
- 代码作业自动评测（编译 + 测试用例）
- 移动端适配
- 云端部署
