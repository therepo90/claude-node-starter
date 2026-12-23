import { loadConfig } from './config.ts';
import { Database } from './db/database.ts';
import { createApp } from './http/app.ts';
import { TaskWorker } from './queue/task-worker.ts';

const config = loadConfig(process.env);
const database = new Database(config.databaseUrl);
const worker = new TaskWorker(config.databaseUrl, (taskId) => database.logFinished(taskId));
await database.start();
await worker.start();

const app = createApp({
  tasks: database,
  queue: worker,
  health: () => database.isUp(),
  recordError: (source, message) => database.recordError(source, message),
});
// this machine only: the example has no login
const server = app.listen(config.port, '127.0.0.1', (err) => {
  if (err) {
    console.error(`Cannot listen on port ${config.port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`Ready: http://127.0.0.1:${config.port}/health`);
});

let stopping = false;
async function stop(): Promise<void> {
  if (stopping) return;
  stopping = true;
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await worker.stop();
  await database.stop();
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
