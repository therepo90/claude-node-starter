# 0001. Node.js runs TypeScript without a build step

- Status: Accepted
- Date: 2026-12-23

## Context
Hooks and the MCP server start often and must start fast, on every system, right after a clone. They should be typed and tested like the rest.

## Decision
Node.js 26 runs the `.ts` files directly by removing the types. `tsc` checks types and builds `dist/` for production. We do not use tsx or ts-node.

## Consequences
- No extra tool, no stale build of a hook.
- Only syntax that can be removed: no enums and no parameter properties. `erasableSyntaxOnly` enforces it.
- Older versions of Node.js do not work.
