# Blog CMS (Experimental)

This repository contains an experimental blog CMS I built about a year ago.

The project started as a custom, learning-oriented implementation focused on a practical content workflow. Later, I tried to accelerate completion with AI-assisted development to prepare a more feature-complete public release. That phase helped in some areas, but parts of the generated structure diverged from the original architecture and design decisions.

Because of that, this repository is published as-is: a functional prototype that preserves the core ideas, implementation approach, and evolution of the project.

## What Works

Core functionality is available:
- Post creation and editing
- Custom editor workflow
- Basic admin panel pages and controls
- Frontend templates for blog pages
- Backend API routes for core operations

## Project Scope

This is not intended to be a production-ready CMS distribution. It is best treated as:
- A prototype
- A reference implementation
- A codebase for experimentation and extension

## Architecture (High-Level)

- Backend: Python (FastAPI + Flask)
- Frontend: HTML/CSS/JavaScript (custom structure)
- Database: PostgreSQL (schema and migration-related scripts included)
- Admin UI: static admin modules and templates

## Why It Is Marked Experimental

- Mixed implementation styles from different development phases
- Incomplete alignment between older architecture and later accelerated additions
- Some modules are functional but not fully unified
- Not actively maintained at this time

## Repository Policy

The code is intentionally left close to its final working prototype state.
The goal is to preserve:
- Original implementation patterns
- Feature ideas
- Practical solutions and tradeoffs encountered during development

## Status

Experimental / not actively maintained.

## Maintenance Note

Issues and pull requests may not receive active support.
If you use this as a base, consider it a starting point and adapt it to your own architecture, security standards, and deployment workflow.
