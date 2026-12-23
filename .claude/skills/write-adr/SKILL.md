---
name: write-adr
description: Record an architecture decision in docs/adr and update the index. Use after choosing a library, a storage, a protocol or a rule that others will ask about, or when asked for an ADR.
argument-hint: "[the decision]"
---

Record this decision: $ARGUMENTS

1. Read `docs/adr/README.md`. If an accepted record already covers the topic, the new one supersedes or amends it.
2. Copy `docs/adr/template.md` to `docs/adr/NNNN-short-title.md` with the next number and today's date.
3. Fill it in, at most one page:
   - **Context**: the problem and the limits, without the solution.
   - **Decision**: what we do, in the present tense. Name the alternatives and why they lost.
   - **Consequences**: what gets easier, what gets harder. A record without a downside is not finished.
4. Add a row to the index. Never rewrite an accepted record: change only its status line (`Superseded by NNNN`).
5. If the decision changes how people work here, update `AGENTS.md`.

Write only reasons that were really given. If you do not know why something was chosen, ask.
