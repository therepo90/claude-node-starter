// One command from a fresh clone to a running service. Plain JavaScript: it runs before anything is installed.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(dirname(dirname(fileURLToPath(import.meta.url))));

function run(title, command, hint) {
  console.log(`\n> ${title}`);
  // a shell, because npm is a .cmd file on Windows; the commands are constants
  if (spawnSync(command, { stdio: 'inherit', shell: true }).status !== 0) {
    console.error(`\nFailed: ${title}. ${hint}`);
    process.exit(1);
  }
}

if (Number(process.versions.node.split('.')[0]) < 26) {
  console.error(`Node.js 26 or newer is needed, this is ${process.version}.`);
  process.exit(1);
}
if (!existsSync('.env')) {
  copyFileSync('.env.example', '.env');
  console.log('Created .env from .env.example');
}
if (!existsSync('node_modules')) run('Installing packages', 'npm ci', 'See the npm error above.');
run('Starting PostgreSQL in Docker', 'docker compose up -d --wait', 'Is Docker running, and is DATABASE_PORT from .env free?');
run('Starting the service (Ctrl+C stops it)', 'node --env-file=.env src/main.ts', 'See the error above.');
