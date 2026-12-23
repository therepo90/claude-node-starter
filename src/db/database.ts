import pg from 'pg';
import type { Task, TaskStore } from '../tasks/task.models.ts';

interface TaskRow {
  id: string;
  title: string;
  created_at: Date;
  finished_at: Date | null;
}

/** Everything the service stores in PostgreSQL, apart from the queue. */
export class Database implements TaskStore {
  private static readonly LIST_LIMIT = 100;
  private static readonly TABLES = `
    create table if not exists tasks (
      id uuid primary key default gen_random_uuid(),
      title text not null,
      created_at timestamptz not null default now(),
      finished_at timestamptz
    );
    create index if not exists tasks_newest on tasks (created_at desc);
    create table if not exists finished_log (
      task_id uuid primary key references tasks (id) on delete cascade,
      logged_at timestamptz not null default now()
    );
    create table if not exists service_errors (
      id bigint generated always as identity primary key,
      at timestamptz not null default now(),
      source text not null,
      message text not null
    );`;
  private readonly pool: pg.Pool;

  public constructor(url: string, schema = 'public') {
    this.pool = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 5_000, options: `-c search_path=${schema}` });
    this.pool.on('error', (err) => console.error(`Database connection lost: ${err.message}`));
  }

  public async start(): Promise<void> {
    await this.pool.query(Database.TABLES);
  }

  public async stop(): Promise<void> {
    await this.pool.end();
  }

  public async isUp(): Promise<boolean> {
    return this.pool.query('select 1').then(
      () => true,
      () => false,
    );
  }

  public async create(title: string): Promise<Task> {
    const { rows } = await this.pool.query<TaskRow>('insert into tasks (title) values ($1) returning *', [title]);
    return Database.task(rows[0]!);
  }

  public async list(): Promise<Task[]> {
    const { rows } = await this.pool.query<TaskRow>('select * from tasks order by created_at desc limit $1', [Database.LIST_LIMIT]);
    return rows.map(Database.task);
  }

  public async finish(id: string): Promise<Task | null> {
    const { rows } = await this.pool.query<TaskRow>('update tasks set finished_at = coalesce(finished_at, now()) where id = $1 returning *', [id]);
    return rows[0] ? Database.task(rows[0]) : null;
  }

  /** Done by the worker; a repeated job changes nothing. */
  public async logFinished(taskId: string): Promise<void> {
    await this.pool.query('insert into finished_log (task_id) select id from tasks where id = $1 on conflict do nothing', [taskId]);
  }

  public async recordError(source: string, message: string): Promise<void> {
    await this.pool.query('insert into service_errors (source, message) values ($1, $2)', [source, message.slice(0, 2_000)]);
  }

  private static task(this: void, row: TaskRow): Task {
    return { id: row.id, title: row.title, createdAt: row.created_at.toISOString(), finishedAt: row.finished_at?.toISOString() ?? null };
  }
}
