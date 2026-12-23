// PreToolUse hook. Claude Code sends the tool call on stdin; "onFailure": "block" in settings.json stops the call if this crashes.
import { text } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { Guard, type ToolCall } from './guard.ts';

const project = fileURLToPath(new URL('../../', import.meta.url));
const found = new Guard(project).check(JSON.parse(await text(process.stdin)) as ToolCall);
if (found) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: found.decision, permissionDecisionReason: found.reason } }));
}
