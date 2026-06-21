# ClassHub API 契约草案

## 1. 设计目标

当前前端仍使用 `localStorage` 保存演示数据，后续需要替换为真实后端服务。本文档把前端现有的 `ProductStore` 能力整理为后端 API 契约，作为数据库设计、接口开发和前端改造的共同依据。

第一阶段接口范围聚焦核心作业流转：

- 用户登录与角色识别
- 作业发布
- 学生提交作业
- 通知中心
- 互评提交
- AI 初评建议
- 教师确认并发布成绩
- 审计日志

## 2. 通用约定

### Base URL

```text
/api/v1
```

### 认证

后端返回访问令牌，前端后续请求通过 `Authorization` header 携带。

```http
Authorization: Bearer <access_token>
```

### 通用响应

成功：

```json
{
  "data": {},
  "requestId": "req_20260615183000"
}
```

失败：

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "提交内容不完整",
    "details": []
  },
  "requestId": "req_20260615183000"
}
```

### 通用错误码

| code | 含义 |
| --- | --- |
| `UNAUTHORIZED` | 未登录或登录已过期 |
| `FORBIDDEN` | 当前角色无权执行该操作 |
| `NOT_FOUND` | 资源不存在 |
| `VALIDATION_ERROR` | 请求参数不合法 |
| `CONFLICT` | 状态冲突，例如作业已归档仍提交 |
| `RATE_LIMITED` | 请求过于频繁 |
| `INTERNAL_ERROR` | 服务端异常 |

## 3. 核心数据模型

### User

```json
{
  "id": "user_001",
  "name": "林小雨",
  "email": "student@classhub.com",
  "role": "student",
  "status": "active",
  "createdAt": "2026-06-15T10:00:00.000Z"
}
```

角色枚举：

```text
student | teacher | admin
```

### Assignment

```json
{
  "id": "assignment_001",
  "courseId": "course_001",
  "title": "需求分析报告",
  "description": "完成需求背景、用户角色、业务流程和验收标准说明。",
  "status": "published",
  "dueAt": "2026-06-30T15:59:59.000Z",
  "createdBy": "user_teacher_001",
  "publishedAt": "2026-06-15T10:00:00.000Z"
}
```

状态枚举：

```text
draft | scheduled | published | archived
```

### Submission

```json
{
  "id": "submission_001",
  "assignmentId": "assignment_001",
  "studentId": "user_student_001",
  "link": "https://example.com/report",
  "note": "已补充业务流程和异常场景。",
  "version": 1,
  "status": "submitted",
  "submittedAt": "2026-06-15T10:10:00.000Z"
}
```

状态枚举：

```text
draft | submitted | reviewed | returned
```

### Grade

```json
{
  "id": "grade_001",
  "assignmentId": "assignment_001",
  "submissionId": "submission_001",
  "studentId": "user_student_001",
  "score": 88,
  "comment": "结构完整，建议补充验收标准。",
  "source": "manual",
  "publishedBy": "user_teacher_001",
  "publishedAt": "2026-06-15T10:20:00.000Z"
}
```

来源枚举：

```text
manual | ai-confirmed
```

### Notification

```json
{
  "id": "notice_001",
  "role": "student",
  "recipientId": "user_student_001",
  "title": "成绩已发布",
  "body": "需求分析报告成绩已发布：88 分。",
  "read": false,
  "createdAt": "2026-06-15T10:20:00.000Z"
}
```

### AuditLog

```json
{
  "id": "audit_001",
  "actorId": "user_teacher_001",
  "actorName": "王老师",
  "action": "发布成绩",
  "targetType": "grade",
  "targetId": "grade_001",
  "targetText": "需求分析报告 · 88 分",
  "createdAt": "2026-06-15T10:20:00.000Z"
}
```

## 4. 接口定义

### 登录

```http
POST /api/v1/auth/login
```

请求：

```json
{
  "email": "student@classhub.com",
  "password": "123456",
  "role": "student"
}
```

响应：

```json
{
  "data": {
    "accessToken": "token",
    "user": {
      "id": "user_student_001",
      "name": "林小雨",
      "role": "student"
    }
  },
  "requestId": "req_001"
}
```

### 获取当前用户

```http
GET /api/v1/me
```

### 发布作业

```http
POST /api/v1/assignments
```

请求：

```json
{
  "courseId": "course_001",
  "title": "需求分析报告",
  "description": "完成需求背景、用户角色、业务流程和验收标准说明。",
  "dueAt": "2026-06-30T15:59:59.000Z",
  "status": "published"
}
```

响应：

```json
{
  "data": {
    "assignmentId": "assignment_001",
    "status": "published"
  },
  "requestId": "req_002"
}
```

权限：

```text
teacher | admin
```

### 查询作业列表

```http
GET /api/v1/assignments?courseId=course_001&status=published
```

权限：

```text
student | teacher | admin
```

### 提交作业

```http
POST /api/v1/assignments/{assignmentId}/submissions
```

请求：

```json
{
  "link": "https://example.com/report",
  "note": "已完成需求分析文档。"
}
```

响应：

```json
{
  "data": {
    "submissionId": "submission_001",
    "version": 1,
    "status": "submitted"
  },
  "requestId": "req_003"
}
```

权限：

```text
student
```

业务规则：

- `link` 和 `note` 至少填写一项。
- `link` 如填写，必须是 `http://` 或 `https://` 开头。
- 同一学生重复提交同一作业时，后端自动递增 `version`。
- 已归档作业不允许继续提交。

### 查询提交记录

```http
GET /api/v1/assignments/{assignmentId}/submissions
```

权限：

```text
teacher | admin
```

学生查询自己的提交：

```http
GET /api/v1/me/submissions
```

### 提交互评

```http
POST /api/v1/assignments/{assignmentId}/peer-reviews
```

请求：

```json
{
  "revieweeId": "user_student_002",
  "score": 84,
  "comment": "报告结构完整，建议补充异常场景和验收标准。"
}
```

响应：

```json
{
  "data": {
    "peerReviewId": "peer_001",
    "status": "done"
  },
  "requestId": "req_004"
}
```

权限：

```text
student
```

### 生成 AI 初评建议

```http
POST /api/v1/submissions/{submissionId}/ai-suggestions
```

请求：

```json
{
  "rubric": {
    "completeness": 35,
    "usability": 35,
    "visual": 30
  }
}
```

响应：

```json
{
  "data": {
    "aiSuggestionId": "ai_001",
    "suggestedScore": 88,
    "comment": "建议补充异常场景、验收标准和关键字段说明。"
  },
  "requestId": "req_005"
}
```

权限：

```text
teacher | admin
```

### 发布成绩

```http
POST /api/v1/submissions/{submissionId}/grade
```

请求：

```json
{
  "score": 88,
  "comment": "结构完整，建议补充验收标准。",
  "source": "manual"
}
```

响应：

```json
{
  "data": {
    "gradeId": "grade_001",
    "score": 88,
    "publishedAt": "2026-06-15T10:20:00.000Z"
  },
  "requestId": "req_006"
}
```

权限：

```text
teacher | admin
```

业务规则：

- 分数必须在 `0` 到 `100` 之间。
- 成绩发布后写入通知中心。
- 成绩发布后写入审计日志。
- 同一提交再次发布成绩时，建议保留历史版本。

### 查询通知

```http
GET /api/v1/notifications?read=false
```

权限：

```text
student | teacher | admin
```

### 标记通知已读

单条：

```http
PATCH /api/v1/notifications/{notificationId}
```

请求：

```json
{
  "read": true
}
```

全部：

```http
POST /api/v1/notifications/mark-all-read
```

### 查询审计日志

```http
GET /api/v1/audit-logs?action=publish_grade&limit=20
```

权限：

```text
admin
```

## 5. 前端迁移映射

| 当前前端方法 | 未来接口 |
| --- | --- |
| `ProductStore.publishAssignment()` | `POST /api/v1/assignments` |
| `ProductStore.addSubmission()` | `POST /api/v1/assignments/{assignmentId}/submissions` |
| `ProductStore.addPeerReview()` | `POST /api/v1/assignments/{assignmentId}/peer-reviews` |
| `ProductStore.addAiSuggestion()` | `POST /api/v1/submissions/{submissionId}/ai-suggestions` |
| `ProductStore.addGrade()` | `POST /api/v1/submissions/{submissionId}/grade` |
| `ProductStore.getFirstUnreadNotification()` | `GET /api/v1/notifications?read=false` |
| `ProductStore.markVisibleNotificationsRead()` | `POST /api/v1/notifications/mark-all-read` |

## 6. 第一版后端实施顺序

1. 搭建最小 Node API 服务，先实现健康检查、登录和内存数据存储。
2. 实现作业发布、作业列表、提交作业三个接口。
3. 实现成绩发布和通知写入。
4. 实现审计日志。
5. 将前端 `ProductStore` 改成调用 `fetch`，保留本地 mock 作为降级方案。
6. 再替换内存数据为 SQLite 或 PostgreSQL。

