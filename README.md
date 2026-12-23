# claude-node-starter

A Node.js + TypeScript service template for teams that build software with [Claude Code](https://code.claude.com/docs): rules, skills, hooks, a reviewer, an MCP server and
safe permissions around a small working service. Everything about the agent is tested, without a model.

![A session: a hook refuses git reset --hard, the check hook reports a failing and then a passing test](docs/images/session.png)

<sub>Shortened from a real session on this repository. The texts of the hooks are unchanged.</sub>

> **Early version.** An independent project, not made by, endorsed by or connected with Anthropic.

## Quick start

Needs Node.js 26 and Docker.

```bash
git clone https://github.com/therepo90/claude-node-starter.git
cd claude-node-starter
npm run up        # packages, PostgreSQL, service on http://127.0.0.1:3010
```

Then open the folder in Claude Code. It asks whether you trust the folder and the MCP server; the shared permissions work only after that. Try:

```text
/new-endpoint GET /tasks/:id returns one task, 404 when it does not exist
```

## What is inside

| Part | Where | What it does |
|---|---|---|
| Rules | [AGENTS.md](AGENTS.md) | commands, architecture, conventions, what is not allowed; `CLAUDE.md` imports it |
| Skills | [.claude/skills](.claude/skills) | `new-endpoint`, `write-adr`, `review-change` |
| Guard hook | [.claude/hooks/guard.ts](.claude/hooks/guard.ts) | stops writes to secrets, lock files and paths outside the project, and git commands that lose work |
| Check hook | [.claude/hooks/check.ts](.claude/hooks/check.ts) | after each change runs the type check and the related tests, and tells the agent the result |
| Reviewer | [.claude/agents/reviewer.md](.claude/agents/reviewer.md) | a subagent that can only read |
| MCP server | [mcp/](mcp) | endpoints, database schema, queue state and last errors, read-only |
| Permissions | [.claude/settings.json](.claude/settings.json) | allowed, always asked, denied |
| Example service | [src/](src) | a task API with a queue, deliberately small |

Every part has its reason in [docs/why.md](docs/why.md). To bring this into your own repository step by step, read [docs/adopting.md](docs/adopting.md).

## Limits

Hooks and permissions lower the risk of an accident. They are **not a security boundary**: the guard reads the text of a command and cannot see what a script does. For real
isolation use a container or a sandbox, and keep production out of reach.

## Tests

```bash
npm test            # service, hooks, MCP server and configuration; no database, no model, no key
npm run test:db     # the same service on a real PostgreSQL
```

CI runs them on Linux, Windows and macOS.

## Technologies

Node.js 26 running TypeScript directly, Express, zod, PostgreSQL, pg-boss, the official MCP TypeScript SDK, `node:test`, Docker, GitHub Actions.

## License

[MIT](LICENSE)
