# Admin Panel API Endpoints Documentation

## Base URL
```
http://localhost:8000
```

All endpoints require authentication via cookies (`access_token`).

---

## 1. Dashboard

### GET `/admin/dashboard/stats`
**Purpose:** Get dashboard statistics

**Permissions Required:** `admin.dashboard`

**Response:**
```json
{
  "data": {
    "users": 1234,
    "active_users": 789,
    "posts": 156,
    "new_users": 567
  },
  "users": 1234,
  "active_users": 789,
  "posts": 156,
  "new_users": 567
}
```

### GET `/admin/dashboard/activities`
**Purpose:** Get recent activity logs

**Permissions Required:** `admin.audit.view`

**Response:**
```json
{
  "data": [
    {
      "activity_id": 1,
      "username": "sample_user",
      "ip_address": "192.168.1.1",
      "action": "Post created",
      "resource": "Post #123",
      "time": "2 min ago",
      "timestamp": "2026-02-12T10:30:00Z"
    }
  ]
}
```

### GET `/admin/dashboard/charts`
**Purpose:** Get dashboard chart datasets

**Permissions Required:** `admin.dashboard`

**Response:**
```json
{
  "data": {
    "user_growth": {
      "labels": ["2026-02-06", "2026-02-07"],
      "data": [0, 0]
    },
    "posts_by_category": {
      "labels": ["news", "projects", "articles", "experiments"],
      "data": [0, 0, 0, 0]
    },
    "activity_heatmap": {
      "labels": ["2026-02-06", "2026-02-07"],
      "data": [0, 0]
    }
  }
}
```

### GET `/admin/dashboard/system-health`
**Purpose:** Get system health summary

**Permissions Required:** `admin.settings.view`

**Response:**
```json
{
  "data": {
    "db_status": "ok",
    "api_response_ms": 0,
    "disk_usage": "-",
    "memory_usage": "-"
  }
}
```

### GET `/admin/dashboard/activities/{activity_id}`
**Purpose:** Get activity details by ID

**Permissions Required:** `admin.audit.view`

**Response:**
```json
{
  "data": {
    "activity_id": 12,
    "user_id": 5,
    "request_type": "api_request",
    "request_name": "posts",
    "request_method": "GET",
    "user_ip": "127.0.0.1",
    "user_agent": "Mozilla/5.0",
    "request_path": "/posts",
    "request_time": "2026-02-12T10:30:00Z",
    "message": "ok"
  }
}
```

---

## 2. Users Management

### GET `/admin/users/list`
**Purpose:** Get list of users with filters

**Query Parameters:**
- `limit` (number): Items per page (default: 20)
- `offset` (number): Pagination offset
- `search` (string): Search by username or email
- `status` (string): Filter by status (active, disabled, banned, muted)
- `role` (number): Filter by role ID

**Response:**
```json
{
  "data": [
    {
      "id": 1,
      "username": "sample_user",
      "email": "redacted@example.com",
      "role_id": 1,
      "status": "active",
      "is_banned": false,
      "is_muted": false,
      "created_at": "2026-01-01T00:00:00Z"
    }
  ],
  "total": 100
}
```

### GET `/admin/users/stats`
**Purpose:** Get user statistics

**Response:**
```json
{
  "data": {
    "total": 1234,
    "active": 789,
    "banned": 12,
    "moderators": 5
  }
}
```

---

## 3. Moderation

### POST `/moderation/ban`
**Purpose:** Ban a user

**Request Body:**
```json
{
  "user_id": 123,
  "reason": "Violation of rules",
  "duration": "permanent"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User banned successfully"
}
```

### POST `/moderation/unban`
**Purpose:** Unban a user

**Request Body:**
```json
{
  "user_id": 123,
  "reason": "Appeal accepted"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User unbanned successfully"
}
```

### POST `/moderation/mute`
**Purpose:** Mute a user

**Request Body:**
```json
{
  "user_id": 123,
  "duration": "24h",
  "reason": "Spam"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User muted successfully",
  "expires_at": "2026-02-13T10:30:00Z"
}
```

### POST `/moderation/unmute`
**Purpose:** Unmute a user

**Request Body:**
```json
{
  "user_id": 123
}
```

**Response:**
```json
{
  "success": true,
  "message": "User unmuted successfully"
}
```

### GET `/moderation/get-requests`
**Purpose:** Get moderation requests/reports

**Query Parameters:**
- `status` (string): pending, approved, rejected
- `type` (string): spam, offensive, harassment, etc.
- `source` (string): user, admin

**Response:**
```json
{
  "requests": [
    {
      "id": 1,
      "type": "spam",
      "status": "pending",
      "priority": "high",
      "reporter": "alice",
      "target_user": "sample_user_4",
      "reason": "Multiple spam comments",
      "created_at": "2026-02-12T09:00:00Z"
    }
  ],
  "total": 15
}
```

### POST `/moderation/request-action`
**Purpose:** Take action on a moderation request

**Request Body:**
```json
{
  "id": 123,
  "action": "approve",
  "notes": "Valid report, action taken"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Action completed successfully"
}
```

---

## 4. Content Management

### GET `/admin/posts/list`
**Purpose:** Get list of posts

**Query Parameters:**
- `status` (string): published, draft, archived
- `category` (string): Filter by category
- `search` (string): Search in title or content
- `limit` (number): Items per page
- `offset` (number): Pagination offset

**Response:**
```json
{
  "data": [
    {
      "id": 1,
      "title": "My Post",
      "status": "published",
      "author": "sample_user",
      "category": "News",
      "views": 1234,
      "created_at": "2026-02-12T10:00:00Z"
    }
  ],
  "total": 156
}
```

### DELETE `/posts/delete-post`
**Purpose:** Delete a post (soft delete)

**Request Body:**
```json
{
  "post_id": 123
}
```

**Response:**
```json
{
  "success": true,
  "message": "Post deleted successfully"
}
```

### GET `/admin/categories/list`
**Purpose:** Get list of categories

**Response:**
```json
{
  "data": [
    {
      "id": 1,
      "name": "News",
      "count": 45
    },
    {
      "id": 2,
      "name": "Articles",
      "count": 78
    }
  ]
}
```

### POST `/admin/categories/create`
**Purpose:** Create a new category

**Request Body:**
```json
{
  "name": "Tutorials",
  "description": "Tutorial posts"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 3,
    "name": "Tutorials"
  }
}
```

### GET `/posts/{post_id}/comments`
**Purpose:** Get comments for a specific post

**Response:**
```json
{
  "messages": [
    {
      "comment_id": 1,
      "id": 1,
      "post_id": 123,
      "username": "alice",
      "content": "Great post!",
      "status": "approved",
      "created_at": "2026-02-12T11:00:00Z"
    }
  ]
}
```

### DELETE `/comments/{comment_id}`
**Purpose:** Delete a comment

**Response:**
```json
{
  "success": true,
  "message": "Comment deleted successfully"
}
```

---

## 5. Admin Management

### GET `/admin/admins/list`
**Purpose:** Get list of admin users

**Response:**
```json
{
  "data": [
    {
      "id": 1,
      "username": "admin",
      "email": "redacted@example.com",
      "role": 99,
      "role_id": 99,
      "status": "active",
      "last_login": "2026-02-12T10:00:00Z",
      "twofa_enabled": false
    }
  ]
}
```

### POST `/admin/admins/create`
**Purpose:** Create a new admin user

**Request Body:**
```json
{
  "username": "new_admin",
  "email": "redacted@example.com",
  "password": "SecurePassword123!",
  "role_id": 5,
  "require_2fa": true
}
```

**Response:**
```json
{
  "data": {
    "id": 10,
    "username": "new_admin",
    "email": "redacted@example.com"
  }
}
```

### PUT `/admin/admins/{admin_id}`
**Purpose:** Update admin user

**Request Body:**
```json
{
  "email": "redacted@example.com",
  "role_id": 5,
  "status": "active"
}
```

**Response:**
```json
{
  "message": "Admin updated successfully"
}
```

### DELETE `/admin/admins/{admin_id}`
**Purpose:** Delete admin user

**Response:**
```json
{
  "message": "Admin deleted successfully"
}
```

---

## 6. Audit Logs

### GET `/admin/audit-logs`
**Purpose:** Get audit logs with filters

**Query Parameters:**
- `limit` (number): Items per page
- `offset` (number): Pagination offset
- `action` (string): Filter by action type (create, update, delete, ban, etc.)
- `user` (string): Filter by username
- `resource` (string): Filter by resource type
- `ip` (string): Filter by IP address
- `date_from` (string): Start date (ISO format)
- `date_to` (string): End date (ISO format)

**Response:**
```json
{
  "data": [
    {
      "id": 1,
      "timestamp": "2026-02-12T10:30:00Z",
      "user": "admin",
      "action": "ban",
      "resource": "user sample_user_4",
      "details": "{\"level\":\"INFO\",\"notes\":\"Banned for spam\"}",
      "ip_address": "192.168.1.1",
      "status": "success"
    }
  ],
  "total": 1234
}
```

### POST `/admin/audit-logs/export`
**Purpose:** Export audit logs

**Request Body:**
```json
{
  "format": "csv",
  "filters": {
    "date_from": "2026-02-01",
    "date_to": "2026-02-12"
  }
}
```

**Response:**
Binary file download (CSV/JSON)

---

## 7. Analytics

### GET `/admin/analytics/traffic`
**Purpose:** Get traffic analytics

**Query Parameters:**
- `period` (string): 7d, 30d, 90d

**Response:**
```json
{
  "data": {
    "total_views": 0,
    "unique_visitors": 0,
    "labels": ["2026-02-06", "2026-02-07"],
    "data": [0, 0]
  }
}
```

### GET `/admin/analytics/users`
**Purpose:** Get user analytics

**Query Parameters:**
- `period` (string): 7d, 30d, 90d

**Response:**
```json
{
  "data": {
    "total": 1234,
    "active": 789,
    "new_week": 45,
    "churn_rate": 0.0,
    "growth_labels": ["2026-02-06", "2026-02-07"],
    "growth_data": [0, 0]
  }
}
```

### GET `/admin/analytics/content`
**Purpose:** Get content performance analytics

**Query Parameters:**
- `period` (string): 7d, 30d, 90d

**Response:**
```json
{
  "data": {
    "top_posts": [
      {
        "id": 1,
        "title": "Popular Post",
        "views": 5678,
        "trend": "up"
      }
    ],
    "most_commented": [
      {
        "id": 2,
        "title": "Engaging Post",
        "comments": 234
      }
    ],
    "categories": {
      "labels": ["news", "projects"],
      "data": [33, 12]
    }
  }
}
```

---

## 8. Settings

### GET `/admin/settings`
**Purpose:** Get all system settings

**Response:**
```json
{
  "data": {
    "site": {
      "name": "My Blog",
      "apiUrl": "https://example.com"
    },
    "email": {
    },
    "moderation": {
    },
    "security": {
    },
    "notifications": {
    },
    "api": {
      "apiUrl": "https://example.com"
    }
  }
}
```

### PUT `/admin/settings/{section}`
**Purpose:** Update a settings section

**Request Body:**
```json
{
  "name": "Updated Blog Name"
}
```

**Response:**
```json
{
  "success": true,
  "section": "site"
}
```

### POST `/admin/settings/email/test`
**Purpose:** Send a test email using current settings

**Response:**
```json
{
  "success": true
}
```

### POST `/admin/settings/api/regenerate-key`
**Purpose:** Regenerate API key

**Response:**
```json
{
  "apiKey": "new-generated-key"
}
```

### POST `/admin/backup/create`
**Purpose:** Create a backup

**Response:**
```json
{
  "success": true
}
```

### POST `/admin/cache/clear`
**Purpose:** Clear server cache

**Response:**
```json
{
  "success": true
}
```

---

## 9. Authentication & Authorization

### GET `/admin/check-rights`
**Purpose:** Check if user has admin access

**Response:**
```json
{
  "has_access": true,
  "role_id": 99,
  "permissions": ["admin.dashboard", "admin.users.manage"]
}
```

### GET `/admin/get-pages`
**Purpose:** Get list of accessible admin pages for current user

**Response:**
```json
{
  "data": ["dashboard", "users", "content", "analytics", "audit", "admins"]
}
```

### GET `/admin/getpage/{page}`
**Purpose:** Fetch a specific admin page HTML

---

## Error Responses

All endpoints may return these error responses:

### 401 Unauthorized
```json
{
  "detail": "Not authenticated"
}
```

### 403 Forbidden
```json
{
  "detail": "Insufficient permissions"
}
```

### 404 Not Found
```json
{
  "detail": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
  "detail": "Internal server error"
}
```

---

## Notes

1. All timestamps are in ISO 8601 format (UTC)
2. All requests must include cookies for authentication
3. POST/PUT/PATCH requests must include `Content-Type: application/json`
4. Pagination uses `limit` and `offset` parameters
5. All responses follow the pattern: `{ "data": ..., "total": ... }` or `{ "success": true, "message": "..." }`

---

## Implementation Notes

All endpoints listed in this document are implemented in the backend. Some analytics and charts return placeholder values until real metrics are wired in.



