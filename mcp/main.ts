import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadConfig } from '../src/config.ts';
import { createServer } from './server.ts';
import { PgServiceInfo } from './service-info.ts';

// stdout belongs to the protocol: never print to it here
const project = fileURLToPath(new URL('../', import.meta.url));
const file = ['.env', '.env.example'].map((name) => project + name).find((path) => existsSync(path));
if (file) process.loadEnvFile(file);
await createServer(new PgServiceInfo(loadConfig(process.env).databaseUrl)).connect(new StdioServerTransport());
