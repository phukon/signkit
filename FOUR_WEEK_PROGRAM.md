# Four weeks from first prompt to production contribution

Start in the [one-hour workshop](TUTORIAL.md). Then join the Signkit CLI team.
Your facilitator supplies a pinned copy of the real code. Use disposable Git
repositories, temporary home directories and synthetic identities throughout.
Keep personal keys and work settings out of the exercises.

## Week 1 · Investigate a disagreement

Follow guided prompts to fix the workshop’s expired-key bug. Review the
[proposed support report](tickets/DEVX-102.md) and leave a handoff. Then
switch to the CLI. Git treats `commit.gpgSign=-0` as disabled. Why does
Doctor miss it? Ask the agent to trace the setting, then write a failing
test and correct the discrepancy.

**Friday demo** — A teammate starts a fresh session, reproduces the original
failure and verifies your fix against Git.

## Week 2 · Make a change reversible

Write your own prompts. Improve the CLI’s setup preview so a developer can
see which settings will change, where they apply and what could block the
operation. Split the work into small diffs. Challenge one agent suggestion
and explain the evidence behind your decision.

**Friday demo** — Preview and cancel without writing. Apply a change, then
show that undo protects an intervening edit. Demonstrate successful recovery
in a clean fixture.

## Week 3 · Protect the support report

Return to the first hour’s privacy question. Trace what the CLI shares with
support and what it stores locally for recovery. Agree on permitted report
fields, document the rule for agents and enforce it in CI.

**Friday demo** — Add a fictional employee field to the output on a test
branch. Show the check failing, repair the disclosure and have a peer repeat it.

## Week 4 · Own a release candidate

Take an unfamiliar CLI ticket without supplied prompts. Define acceptance
criteria, review the agent’s changes and investigate a regression introduced
by the facilitator. Prepare a build, release notes and recovery instructions.

**Friday demo** — A reviewer builds, verifies and rolls back the candidate
using only your handoff. Explain one remaining risk and your release decision.

## How we’ll judge the pilot

Target 80% each for first fixes within an hour, successful fresh-session handoffs
and independent Week 4 contributions. Require human review and demonstrated
recovery for every candidate, with zero confirmed disclosures. Compare team
cycle time, review delays, rework and escaped defects with similar tickets from
the previous four weeks. Extend observation if the sample is small.
