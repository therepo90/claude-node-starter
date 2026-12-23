import { z } from 'zod';
import { endpoint, HttpError } from '../http/endpoint.ts';

const newTask = z.strictObject({ title: z.string().trim().min(1).max(200) });

export const taskEndpoints = [
  endpoint({
    method: 'post',
    path: '/tasks',
    summary: 'Create a task',
    body: newTask,
    handle: async ({ body }, { tasks }) => ({ status: 201, body: await tasks.create(body.title) }),
  }),
  endpoint({
    method: 'get',
    path: '/tasks',
    summary: 'List the newest 100 tasks',
    handle: async (_request, { tasks }) => ({ status: 200, body: await tasks.list() }),
  }),
  endpoint({
    method: 'post',
    path: '/tasks/:id/finish',
    summary: 'Finish a task; repeating it is safe',
    handle: async ({ params }, { tasks, queue }) => {
      const id = z.uuid().safeParse(params.id);
      const task = id.success ? await tasks.finish(id.data) : null;
      if (!task) throw new HttpError(404, 'Task not found');
      // after a failure here the client repeats the call: finishing and queueing are both idempotent
      await queue.taskFinished(task.id);
      return { status: 200, body: task };
    },
  }),
];
