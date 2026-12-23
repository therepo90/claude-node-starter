# Changelog

Format: [Keep a Changelog](https://keepachangelog.com), newest first.

## 2026-12-23 - first version

### Added
- An example task service with PostgreSQL, a queue and tests; `npm run up` starts it from a fresh clone.
- Rules for agents, three skills and a read-only reviewer.
- A guard hook against lost work and leaked secrets, and a check hook that runs types and tests after each change.
- An MCP server with four read-only tools about the service.
- Shared permissions, with a reason for each in `docs/why.md`.
