# 0003. Hooks are tested code, not one-line commands

- Status: Accepted
- Date: 2026-12-23

## Context
Hooks are often a line of shell in the settings. Such a line differs between Windows and Linux, nobody tests it, and when it fails the call usually goes on.

## Decision
Each hook is a class with the decision and a small `*.main.ts` that speaks the protocol. Tests cover both, and also start the hook as a process. Hooks are started without a
shell (`command` and `args`). The guard blocks when it fails (`onFailure: "block"`).

## Consequences
- A rule can be changed with a test first.
- The guard adds the start of a Node.js process to every write and command.
- `onFailure` needs Claude Code 2.1.295 or newer; older versions let the call pass when the guard crashes.
