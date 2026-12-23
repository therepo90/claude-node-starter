# API

Every endpoint is defined in code (`src/http/endpoints.ts`). A test fails when one is missing here.

| Endpoint | Body | Answers |
|---|---|---|
| `GET /health` | | `200 { ok: true }`, `503 { ok: false }` when the database is down |
| `POST /tasks` | `{ "title": "1 to 200 characters" }` | `201` the task, `400` wrong body |
| `GET /tasks` | | `200` the newest 100 tasks |
| `POST /tasks/:id/finish` | | `200` the task, `404` no such task. Repeating it is safe |

A task: `{ id, title, createdAt, finishedAt }`, `finishedAt` is `null` until the task is finished. Errors: `{ error, details? }`.
