import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

/** The part of the PreToolUse input this hook uses. */
export interface ToolCall {
  tool_name: string;
  tool_input: { file_path?: string; notebook_path?: string; command?: string };
  cwd: string;
  scratchpad_dir?: string;
}

export interface Decision {
  decision: 'deny' | 'ask';
  reason: string;
}

const deny = (reason: string): Decision => ({ decision: 'deny', reason });
const ask = (reason: string): Decision => ({ decision: 'ask', reason });

/** Decides about one tool call before it runs. Null = no objection; the permission rules still apply. */
export class Guard {
  private static readonly SECRET_NAMES = /^(\.env(\..+)?|.+\.(pem|key|p12|pfx)|id_(rsa|ecdsa|ed25519))$/i;
  private static readonly LOCK_FILES = new Set(['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml']);
  /** Options of git itself that take a value, so the word after them is not the subcommand. */
  private static readonly GIT_VALUE_OPTIONS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);
  private static readonly SHELLS = /^(ba|z|da|k)?sh(\.exe)?$|^(powershell|pwsh|cmd)(\.exe)?$/i;
  private readonly project: string;

  public constructor(project: string) {
    this.project = Guard.real(resolve(project));
  }

  public check(call: ToolCall): Decision | null {
    const path = call.tool_input.file_path ?? call.tool_input.notebook_path;
    if (path !== undefined) return this.checkWrite(resolve(call.cwd, path), call.scratchpad_dir);
    if (call.tool_input.command !== undefined) return Guard.checkCommand(call.tool_input.command);
    return null;
  }

  private checkWrite(target: string, scratchpad: string | undefined): Decision | null {
    const file = Guard.real(target);
    const name = basename(file);
    if (Guard.isSecret(name) || Guard.isSecret(basename(target))) return deny(`${name} can hold secrets. Ask the user to change it; new settings go to .env.example.`);
    if (Guard.LOCK_FILES.has(name)) return deny(`${name} is written by npm. Change package.json and ask the user to run npm install.`);
    if (scratchpad && Guard.inside(Guard.real(resolve(scratchpad)), file)) return null;
    if (!Guard.inside(this.project, file)) return deny(`This file is outside the project (${this.project}).`);
    const parts = relative(this.project, file).toLowerCase().split(sep);
    if (parts[0] === '.git') return deny('Files in .git are changed only by git.');
    if (parts[0] === '.mcp.json' || (parts[0] === '.claude' && (parts[1] === 'hooks' || parts[1]?.startsWith('settings')))) {
      return ask('This changes the rules the agent works under. Please review it.');
    }
    return null;
  }

  /** Public for tests: looks at every command of a line, also inside `bash -c "..."`. */
  public static checkCommand(line: string): Decision | null {
    for (const words of Guard.commands(line)) {
      const found = Guard.checkGit(words) ?? Guard.checkSecrets(words);
      if (found) return found;
      if (words.some((w) => Guard.SHELLS.test(basename(w)))) {
        for (const word of words.filter((w) => /\s/.test(w))) {
          const nested = Guard.checkCommand(word);
          if (nested) return nested;
        }
      }
    }
    return null;
  }

  private static checkSecrets(words: readonly string[]): Decision | null {
    const secret = words.find((w) => !w.startsWith('--env-file') && Guard.isSecret(basename(w.replace(/^.*[=>]/, ''))));
    return secret ? deny(`This command touches ${basename(secret)}, which can hold secrets. Ask the user to do it.`) : null;
  }

  private static checkGit(words: readonly string[]): Decision | null {
    const start = words.findIndex((w) => /^git(\.exe)?$/i.test(basename(w)));
    if (start < 0) return null;
    let at = start + 1;
    while (words[at]?.startsWith('-')) at += Guard.GIT_VALUE_OPTIONS.has(words[at] ?? '') ? 2 : 1;
    const command = words[at];
    const args = words.slice(at + 1);
    /** A long option, or a letter in a group of short ones (-fd). */
    const has = (long: string, short?: string) => args.some((a) => a === long || a.startsWith(`${long}=`) || (short !== undefined && /^-[a-z]+$/i.test(a) && a.includes(short)));

    if (command === 'push' && (has('--force', 'f') || has('--force-with-lease') || has('--mirror') || has('--delete', 'd') || args.some((a) => /^[+:]/.test(a)))) {
      return deny('Rewriting or deleting pushed work can destroy commits of other people. Ask the user to do it.');
    }
    if (command === 'reset' && has('--hard')) return deny('git reset --hard throws away uncommitted work. Ask the user to do it.');
    if (command === 'clean' && has('--force', 'f')) return deny('git clean deletes files that git cannot bring back. Ask the user to do it.');
    if ((command === 'checkout' && (args.includes('--') || args.includes('.') || has('--force', 'f'))) || (command === 'restore' && !(has('--staged', 'S') && !has('--worktree', 'W')))) {
      return deny('This overwrites uncommitted changes. Ask the user to do it.');
    }
    if (command === 'branch' && has('--delete', 'D') && (has('--force', 'f') || args.some((a) => /^-[a-z]*D/.test(a)))) return deny('This deletes a branch that may not be merged. Ask the user to do it.');
    if (command === 'stash' && (args[0] === 'drop' || args[0] === 'clear')) return deny('This deletes stashed work. Ask the user to do it.');
    if (command === 'filter-branch' || command === 'filter-repo') return deny('Rewriting history is for the user.');
    if ((command === 'commit' || command === 'push') && has('--no-verify')) return deny('Do not skip the checks of the repository. Fix what they report.');
    return null;
  }

  /** Splits a line into commands and words. Not a full shell parser: see the limits in docs/why.md. */
  private static commands(line: string): string[][] {
    const commands: string[][] = [[]];
    let word: string | null = null;
    let quote: string | null = null;
    const endWord = () => {
      if (word !== null) commands.at(-1)?.push(word);
      word = null;
    };
    for (const char of line) {
      if (quote) {
        if (char === quote) quote = null;
        else word = (word ?? '') + char;
      } else if (char === '"' || char === "'") {
        quote = char;
        word ??= '';
      } else if (/[;&|\n(){}`]/.test(char)) {
        endWord();
        commands.push([]);
      } else if (/[\s<>]/.test(char)) {
        endWord();
      } else {
        word = (word ?? '') + char;
      }
    }
    endWord();
    return commands.filter((c) => c.length > 0);
  }

  private static isSecret(name: string): boolean {
    return Guard.SECRET_NAMES.test(name) && name.toLowerCase() !== '.env.example';
  }

  /** Follows links, also for a file that does not exist yet, so a link cannot lead out of the project. */
  private static real(path: string): string {
    if (existsSync(path)) return realpathSync.native(path);
    const parent = dirname(path);
    return parent === path ? path : join(Guard.real(parent), basename(path));
  }

  private static inside(folder: string, file: string): boolean {
    const way = relative(folder, file);
    return way !== '' && way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way);
  }
}
