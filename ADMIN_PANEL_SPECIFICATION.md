# Admin Panel Specification (Sanitized)

## Overview

Role-based admin interface for content, users, moderation, analytics, settings, and audit controls.

Supported roles:
- 2: Content Manager
- 3: Editor
- 4: Moderator
- 5: Administrator
- 98: API Service Account
- 99: Super Administrator

## Main Sections

### 1. Dashboard
- Quick statistics
- Charts (user growth, category distribution, activity)
- Recent activity feed
- System health indicators

### 2. Users Management
- Search/filter users
- Profile view
- Role updates
- Restriction actions (mute/ban/unban)
- Password reset flow trigger

### 3. Content Management
- Post list with filtering
- Post editor/preview/publish flow
- Category management
- Comment moderation tools

### 4. Analytics
- Traffic overview
- User trend metrics
- Content performance metrics
- Exportable reports

### 5. Settings
- Site settings
- Email settings
- Moderation policy settings
- Security settings
- Backup/restore controls

### 6. Audit Logs
- Action history with filters
- Security event review

### 7. Admin Management
- Admin account list
- Role/permission mapping
- Access control policies

## UI Principles

- Consistent dark UI with neon-green accent family
- Accessible controls and keyboard support
- Responsive layout for desktop/tablet/mobile
- Explicit confirmation for destructive actions

## API Service Account (Role 98)

Role 98 is intended for automated/programmatic usage only.

Allowed:
- API actions for content, moderation, analytics, and settings according to policy.

Not allowed:
- Interactive human usage through admin UI session flows.

## Security Notes

- No real credentials in examples
- Use placeholders for any domain/account values
- Keep audit coverage for privileged actions

## Version

Specification version: 1.0 (sanitized)
