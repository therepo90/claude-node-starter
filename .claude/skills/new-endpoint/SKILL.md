---
name: new-endpoint
description: Add an HTTP endpoint to this service the way the project does it - contract, failing test, code, docs. Use when asked for a new endpoint, route or API operation.
argument-hint: "[method path, what it does]"
---

Add the endpoint: $ARGUMENTS

1. **Look first.** Call the `list_endpoints` tool of the `service` MCP server. If a similar endpoint exists, say so before adding another.
2. **Contract.** Write down in one or two sentences: method, path, body, answers with status codes, what happens on a repeated call. Ask only if
   the request leaves something open that changes the contract.
3. **Failing test.** Add tests to the `*.endpoints.test.ts` next to the code with `TestClient`: the normal case, wrong input, something that does not
   exist. Run them with `npm run test:file -- <path>` and see them fail for the right reason.
4. **Code.** Define it with `endpoint({ ... })` in the `*.endpoints.ts` of its area. A body gets a `z.strictObject` schema. Missing things are
   `HttpError(404, ...)`. New storage goes through the interface in `*.models.ts`: extend it, the class in `src/db/` and `FakeServices`.
5. **Docs.** Add a row to `docs/api.md`. A test fails without it.
6. **Check.** Run `npm test`. If SQL changed, also `npm run test:db`. Report the contract, the changed files and what you did not check.
