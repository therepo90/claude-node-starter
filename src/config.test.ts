import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('reads the environment and fills in the port', () => {
    assert.deepEqual(loadConfig({ DATABASE_URL: 'postgres://u:p@h/d' }), { port: 3010, databaseUrl: 'postgres://u:p@h/d' });
  });

  it('names a wrong variable without showing its value', () => {
    assert.throws(() => loadConfig({ DATABASE_URL: 'mysql://user:hunter2@h/d' }), (err: Error) => err.message.includes('DATABASE_URL') && !err.message.includes('hunter2'));
  });
});
