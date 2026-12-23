# Bringing this into an existing repository

Take one step at a time and work with it for some days. Every step is useful alone.

1. **`AGENTS.md`**: commands, five rules people really repeat in reviews, and what is not allowed. One page. Add a rule when the agent makes the same mistake twice, remove one nobody needs.
2. **Permissions**: allow the test and type check commands, ask for push and install, deny secrets.
3. **The guard hook** with its tests. Change the lists in `guard.ts` to your own secrets and generated files.
4. **The check hook**, if your type check takes seconds. If it takes minutes, check only the changed package, or leave it to CI.
5. **One skill** for the work you repeat most. Write down how your best colleague does it.
6. **The reviewer**, next to the review by people, not in place of it.
7. **An MCP server**, last, when you see the agent guess the same facts again and again. Start with one read-only tool.

## What not to give to an agent

- Production: databases, servers, deployment keys, customer data. Give it a local database with invented data.
- Your personal tokens with wide rights. Create a separate one with few rights and an end date.
- The last word on a merge, a release, a migration of data or a security fix.
- Work nobody will read. If a change is too large to review, ask for smaller ones.

## How to see whether it helps

Compare before and after on your own repository: comments per review, broken builds, how often you stop the agent. This project gives no numbers, because
there are none that would hold for your team.
