import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import pg from 'pg';
import { TaskWorker } from '../queue/task-worker.ts';
import { Database } from './database.ts';

const url = process.env.DATABASE_URL;

/** Runs on a real PostgreSQL ("npm run test:db", CI) in schemas of its own, removed afterwards. */
describe('Database and TaskWorker', { skip: !url && 'needs DATABASE_URL: npm run test:db' }, () => {
  const schema = `test_${process.pid}_${Date.now()}`;
  const admin = new pg.Client({ connectionString: url });
  const database = new Database(url ?? '', schema);
  const worker = new TaskWorker(url ?? '', (id) => database.logFinished(id), `${schema}_queue`);

  before(async () => {
    await admin.connect();
    await admin.query(`create schema ${schema}`);
    await database.start();
    await worker.start();
  });
  after(async () => {
    await worker.stop();
    await database.stop();
    await admin.query(`drop schema if exists ${schema} cascade; drop schema if exists ${schema}_queue cascade`);
    await admin.end();
  });

  it('starts again on an existing database', async () => {
    await database.start();
    assert.equal(await database.isUp(), true);
  });

  it('finishes a task once and lets the worker log it once', async () => {
    const task = await database.create('Try PostgreSQL');
    const first = await database.finish(task.id);
    assert.deepEqual(await database.finish(task.id), first);
    await worker.taskFinished(task.id);
    await worker.taskFinished(task.id);
    const logged = async () => (await admin.query(`select count(*)::int as n from ${schema}.finished_log`)).rows[0].n as number;
    for (let i = 0; i < 60 && (await logged()) === 0; i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(await logged(), 1);
    const jobs = await admin.query(`select count(*)::int as n from ${schema}_queue.job where name = $1`, [TaskWorker.QUEUE]);
    assert.equal(jobs.rows[0].n, 1);
  });

  it('returns null for an unknown task', async () => {
    assert.equal(await database.finish('00000000-0000-4000-8000-000000000000'), null);
  });
});
