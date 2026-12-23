# Why each part is here

For every part: the problem it solves and what happens without it. A test fails when a permission, skill or hook has no entry.

> Hooks and permissions lower the risk of an accident. **They are not a security boundary.** A command can be written in many ways, and a script the agent
> runs can do anything you can. For real isolation use a container or the sandbox, and give the agent no production access.

## Rules

- **`AGENTS.md`**: an agent starts every session without knowing the project. Without it, it guesses the commands and invents its own style. It is short because
  all of it is read every time.
- **`CLAUDE.md`** only imports `AGENTS.md`, so there is one text for every tool. Two copies would soon differ.

## Skills

A skill is loaded only when it is needed, so long instructions do not fill every session.

- **`new-endpoint`**: "add an endpoint" has steps that are easy to forget: the failing test, the case of a missing thing, the docs. Without it each endpoint looks different.
- **`write-adr`**: decisions made in a chat disappear with the chat. Without a record the next session, or person, argues the same point again.
- **`review-change`**: the one who wrote the code overlooks its mistakes. The skill gives the change to a fresh pair of eyes and asks for proof, because reviewers also invent problems.

## Subagent

- **`reviewer`** has only Read, Glob and Grep. Without that limit a review can quietly turn into a rewrite. It gets the diff from the main agent, as it cannot run git.

## Hooks

Rules in a text are followed most of the time. A hook runs every time.

- **`guard`** (before a write or a command) stops writes to secrets, lock files and paths outside the project, and git commands that lose work. It asks before a
  change of the agent's own rules. Without it, one wrong `git reset --hard` costs a day of work. It is set to block when it crashes: a broken guard must not let everything pass.
  *Limits*: it reads the text of a command. It does not see what a script does, variables (`F=.env; cat $F`), aliases or encoded commands.
- **`check`** (after a write) runs the type check and the tests that import the changed file, and tells the agent the result. Without it, mistakes pile up until the end.
  *Limits*: only direct imports count, so run `npm test` before a commit. In the middle of a change over several files it reports errors that the next edit fixes.

## MCP server

- **`.mcp.json`** starts `mcp/main.ts`: endpoints, database schema, queue state, last errors. Without it the agent searches many files or guesses names of columns. It is
  read-only (the database refuses writes), and long answers are cut. Error messages come from the running service, so they may contain text written by users.

## Permissions

Allowed without asking, because they change nothing outside the project and run often. They do run the project's code: open only repositories you trust.

- `Bash(npm test)`, `Bash(npm run typecheck)`, `Bash(npm run build)`, `Bash(npm run test:file *)`: without them people click "yes" fifty times a day and stop reading.
- `mcp__service__list_endpoints`, `mcp__service__database_schema`, `mcp__service__queue_state`, `mcp__service__recent_errors`: read-only.

Always asks:

- `Bash(git commit *)`: a person decides what goes into the history.
- `Bash(git push *)`: others see it, and it may start a deployment.
- `Bash(npm install *)`: a package runs its code on your machine, and a wrong name can be a trap.
- `Bash(npm publish *)`: public and hard to take back.
- `Bash(docker compose down *)`: with `-v` it deletes the database.

Denied:

- `Read(./.env)`, `Read(./.env.local)`, `Read(./**/*.pem)`, `Read(./**/*.key)`: what the agent reads becomes part of the conversation. The project works without the agent
  knowing any secret.

Each `Bash` rule has a `PowerShell` twin, because on Windows the agent may use either.
