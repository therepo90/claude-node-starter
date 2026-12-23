import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { Guard } from './guard.ts';

const folder = mkdtempSync(join(tmpdir(), 'guard-'));
const project = join(folder, 'project');
const outside = join(folder, 'outside');
mkdirSync(join(project, 'src'), { recursive: true });
mkdirSync(outside);
after(() => rmSync(folder, { recursive: true, force: true }));

const write = (file_path: string, scratchpad_dir?: string) =>
  new Guard(project).check({ tool_name: 'Write', tool_input: { file_path }, cwd: project, ...(scratchpad_dir ? { scratchpad_dir } : {}) })?.decision ?? 'pass';
const command = (line: string) => Guard.checkCommand(line)?.decision ?? 'pass';

describe('Guard, writing files', () => {
  it('lets the agent write in the project', () => {
    for (const file of ['src/new.ts', join(project, 'README.md'), '.env.example', 'src/keyboard.ts', '.claude/skills/x/SKILL.md', '.github/workflows/ci.yml']) assert.equal(write(file), 'pass', file);
  });

  it('protects secrets, lock files and .git', () => {
    for (const file of ['.env', '.env.local', '.ENV', 'src/.env', 'certs/server.pem', 'server.KEY', 'id_rsa', 'package-lock.json', '.git/config', '.git/hooks/pre-commit']) assert.equal(write(file), 'deny', file);
  });

  it('keeps the agent in the project', () => {
    for (const file of [join(outside, 'a.txt'), '../outside/a.txt', 'src/../../a.txt', `${project}-copy/a.txt`]) assert.equal(write(file), 'deny', file);
  });

  it('does not follow a link out of the project', () => {
    symlinkSync(outside, join(project, 'link'), 'junction');
    assert.equal(write('link/a.txt'), 'deny');
  });

  it('allows the scratchpad of the session, but no secrets in it', () => {
    assert.equal(write(join(outside, 'notes.txt'), outside), 'pass');
    assert.equal(write(join(outside, '.env'), outside), 'deny');
  });

  it('asks before the agent changes its own rules', () => {
    for (const file of ['.claude/settings.json', '.claude/settings.local.json', '.claude/hooks/guard.ts', '.mcp.json']) assert.equal(write(file), 'ask', file);
  });
});

describe('Guard, shell commands', () => {
  it('lets ordinary commands pass', () => {
    for (const line of [
      'npm test', 'git status', 'git diff --stat', 'git add -A', 'git commit -m "fix: never read .env"', 'git push origin main', 'git restore --staged src/a.ts',
      'git checkout -b feature', 'git branch -d merged', 'git log --format=%h', 'node --env-file=.env src/main.ts', 'cat .env.example', 'git stash', 'echo "git reset --hard"',
    ]) assert.equal(command(line), 'pass', line);
  });

  it('stops git commands that lose work', () => {
    for (const line of [
      'git push --force', 'git push -f origin main', 'git push --force-with-lease', 'git push origin +main', 'git push origin :old', 'git push --delete origin old', 'git reset --hard HEAD~1',
      'git clean -fd', 'git checkout -- src/a.ts', 'git checkout .', 'git restore src/a.ts', 'git branch -D work', 'git stash clear', 'git filter-branch --all', 'git commit --no-verify -m x',
    ]) assert.equal(command(line), 'deny', line);
  });

  it('finds them in longer lines and other forms', () => {
    for (const line of ['npm test && git reset --hard', 'git -C . reset --hard', 'git -c a.b=c push --force', '/usr/bin/git clean -xdf', 'cd src; git.exe push -f', 'bash -c "git reset --hard"', 'echo $(git clean -f)', 'powershell -Command "git push --force"']) {
      assert.equal(command(line), 'deny', line);
    }
  });

  it('stops commands that touch secrets', () => {
    for (const line of ['cat .env', 'echo A=1 > .env', 'echo A=1 >>.env', 'cp .env.example .env', 'Get-Content .env', 'type "certs/server.key"', 'rm -f ./.env.local']) assert.equal(command(line), 'deny', line);
  });
});

describe('guard.main.ts, started as Claude Code starts it', () => {
  const run = (input: string) => spawnSync(process.execPath, ['.claude/hooks/guard.main.ts'], { input, encoding: 'utf8' });

  it('answers with a denial and its reason', () => {
    const { status, stdout } = run(JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: '.env', content: 'A=1' }, cwd: process.cwd() }));
    const { hookSpecificOutput: out } = JSON.parse(stdout);
    assert.equal(status, 0);
    assert.deepEqual([out.hookEventName, out.permissionDecision], ['PreToolUse', 'deny']);
    assert.match(out.permissionDecisionReason, /secrets/);
  });

  it('says nothing when it has no objection', () => {
    const { status, stdout } = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm test' }, cwd: process.cwd() }));
    assert.deepEqual([status, stdout], [0, '']);
  });

  it('fails on input it cannot read, so that onFailure blocks the call', () => {
    assert.notEqual(run('not json').status, 0);
  });
});
