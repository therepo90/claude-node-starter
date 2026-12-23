---
name: review-change
description: Review the current uncommitted change against the rules of this project and report problems by severity. Use before a commit or when asked to review a change.
---

1. Run `git status --short` and `git diff HEAD`. Include new files. If there is no change, say so and stop.
2. Give the list of files and the diff to the `reviewer` subagent. It can read files but cannot change them.
3. Check every problem it reports in the code yourself. Drop the ones you cannot confirm.
4. Report the rest in this form, most serious first:

   | Severity | Where | Problem | What can happen |
   |---|---|---|---|

   - **high**: wrong result, lost data, a security hole, a broken rule from "Not allowed"
   - **medium**: a missing test for changed behaviour, a missing error case, docs that no longer match
   - **low**: naming, duplication

5. Do not fix anything unless asked. "No problems found" is a good answer; say what you checked.
