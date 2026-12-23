import type { z } from 'zod';
import type { TaskQueue, TaskStore } from '../tasks/task.models.ts';

/** What the endpoints may use. Tests pass fakes. */
export interface Services {
  tasks: TaskStore;
  queue: TaskQueue;
  health: () => Promise<boolean>;
  recordError: (source: string, message: string) => Promise<void>;
}

export interface Answer {
  status: number;
  body: unknown;
}

/**
 * An endpoint as data: the HTTP server, docs/api.md (checked by a test) and the MCP server all read the same list, so
 * none of them can forget one.
 */
export interface Endpoint {
  method: 'get' | 'post';
  path: string;
  summary: string;
  body: z.ZodType | null;
  handle: (request: { params: Record<string, string>; body: unknown }, services: Services) => Promise<Answer>;
}

/** Ties the type of the body to its schema: `handle` gets the body already checked. */
export function endpoint<T = undefined>(definition: Omit<Endpoint, 'body' | 'handle'> & {
  body?: z.ZodType<T>;
  handle: (request: { params: Record<string, string>; body: T }, services: Services) => Promise<Answer>;
}): Endpoint {
  return { ...definition, body: definition.body ?? null, handle: definition.handle as Endpoint['handle'] };
}

/** Thrown by an endpoint to answer with an error the client may read. */
export class HttpError extends Error {
  public readonly status: number;

  public constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
