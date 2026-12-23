import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { Check } from './check.ts';

/** A tiny project with the same TypeScript, so a failure can be tried without breaking this one. */
describe('Check', () => {
  const project = mkdtempSync(join(tmpdir(), 'check-'));
  const file = (path: string, content: string) => writeFileSync(join(project, path), content);
  const good = 'export const add = (a: number, b: number): number => a + b;\n';
  before(() => {
    mkdirSync(join(project, 'src'));
    symlinkSync(resolve('node_modules'), join(project, 'node_modules'), 'junction');
    cpSync('tsconfig.json', join(project, 'tsconfig.json'));
    file('package.json', '{ "type": "module" }');
    file('src/add.ts', good);
    file('src/lonely.ts', 'export const lonely = 1;\n');
    file('src/add.test.ts', "import assert from 'node:assert/strict';\nimport { it } from 'node:test';\nimport { add } from './add.ts';\nit('adds', () => assert.equal(add(1, 2), 3));\n");
    file('src/add.db.test.ts', "import { it } from 'node:test';\nimport { add } from './add.ts';\nit('needs a database', { skip: true }, () => void add(1, 1));\n");
    file('src/other.test.ts', "import { it } from 'node:test';\nimport { add } from './add.ts';\nit('uses add', () => void add(1, 1));\n");
  });
  after(() => {
    rmSync(join(project, 'node_modules')); // the link only
    rmSync(project, { recursive: true, force: true });
  });

  it('finds the tests that import the file', () => {
    const names = (path: string) => new Check(project).relatedTests(join(path)).map((t) => t.replaceAll('\\', '/'));
    assert.deepEqual(names('src/add.ts'), ['src/add.db.test.ts', 'src/add.test.ts', 'src/other.test.ts']);
    assert.deepEqual(names('src/lonely.ts'), []);
  });

  it('reports success', async () => {
    const result = await new Check(project).run('src/add.ts');
    assert.equal(result?.ok, true, result?.message);
    assert.match(result?.message ?? '', /Tests passed: \S*add\.test\.ts, \S*other\.test\.ts/);
  });

  it('does not call a database test passed, because it was not run', async () => {
    const result = await new Check(project).run('src/add.db.test.ts');
    assert.doesNotMatch(result?.message ?? '', /Tests passed/);
    assert.match(result?.message ?? '', /Not run.*add\.db\.test\.ts.*npm run test:db/);
  });

  it('reports a failing test and a type error', async () => {
    file('src/add.ts', good.replace('a + b', 'a - b'));
    const wrong = await new Check(project).run('src/add.ts');
    file('src/add.ts', good.replace('a + b', 'String(a)'));
    const untyped = await new Check(project).run('src/add.ts');
    file('src/add.ts', good);
    assert.match(wrong?.message ?? '', /Tests failed[\s\S]*adds/);
    assert.match(untyped?.message ?? '', /Type check failed[\s\S]*TS2322/);
  });

  it('ignores files that are not TypeScript or not in the project', async () => {
    for (const path of ['README.md', '../x.ts', 'node_modules/a/b.ts']) assert.equal(await new Check(project).run(path), null, path);
  });
});
