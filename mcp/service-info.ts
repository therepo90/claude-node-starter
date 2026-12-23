import pg from 'pg';
import { TaskWorker } from '../src/queue/task-worker.ts';

export interface Column { table: string; column: string; type: string; nullable: boolean }
export interface QueueState { state: string; jobs: number }
export interface ServiceErrorRow { at: string; source: string; message: string }

/** What the MCP server may know about the running service. Tests pass a fake. */
export interface ServiceInfo {
  schema(): Promise<Column[]>;
  queue(): Promise<QueueState[]>;
  errors(limit: number): Promise<ServiceErrorRow[]>;
}

/** Reads from PostgreSQL. Every connection is read-only, so not even a bug here can change data. */
export class PgServiceInfo implements ServiceInfo {
  private readonly pool: pg.Pool;

  public constructor(url: string) {
    this.pool = new pg.Pool({
      connectionString: url, max: 1, connectionTimeoutMillis: 3_000, idleTimeoutMillis: 5_000,
      options: '-c default_transaction_read_only=on -c statement_timeout=3000',
    });
    this.pool.on('error', () => {}); // the next call reports it
  }

  public async schema(): Promise<Column[]> {
    const { rows } = await this.pool.query<Column>(
      `select table_name as "table", column_name as "column", data_type as type, is_nullable = 'YES' as nullable
       from information_schema.columns where table_schema = 'public' order by table_name, ordinal_position`,
    );
    return rows;
  }

  public async queue(): Promise<QueueState[]> {
    const { rows } = await this.pool.query<QueueState>('select state::text as state, count(*)::int as jobs from pgboss.job where name = $1 group by state order by state', [TaskWorker.QUEUE]);
    return rows;
  }

  public async errors(limit: number): Promise<ServiceErrorRow[]> {
    const { rows } = await this.pool.query<{ at: Date; source: string; message: string }>('select at, source, message from service_errors order by id desc limit $1', [limit]);
    return rows.map((r) => ({ ...r, at: r.at.toISOString() }));
  }
}
