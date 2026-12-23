# 0002. Endpoints are data

- Status: Accepted
- Date: 2026-12-23

## Context
The agent should know every endpoint, and the docs should not lag behind the code. A list written by hand gets old; reading routes out of Express depends on its insides.

## Decision
An endpoint is an object with method, path, summary, schema and handler, in one list. The server mounts the list, a test compares it with `docs/api.md`, and the MCP server
shows it. NestJS with decorators was the alternative; it brings much more code than this small example needs.

## Consequences
- One source for the server, docs and the agent.
- Handlers get plain values, so they cannot stream or set headers. A project that needs this has to extend `Answer`.
