import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { TestClient } from '../testing/test-client.ts';
import { endpoints } from './endpoints.ts';

describe('app', () => {
  let client: TestClient;
  beforeEach(async () => { client = await new TestClient().start(); });
  afterEach(() => client.stop());

  it('reports health', async () => {
    assert.deepEqual(await client.call('GET', '/health'), { status: 200, body: { ok: true } });
    client.services.broken = true;
    assert.equal((await client.call('GET', '/health')).status, 503);
  });

  it('hides an unexpected error from the client and records it', async (t) => {
    t.mock.method(console, 'error', () => {});
    client.services.broken = true;
    assert.deepEqual(await client.call('GET', '/tasks'), { status: 500, body: { error: 'Internal error' } });
    assert.deepEqual(client.services.errors, ['GET /tasks: fake database is down']);
  });

  it('answers 404 for an unknown address', async () => {
    assert.equal((await client.call('GET', '/nothing')).status, 404);
  });

  it('has every endpoint described in docs/api.md', () => {
    const docs = readFileSync('docs/api.md', 'utf8');
    const missing = endpoints.map((e) => `${e.method.toUpperCase()} ${e.path}`).filter((name) => !docs.includes(`\`${name}\``));
    assert.deepEqual(missing, []);
  });
});
