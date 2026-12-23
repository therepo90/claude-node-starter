import { execFile } from 'node:child_process';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';

export interface CheckResult {
  ok: boolean;
  message: string;
}

/** Type check and the tests that belong to a changed file. */
export class Check {
  private static readonly TIMEOUT_MS = 60_000;
  private static readonly MAX_OUTPUT_CHARS = 4_000;
  private static readonly TESTS = ['src/**/*.test.ts', 'mcp/**/*.test.ts', '.claude/**/*.test.ts'];
  private readonly project: string;

  public constructor(project: string) {
    this.project = resolve(project);
  }

  /** Null when there is nothing to check: not TypeScript, or not in this project. */
  public async run(file: string): Promise<CheckResult | null> {
    const path = relative(this.project, resolve(this.project, file));
    if (!path.endsWith('.ts') || path.startsWith('..') || resolve(path) === path || path.split(sep).includes('node_modules')) return null;
    const related = this.relatedTests(path);
    // these skip themselves without a database, and "skipped" must not look like "passed"
    const needDatabase = related.filter((t) => t.endsWith('.db.test.ts'));
    const tests = related.filter((t) => !needDatabase.includes(t));
    const [types, tested] = await Promise.all([
      this.node([join('node_modules', 'typescript', 'bin', 'tsc'), '--noEmit', '--pretty', 'false']),
      tests.length ? this.node(['--test', '--test-reporter=spec', ...tests]) : null,
    ]);
    const problems = [types.ok ? '' : `Type check failed:\n${types.output}`, tested === null || tested.ok ? '' : `Tests failed (${tests.join(', ')}):\n${tested.output}`].filter(Boolean);
    if (problems.length) return { ok: false, message: problems.join('\n\n') };
    const parts = ['Type check passed.'];
    if (tests.length) parts.push(`Tests passed: ${tests.join(', ')}.`);
    if (needDatabase.length) parts.push(`Not run, they need a database: ${needDatabase.join(', ')}. Use npm run test:db.`);
    if (!related.length) parts.push('No test imports this file.');
    return { ok: true, message: parts.join(' ') };
  }

  /** The file itself when it is a test, else its own test and every test that imports it directly. */
  public relatedTests(path: string): string[] {
    if (path.endsWith('.test.ts')) return existsSync(join(this.project, path)) ? [path] : [];
    const own = path.replace(/\.ts$/, '.test.ts');
    const imported = `/${basename(path)}'`;
    return globSync(Check.TESTS, { cwd: this.project })
      .filter((test) => test === own || readFileSync(join(this.project, test), 'utf8').includes(imported))
      .sort();
  }

  private node(args: string[]): Promise<{ ok: boolean; output: string }> {
    // a test run started by a test must not report to the outer one
    const { NODE_TEST_CONTEXT: _outer, ...env } = process.env;
    return new Promise((done) => {
      execFile(process.execPath, args, { cwd: this.project, env, timeout: Check.TIMEOUT_MS, maxBuffer: 10_000_000 }, (err, stdout, stderr) => {
        const output = `${stdout}${err?.killed ? '\nStopped: took too long' : stderr}`.trim();
        // the end of the output says what failed
        done({ ok: !err, output: output.length > Check.MAX_OUTPUT_CHARS ? `...${output.slice(-Check.MAX_OUTPUT_CHARS)}` : output });
      });
    });
  }
}
