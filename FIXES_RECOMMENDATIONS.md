# Fix Recommendations (Sanitized)

## Priority 1: Critical

### 1) Move secrets to environment variables
- Keep real secrets only in `.env` (ignored by git).
- Keep placeholders in `.env.example`.
- Never commit real tokens/passwords/keys.

### 2) Fix SQL filter bugs in moderation query logic
- Ensure each filter targets the correct column.
- Keep all SQL parameterized.

### 3) Remove duplicated/conflicting function names
- Give each endpoint handler a unique function name.

### 4) Disable debug mode outside local development
- Read `DEBUG` from environment.
- Default to secure values in production.

## Priority 2: Security and Stability

### 5) Add rate limiting
- Login endpoints: strict limits
- Write endpoints: moderate limits

### 6) Add connection pooling
- Replace single global connection usage with a pool.

### 7) Improve logging
- Add structured logs for authentication, write actions, and moderation actions.

### 8) Harden content sanitization
- Keep an allow-list for tags/attributes.
- Validate URL schemes.

## Priority 3: Quality

### 9) Add tests
- Unit tests for auth/content/moderation
- Basic integration tests for critical flows

### 10) Add migration discipline
- Use Alembic migrations for schema changes.

### 11) Optimize repeated queries
- Remove obvious N+1 query patterns.

### 12) Add API docs and versioning
- Publish OpenAPI docs.
- Maintain `/api/v1` style routing for future evolution.

## Suggested rollout order

1. Secrets + debug + SQL fixes
2. Rate limiting + pooling + logging
3. Tests + migrations + docs

## Notes

All example values in this document are intentionally sanitized.
