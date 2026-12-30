# Four weeks from first prompt to independent contribution

Give each developer a Signkit checkout and an approved coding agent. Begin
with the [guided hour](TUTORIAL.md), then schedule short practice sessions
and a Friday peer review. Use disposable Git homes and fictional identities.

## Week 1 · Verify a first change

Use the supplied prompts to investigate [a missing email diagnostic](tickets/DEVX-101.md).
Ask for tests first. Challenge the agent’s assumptions about inherited Git
settings. Leave a [handoff](templates/SESSION.md).

**Friday check** — A peer starts a fresh session, runs `bun test` and
`bun run demo`, and explains why only the missing-email row changed.
Record time to first run, time to verified fix and any help required.

## Week 2 · Make a change reversible

Write your own prompts to improve `setup --dry-run`. Show the target scope,
redacted before and after values, and blockers. Compare the preview with
Configuration and History. Challenge one suggestion with a test.

**Friday check** — Show that preview and cancellation leave the file unchanged.
Apply and undo in a clean fixture. Prove a restore protects an outside edit.

## Week 3 · Protect a support report

Decide what support needs from [DEVX-102](tickets/DEVX-102.md). Trace data
from Git to the local screen, recovery file and JSON report. Document
permitted fields in [AGENTS.md](AGENTS.md) and enforce them in CI.

**Friday check** — Introduce a fictional employee field on a test branch.
A peer sees the check fail, reviews the fix and reruns it successfully.

## Week 4 · Own a release decision

Take an unfamiliar ticket without supplied prompts. Define acceptance
criteria, investigate a regression introduced by the facilitator and prepare
a release candidate with verification evidence and recovery instructions.

**Friday check** — A reviewer builds, verifies and rolls back using only the
handoff. Explain one remaining risk and justify releasing or holding.

## How we’ll judge the pilot

Target 80% of starters verifying the fix within an hour, 80% of sampled
handoffs reproducible without the chat and 80% of Week 4 participants
delivering an independently scoped, reviewed change. Include setup failures.
Require human review and rollback evidence for every candidate, with zero
real disclosures. Compare team review time, rework and escaped defects with
similar tickets from the prior four weeks. Report counts alongside rates.
