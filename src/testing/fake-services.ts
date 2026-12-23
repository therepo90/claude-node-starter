import { randomUUID } from 'node:crypto';
import type { Services } from '../http/endpoint.ts';
import type { Task, TaskQueue, TaskStore } from '../tasks/task.models.ts';

/** In-memory services for endpoint tests. */
export class FakeServices implements Services, TaskStore, TaskQueue {
  public readonly tasks = this;
  public readonly queue = this;
  public readonly queued: string[] = [];
  public readonly errors: string[] = [];
  public broken = false;
  private readonly stored: Task[] = [];

  public health = async (): Promise<boolean> => !this.broken;

  public recordError = async (source: string, message: string): Promise<void> => {
    this.errors.push(`${source}: ${message}`);
  };

  public async create(title: string): Promise<Task> {
    const task: Task = { id: randomUUID(), title, createdAt: new Date().toISOString(), finishedAt: null };
    this.stored.unshift(task);
    return task;
  }

  public async list(): Promise<Task[]> {
    if (this.broken) throw new Error('fake database is down');
    return this.stored;
  }

  public async finish(id: string): Promise<Task | null> {
    const task = this.stored.find((t) => t.id === id);
    if (task) task.finishedAt ??= new Date().toISOString();
    return task ?? null;
  }

  public async taskFinished(taskId: string): Promise<void> {
    if (!this.queued.includes(taskId)) this.queued.push(taskId);
  }
}
