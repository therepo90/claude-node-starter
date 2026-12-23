import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { TestClient } from '../testing/test-client.ts';

describe('task endpoints', () => {
  let client: TestClient;
  beforeEach(async () => { client = await new TestClient().start(); });
  afterEach(() => client.stop());

  it('creates a task and lists it', async () => {
    const created = await client.call('POST', '/tasks', { title: '  Write the docs ' });
    assert.equal(created.status, 201);
    assert.equal(created.body.title, 'Write the docs');
    assert.deepEqual((await client.call('GET', '/tasks')).body, [created.body]);
  });

  it('rejects a wrong body and names the field', async () => {
    for (const body of [{}, { title: ' ' }, { title: 'x'.repeat(201) }]) {
      const res = await client.call('POST', '/tasks', body);
      assert.equal(res.status, 400);
      assert.equal(res.body.details[0].path, 'title');
    }
    assert.equal((await client.call('POST', '/tasks', { title: 'x', extra: 1 })).status, 400);
    assert.equal((await client.call('POST', '/tasks', '{broken')).status, 400);
  });

  it('finishes a task once, however often it is asked to', async () => {
    const { body: task } = await client.call('POST', '/tasks', { title: 'Ship it' });
    const first = await client.call('POST', `/tasks/${task.id}/finish`);
    const second = await client.call('POST', `/tasks/${task.id}/finish`);
    assert.equal(first.status, 200);
    assert.ok(first.body.finishedAt);
    assert.deepEqual(second.body, first.body);
    assert.deepEqual(client.services.queued, [task.id]);
  });

  it('answers 404 for a task that does not exist', async () => {
    for (const id of ['00000000-0000-4000-8000-000000000000', 'not-an-id']) {
      assert.equal((await client.call('POST', `/tasks/${id}/finish`)).status, 404);
    }
  });
});
