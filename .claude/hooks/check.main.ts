// PostToolUse hook after Write and Edit. The change is already on disk; this only tells the agent whether it works.
import { text } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { Check } from './check.ts';

const input = JSON.parse(await text(process.stdin)) as { tool_input: { file_path?: string } };
const result = input.tool_input.file_path ? await new Check(fileURLToPath(new URL('../../', import.meta.url))).run(input.tool_input.file_path) : null;
if (result?.ok === false) console.log(JSON.stringify({ decision: 'block', reason: result.message }));
if (result?.ok) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: result.message } }));
