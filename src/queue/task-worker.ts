import { PgBoss } from 'pg-boss';
import { z } from 'zod';
import type { TaskQueue } from '../tasks/task.models.ts';

/** The queue (pg-boss, in the same PostgreSQL) and its only worker. */
export class TaskWorker implements TaskQueue {
  public static readonly QUEUE = 'task-finished';
  private static readonly job = z.object({ taskId: z.uuid() });
  private readonly boss: PgBoss;
  private readonly onFinished: (taskId: string) => Promise<void>;

  public constructor(url: string, onFinished: (taskId: string) => Promise<void>, schema = 'pgboss') {
    this.boss = new PgBoss({ connectionString: url, schema, max: 3 });
    this.boss.on('error', (err) => console.error(`Queue error: ${String(err)}`));
    this.onFinished = onFinished;
  }

  public async start(): Promise<void> {
    await this.boss.start();
    await this.boss.createQueue(TaskWorker.QUEUE, { retryLimit: 5, retryDelay: 2, retryBackoff: true, expireInSeconds: 60 });
    await this.boss.work<unknown>(TaskWorker.QUEUE, { pollingIntervalSeconds: 1 }, async (jobs) => {
      for (const job of jobs) await this.onFinished(TaskWorker.job.parse(job.data).taskId);
    });
  }

  public async stop(): Promise<void> {
    await this.boss.stop({ graceful: true, timeout: 5_000 });
  }

  public async taskFinished(taskId: string): Promise<void> {
    // the task's id is the job's id, so the same task cannot be queued twice
    await this.boss.send(TaskWorker.QUEUE, { taskId }, { id: taskId });
  }
}
