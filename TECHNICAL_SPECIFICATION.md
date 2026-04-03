# Technical Specification (Sanitized)

## Stack

Backend:
- Python 3.11+
- FastAPI
- Flask
- PostgreSQL

Frontend:
- Vanilla JavaScript
- HTML/CSS

## Architecture

- `api.py`: API application
- `app.py`: web frontend server
- `static/`: front-end assets
- `templates/`: HTML templates
- docs in root markdown files

## Security Baseline

- Secrets loaded from environment variables only
- Parameterized SQL queries
- Password hashing via strong one-way hashing
- Token-based authentication with expiry
- Role-based authorization checks

## Data and Validation

- Validate all request payloads via schema models
- Enforce strict constraints for user input
- Sanitize rich text content before storage/rendering

## API Conventions

- Consistent JSON response shape
- Structured error responses
- Stable endpoint naming

## Testing Strategy

- Unit tests for auth/content/moderation
- Integration tests for key user flows
- Regression checks before release

## Deployment Notes

- Production should run with `DEBUG=False`
- Environment-specific config via `.env` and deployment secrets manager
- Optional containerized deployment (Docker)

## Performance Notes

- Use DB connection pooling
- Add indexes on frequently filtered/joined columns
- Add compression/caching at web edge where applicable

## Logging and Auditing

- Structured app logs
- Privileged action audit records
- Error logging with request context (without exposing secrets)

## Documentation Policy

- Keep docs English-only
- Keep examples sanitized
- Do not include real domains, usernames, emails, or credentials

## Version

Specification version: 1.0 (sanitized)
