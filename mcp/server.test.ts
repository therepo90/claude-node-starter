import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { endpoints } from '../src/http/endpoints.ts';
import { createServer, MAX_ANSWER_CHARS } from './server.ts';
import type { ServiceInfo } from './service-info.ts';

const info = (changes: Partial<ServiceInfo> = {}): ServiceInfo => ({
  schema: async () => [{ table: 'tasks', column: 'id', type: 'uuid', nullable: false }],
  queue: async () => [{ state: 'completed', jobs: 2 }],
  errors: async (limit) => Array.from({ length: limit }, (_, i) => ({ at: '2026-01-01T00:00:00.000Z', source: 'GET /tasks', message: `error ${i}` })),
  ...changes,
});

describe('MCP server', () => {
  const client = () => new Client({ name: 'test', version: '1' });
  let open: Client | null = null;
  afterEach(async () => { await open?.close(); open = null; });

  async function connect(service: ServiceInfo): Promise<Client> {
    const [mine, theirs] = InMemoryTransport.createLinkedPair();
    open = client();
    await Promise.all([createServer(service).connect(theirs), open.connect(mine)]);
    return open;
  }
  const call = async (c: Client, name: string, args: Record<string, unknown> = {}) => {
    const result = (await c.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
    return { failed: result.isError === true, text: result.content[0]?.text ?? '' };
  };

  it('offers four tools, all marked as read-only', async () => {
    const { tools } = await (await connect(info())).listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ['database_schema', 'list_endpoints', 'queue_state', 'recent_errors']);
    assert.ok(tools.every((t) => t.annotations?.readOnlyHint));
  });

  it('lists every endpoint from the code', async () => {
    const { text } = await call(await connect(info()), 'list_endpoints');
    assert.equal(JSON.parse(text).length, endpoints.length);
    assert.match(text, /POST \/tasks\/:id\/finish/);
  });

  it('checks the limit of recent_errors', async () => {
    const c = await connect(info());
    assert.equal(JSON.parse((await call(c, 'recent_errors')).text).length, 10);
    assert.equal(JSON.parse((await call(c, 'recent_errors', { limit: 3 })).text).length, 3);
    assert.equal((await call(c, 'recent_errors', { limit: 5_000 }).catch(() => ({ failed: true }))).failed, true);
  });

  it('cuts a long answer and says so', async () => {
    const { text } = await call(await connect(info({ errors: async () => [{ at: '', source: '', message: 'x'.repeat(50_000) }] })), 'recent_errors');
    assert.ok(text.length < MAX_ANSWER_CHARS + 100);
    assert.match(text, /\[cut: /);
  });

  it('explains a failure without the address of the database', async () => {
    const down = Object.assign(new Error('connect to secret-host failed'), { code: 'ECONNREFUSED' });
    const { failed, text } = await call(await connect(info({ queue: async () => { throw down; } })), 'queue_state');
    assert.equal(failed, true);
    assert.match(text, /ECONNREFUSED/);
    assert.doesNotMatch(text, /secret-host/);
  });

  it('starts as a real process over stdio, as Claude Code starts it', async () => {
    open = client();
    await open.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp/main.ts'], stderr: 'pipe' }));
    assert.equal((await open.listTools()).tools.length, 4);
  });
});
