import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { describe, it } from 'node:test';

const read = (path: string) => readFileSync(path, 'utf8');
/** The simple `name: value` header our files use; Claude Code ignores unknown fields without a word, so a typo must fail here. */
function header(path: string): Record<string, string> {
  const [, block] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(read(path)) ?? [];
  assert.ok(block, `${path}: no header on the first line`);
  return Object.fromEntries(block.split(/\r?\n/).map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]));
}
const skills = globSync('.claude/skills/*/SKILL.md');
const agents = globSync('.claude/agents/*.md');
const settings = JSON.parse(read('.claude/settings.json'));
const why = read('docs/why.md');

describe('Claude Code configuration', () => {
  it('has skills with a valid header', () => {
    assert.equal(skills.length, 3);
    for (const path of skills) {
      const { name, description, ...rest } = header(path);
      assert.equal(name, basename(dirname(path)));
      assert.ok(description && description.length <= 1_536 && /use (when|after|before)/i.test(description), `${path}: the description must say when to use it`);
      assert.deepEqual(Object.keys(rest).filter((k) => k !== 'argument-hint'), []);
    }
  });

  it('has a reviewer that can only read', () => {
    assert.equal(agents.length, 1);
    assert.deepEqual(header(agents[0]!).tools?.split(', ').sort(), ['Glob', 'Grep', 'Read']);
  });

  it('points to hook and server files that exist', () => {
    const hooks = Object.values(settings.hooks).flat().flatMap((group: any) => group.hooks);
    const servers = Object.values(JSON.parse(read('.mcp.json')).mcpServers);
    for (const { command, args } of [...hooks, ...servers] as { command: string; args: string[] }[]) {
      assert.equal(command, 'node');
      const file = args[0]!.replace(/^\$\{CLAUDE_PROJECT_DIR(:-\.)?\}\//, '');
      assert.ok(existsSync(file), file);
    }
  });

  it('blocks the call when the guard itself fails', () => {
    assert.equal(settings.hooks.PreToolUse[0].hooks[0].onFailure, 'block');
  });

  it('has the same rules for Bash and PowerShell', () => {
    for (const list of Object.values(settings.permissions) as string[][]) {
      const of = (tool: string) => list.filter((r) => r.startsWith(`${tool}(`)).map((r) => r.slice(tool.length)).sort();
      assert.deepEqual(of('Bash'), of('PowerShell'));
    }
  });

  it('gives a reason for every rule, skill, hook and tool in docs/why.md', () => {
    const rules = (Object.values(settings.permissions).flat() as string[]).filter((r) => !r.startsWith('PowerShell('));
    const names = [...rules, ...skills.map((p) => basename(dirname(p))), 'guard', 'check', 'reviewer', '.mcp.json', 'CLAUDE.md'];
    assert.deepEqual(names.filter((n) => !why.includes(`\`${n}\``)), []);
  });
});
