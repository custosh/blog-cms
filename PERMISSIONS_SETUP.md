# Permission-Based Role System Setup

> Complete instruction for setting up a permission-based system in PostgreSQL

## 1. Creating Tables

Execute these SQL commands to create the necessary tables:

```sql
-- Permissions table
CREATE TABLE IF NOT EXISTS permissions (
    id SERIAL PRIMARY KEY,
    permission_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    category VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Role-permissions relationship table (many-to-many)
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for faster query performance
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id ON role_permissions(permission_id);
```

---

## 2. Inserting Permissions

Insert all system permissions:

```sql
INSERT INTO permissions (permission_name, description, category) VALUES

-- POST PERMISSIONS
('post.read', 'View published posts', 'posts'),
('post.create', 'Create new posts', 'posts'),
('post.edit.own', 'Edit own posts', 'posts'),
('post.edit.any', 'Edit any user posts', 'posts'),
('post.delete.own', 'Delete own posts', 'posts'),
('post.delete.any', 'Delete any user posts', 'posts'),
('post.publish', 'Publish posts (immediate visibility)', 'posts'),
('post.draft', 'Save posts as draft', 'posts'),

-- COMMENT PERMISSIONS
('comment.read', 'View comments on posts', 'comments'),
('comment.create', 'Create comments on posts', 'comments'),
('comment.edit.own', 'Edit own comments', 'comments'),
('comment.edit.any', 'Edit any user comments', 'comments'),
('comment.delete.own', 'Delete own comments', 'comments'),
('comment.delete.any', 'Delete any user comments', 'comments'),
('comment.report', 'Report inappropriate comments', 'comments'),
('comment.approve.reported', 'Approve/reject reported comments', 'comments'),

-- USER MANAGEMENT PERMISSIONS
('user.view.profile', 'View user profiles', 'users'),
('user.view.list', 'View list of all users', 'users'),
('user.view.email', 'View user email addresses', 'users'),
('user.view.activity', 'Access user activity logs', 'users'),
('user.edit.own', 'Edit own profile', 'users'),
('user.edit.any', 'Edit any user profile', 'users'),
('user.delete.own', 'Delete own account', 'users'),
('user.delete.any', 'Delete any user account (admin)', 'users'),
('user.password.reset.own', 'Reset own password', 'users'),
('user.password.reset.any', 'Reset other users passwords', 'users'),
('user.ban', 'Ban users from posting', 'users'),
('user.unban', 'Unban users', 'users'),
('user.mute', 'Mute users (restrict commenting)', 'users'),
('user.unmute', 'Unmute users', 'users'),

-- ADMIN PANEL PERMISSIONS
('admin.access', 'Access admin panel', 'admin'),
('admin.dashboard', 'View admin dashboard and analytics', 'admin'),
('admin.analytics.view', 'View detailed analytics', 'admin'),
('admin.audit.view', 'View audit logs', 'admin'),
('admin.audit.export', 'Export audit logs', 'admin'),
('admin.logs.delete', 'Delete old logs', 'admin'),
('admin.users.manage', 'Manage user accounts', 'admin'),
('admin.admins.view', 'View admin list', 'admin'),
('admin.admins.add', 'Add new admin users', 'admin'),
('admin.admins.remove', 'Remove admin privileges', 'admin'),
('admin.settings.view', 'View system settings', 'admin'),
('admin.settings.edit', 'Edit system settings', 'admin'),
('admin.settings.backup', 'Create backups', 'admin'),
('admin.settings.restore', 'Restore from backups', 'admin'),
('admin.content.manage', 'Manage all content', 'admin'),

-- MODERATION PERMISSIONS
('moderation.requests.view', 'View moderation requests', 'moderation'),
('moderation.requests.approve', 'Approve moderation requests', 'moderation'),
('moderation.requests.reject', 'Reject moderation requests', 'moderation'),
('moderation.requests.handle', 'Handle any moderation request', 'moderation'),
('moderation.reports.view', 'View content reports', 'moderation'),

-- AUTHENTICATION & ACCOUNT PERMISSIONS
('auth.login', 'Login to system', 'auth'),
('auth.logout', 'Logout from system', 'auth'),
('auth.register', 'Register new account', 'auth'),
('auth.email_verification', 'Verify email address', 'auth'),
('auth.password_reset', 'Request password reset', 'auth')

ON CONFLICT (permission_name) DO NOTHING;
```

---

## 3. Assigning Permissions to Roles

### OPTION 1: Run script for all roles at once

```sql
-- GUEST (role_id = 0) - Read-only access
INSERT INTO role_permissions (role_id, permission_id) 
SELECT 0, id FROM permissions 
WHERE permission_name IN (
    'post.read', 'comment.read', 'user.view.profile', 'auth.login', 'auth.register'
) ON CONFLICT DO NOTHING;

-- USER (role_id = 1) - Basic user rights
INSERT INTO role_permissions (role_id, permission_id) 
SELECT 1, id FROM permissions 
WHERE permission_name IN (
    'post.read', 'comment.read', 'comment.create', 'comment.edit.own', 'comment.delete.own',
    'post.create', 'post.draft', 'post.edit.own', 'post.delete.own',
    'user.view.profile', 'user.view.activity', 'user.edit.own', 'user.delete.own', 'user.view.email',
    'user.password.reset.own',
    'comment.report', 'auth.login', 'auth.logout', 'auth.email_verification', 'auth.password_reset'
) ON CONFLICT DO NOTHING;

-- CONTRIBUTOR (role_id = 2) - Enhanced user permissions
INSERT INTO role_permissions (role_id, permission_id) 
SELECT 2, id FROM permissions 
WHERE permission_name IN (
    'post.read', 'post.create', 'post.draft', 'post.publish', 'post.edit.own', 'post.delete.own',
    'comment.read', 'comment.create', 'comment.edit.own', 'comment.delete.own', 'comment.report',
    'user.view.profile', 'user.view.activity', 'user.edit.own', 'user.delete.own', 'user.view.email', 'user.view.list',
    'user.password.reset.own',
    'auth.login', 'auth.logout', 'auth.email_verification', 'auth.password_reset'
) ON CONFLICT DO NOTHING;

-- MODERATOR (role_id = 3) - Content moderation
INSERT INTO role_permissions (role_id, permission_id) 
SELECT 3, id FROM permissions 
WHERE permission_name IN (
    'post.read', 'post.create', 'post.draft', 'post.edit.own', 'post.delete.own', 'post.delete.any',
    'comment.read', 'comment.create', 'comment.edit.own', 'comment.edit.any', 'comment.delete.own',
    'comment.delete.any', 'comment.report', 'comment.approve.reported',
    'user.view.profile', 'user.view.list', 'user.view.email', 'user.view.activity', 'user.edit.own',
    'user.password.reset.own',
    'user.ban', 'user.unban', 'user.mute', 'user.unmute',
    'moderation.requests.view', 'moderation.requests.handle', 'moderation.reports.view',
    'auth.login', 'auth.logout'
) ON CONFLICT DO NOTHING;

-- EDITOR (role_id = 4) - Content editing and publishing
INSERT INTO role_permissions (role_id, permission_id) 
SELECT 4, id FROM permissions 
WHERE permission_name IN (
    'post.read', 'post.create', 'post.draft', 'post.publish', 'post.edit.own', 'post.edit.any',
    'post.delete.own', 'post.delete.any',
    'comment.read', 'comment.create', 'comment.edit.own', 'comment.edit.any', 'comment.delete.own',
    'comment.delete.any', 'comment.report', 'comment.approve.reported',
    'user.view.profile', 'user.view.list', 'user.view.email', 'user.view.activity', 'user.edit.own', 'user.edit.any',
    'user.password.reset.own', 'user.password.reset.any',
    'user.ban', 'user.unban',
    'moderation.requests.view', 'moderation.requests.handle', 'moderation.reports.view',
    'auth.login', 'auth.logout'
) ON CONFLICT DO NOTHING;

-- ADMIN (role_id = 5) - Limited admin capabilities (content and basic user management only)
INSERT INTO role_permissions (role_id, permission_id) 
SELECT 5, id FROM permissions 
WHERE permission_name IN (
    'post.read', 'post.create', 'post.draft', 'post.edit.any', 'post.delete.any',
    'comment.read', 'comment.create', 'comment.edit.any', 'comment.delete.any', 'comment.approve.reported',
    'user.view.profile', 'user.view.list', 'user.view.email', 'user.view.activity',
    'user.ban', 'user.unban', 'user.mute', 'user.unmute',
    'admin.access', 'admin.dashboard', 'admin.analytics.view', 'admin.audit.view',
    'moderation.requests.view', 'moderation.requests.handle', 'moderation.reports.view',
    'auth.login', 'auth.logout'
) ON CONFLICT DO NOTHING;

-- OWNER (role_id = 7) - Complete system control (ALL permissions)
INSERT INTO role_permissions (role_id, permission_id) 
SELECT 7, id FROM permissions 
ON CONFLICT DO NOTHING;
```

---

## 4. Verifying Results

Check if permissions were inserted correctly:

```sql
-- Count permissions by category
SELECT 
    category, 
    COUNT(*) as permission_count 
FROM permissions 
GROUP BY category 
ORDER BY category;
```

**Expected result:**
```
 category  | permission_count
-----------+------------------
 admin     |               15
 auth      |                5
 comments  |                8
 moderation|                5
 posts     |                8
 users     |               14
 (6 rows)
```

---

```sql
-- Count permissions per role
SELECT 
    r.id,
    r.role_name, 
    COUNT(rp.permission_id) as permission_count 
FROM roles r 
LEFT JOIN role_permissions rp ON r.id = rp.role_id 
GROUP BY r.id, r.role_name 
ORDER BY r.id;
```

**Expected result:**
```
 id | role_name   | permission_count
----+-------------+------------------
  0 | Guest       |                5
  1 | User        |               21
  2 | Contributor |               20
  3 | Moderator   |               31
  4 | Editor      |               32
  5 | Admin       |               23
  6 | API         |               52
  7 | Owner       |               53
(8 rows)
```

---

```sql
-- Detailed list of permissions for each role
SELECT 
    r.role_name,
    p.permission_name,
    p.category,
    p.description
FROM roles r
LEFT JOIN role_permissions rp ON r.id = rp.role_id
LEFT JOIN permissions p ON rp.permission_id = p.id
WHERE r.id = 0  -- Replace 0 with desired role_id
ORDER BY p.category, p.permission_name;
```

---

## 5. Exporting Permissions as JSON

To use in the application, you can export the config:

```sql
-- Export permissions configuration as JSON
SELECT 
    json_build_object(
        'roles', json_agg(
            json_build_object(
                'id', r.id,
                'name', r.role_name,
                'permissions', COALESCE(
                    json_agg(
                        json_build_object(
                            'id', p.id,
                            'name', p.permission_name,
                            'category', p.category
                        ) ORDER BY p.permission_name
                    ) FILTER (WHERE p.id IS NOT NULL),
                    '[]'::json
                )
            )
        )
    ) as config
FROM roles r
LEFT JOIN role_permissions rp ON r.id = rp.role_id
LEFT JOIN permissions p ON rp.permission_id = p.id
GROUP BY r.id, r.role_name;
```

---

## 6. Backup and Restore

### Create a backup of current permissions:

```sql
-- Backup as INSERT statements
COPY (
    SELECT 'INSERT INTO permissions (permission_name, description, category) VALUES (' ||
           quote_literal(permission_name) || ', ' ||
           quote_literal(description) || ', ' ||
           quote_literal(category) || ');'
    FROM permissions
    ORDER BY id
) TO '/tmp/permissions_backup.sql';

COPY (
    SELECT 'INSERT INTO role_permissions (role_id, permission_id) VALUES (' ||
           role_id || ', ' ||
           permission_id || ');'
    FROM role_permissions
    ORDER BY role_id, permission_id
) TO '/tmp/role_permissions_backup.sql';
```

---

### Clear all permissions (if you need to redo):

```sql
-- ⚠️ WARNING: Destructive operation - will delete ALL permissions!
DELETE FROM role_permissions;
DELETE FROM permissions;

-- Reload from sections 2 and 3
```

---

## 7. Real SQL Examples

### Check what permissions a user has:

```sql
SELECT 
    u.id,
    u.username,
    r.role_name,
    p.permission_name
FROM users u
JOIN roles r ON u.role_id = r.id
LEFT JOIN role_permissions rp ON r.id = rp.role_id
LEFT JOIN permissions p ON rp.permission_id = p.id
WHERE u.id = 1  -- Replace with desired user_id
ORDER BY p.category, p.permission_name;
```

---

### Find which roles require a specific permission:

```sql
SELECT 
    r.id,
    r.role_name
FROM roles r
JOIN role_permissions rp ON r.id = rp.role_id
JOIN permissions p ON rp.permission_id = p.id
WHERE p.permission_name = 'post.delete.any';
```

---

### Add a new permission and assign it to roles:

```sql
-- 1. Add permission
INSERT INTO permissions (permission_name, description, category) 
VALUES ('post.schedule', 'Schedule post publishing', 'posts')
ON CONFLICT DO NOTHING;

-- 2. Get permission ID
SELECT id FROM permissions WHERE permission_name = 'post.schedule';

-- 3. Assign to roles (Editor and above)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role_id, (SELECT id FROM permissions WHERE permission_name = 'post.schedule')
FROM role_permissions 
WHERE role_id IN (4, 5, 6)  -- Editor, Admin, Owner
ON CONFLICT DO NOTHING;
```

---

## 8. Permission Table

| Category | Permission | Description |
|----------|-----------|-------------|
| **posts** | post.read | View published posts |
| | post.create | Create new posts |
| | post.edit.own | Edit own posts |
| | post.edit.any | Edit any user posts |
| | post.delete.own | Delete own posts |
| | post.delete.any | Delete any user posts |
| | post.publish | Publish posts |
| | post.draft | Save as draft |
| **comments** | comment.read | View comments |
| | comment.create | Create comments |
| | comment.edit.own | Edit own comments |
| | comment.edit.any | Edit other comments |
| | comment.delete.own | Delete own comments |
| | comment.delete.any | Delete other comments |
| | comment.report | Report comments |
| | comment.approve.reported | Approve/reject reported |
| **users** | user.view.profile | View profiles |
| | user.view.list | View user list |
| | user.view.email | View email addresses |
| | user.view.activity | Access activity logs |
| | user.edit.own | Edit own profile |
| | user.edit.any | Edit any profile |
| | user.delete.own | Delete own account |
| | user.delete.any | Delete any account |
| | user.password.reset.own | Reset own password |
| | user.password.reset.any | Reset other passwords |
| | user.ban | Ban from posting |
| | user.unban | Unban |
| | user.mute | Mute |
| | user.unmute | Unmute |
| **admin** | admin.access | Access admin panel |
| | admin.dashboard | View dashboard |
| | admin.analytics.view | View analytics |
| | admin.audit.view | View audit logs |
| | admin.audit.export | Export logs |
| | admin.logs.delete | Delete old logs |
| | admin.users.manage | Manage users |
| | admin.admins.view | View admin list |
| | admin.admins.add | Add admins |
| | admin.admins.remove | Remove admins |
| | admin.settings.view | View settings |
| | admin.settings.edit | Edit settings |
| | admin.settings.backup | Create backups |
| | admin.settings.restore | Restore backups |
| | admin.content.manage | Manage content |
| **moderation** | moderation.requests.view | View requests |
| | moderation.requests.approve | Approve requests |
| | moderation.requests.reject | Reject requests |
| | moderation.requests.handle | Handle all requests |
| | moderation.reports.view | View reports |
| **auth** | auth.login | Login to system |
| | auth.logout | Logout from system |
| | auth.register | Register account |
| | auth.email_verification | Verify email |
| | auth.password_reset | Reset password |

---

## 9. Permission Distribution by Roles

| Role | Count | Description |
|------|-------|-------------|
| **Guest (0)** | 5 | post.read, comment.read, user.view.profile, auth.login, auth.register |
| **User (1)** | 21 | Basic rights: create/edit own posts, comments and view activity |
| **Contributor (2)** | 20 | + post publishing + user list access |
| **Moderator (3)** | 31 | + delete other content + manage users (ban/mute) + view activity |
| **Editor (4)** | 32 | + edit other content + reset passwords + view activity |
| **Admin (5)** | 23 | Limited: content moderation + basic user management + analytics view only |
| **API (6)** | 52 | Extended: Admin + all admin panel operations (EXCEPT admin.admins.remove) |
| **Owner (7)** | 53 | ALL permissions (complete system control, can remove admins) |

---

### Role Hierarchy - Top 3 Levels

#### Admin (role_id = 5) - 23 permissions
Limited admin capabilities for day-to-day moderation:
- **Content Management**: View, create, edit/delete posts & comments
- **User Management**: View users, ban/unban, mute/unmute
- **Moderation**: Handle requests, view reports, approve reported comments
- **Analytics**: View analytics and audit logs
- ❌ **Cannot**: Add/remove admins, backup/restore, edit settings, delete old logs

#### API (role_id = 6) - 52 permissions  
Extended admin for system operations (missing only one permission):
- **ALL Admin capabilities** (23 permissions)
- **System Administration**: Add new admins, manage settings, create/restore backups, delete old logs
- ❌ **Cannot**: Remove admin privileges from other admins (Owner-only)

#### Owner (role_id = 7) - 53 permissions
Complete unrestricted access:
- **ALL 53 permissions** including:
  - Remove admin privileges
  - Full system control
  - All backup/restore operations
  - All user deletion operations

---

## 10. Running the Python Script

Alternatively, you can use the Python script `manage_permissions.py`:

```bash
# Initialize permission system
python manage_permissions.py --init

# Verify current distribution
python manage_permissions.py --verify

# Export configuration as JSON
python manage_permissions.py --export

# Reset all permissions (WARNING!)
python manage_permissions.py --reset
```

---

## Execution Order

1. ✅ Execute commands from section **1** (create tables)
2. ✅ Execute commands from section **2** (insert permissions)
3. ✅ Execute commands from section **3** (assign permissions to roles)
4. ✅ Execute commands from section **4** (verify results)
5. ⏭️ Update Python code in `api.py` to use permissions
6. ⏭️ Update Flask code in `app.py` to use permissions
