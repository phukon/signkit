# From a first hour to a four-week engineering pilot

**Decision at the end of week 4** — Can the team deliver comparable work
with less friction while preserving quality, privacy and human review?

**Before kickoff** — The engineering lead selects volunteers, reviewers,
approved repositories and low-risk tickets. Confirm tool access, data rules
and escalation contacts. Gather four prior weeks of team-level cycle time,
review delay, rework, reverts, escaped defects and reported friction.
Compare work of similar size and type in the same repository.

| Week | Signkit practice | Apply it at work | Friday evidence |
|---|---|---|---|
| **1 · Verify** | Run the [first hour](README.md). Finish the export tests. Independently add case-insensitive email mismatch detection without printing addresses. | Explore an approved service read-only. Verify a call path and submit one small test or documentation PR per pair. | Show a failing test, a fix, a rejected change and a handoff another person can follow. |
| **2 · Recover** | Use separate worktrees for configuration snapshots and revoked-key checks. Practise undo after a conflicting edit. | Pick a scoped sprint ticket. Challenge a plan, record a checkpoint and deliver a focused, reviewed PR with recovery steps. | Hold a 30-minute diff review. Each pair explains one decision and demonstrates recovery without losing other work. |
| **3 · Set team rules** | Add CI checks for the build and report schema. Discuss what a minimal activity log could retain, for how long and who could read it. | Run the same task in fresh sessions before and after adding repository instructions. Review permissions separately. | Show one measured difference, revise instructions and verify a test catches an extra report field. |
| **4 · Own delivery** | Choose simulated SSH support, a config migration or release packaging. Inject an employee field into a test report. Trace the regression, fix or revert, test and hand off the incident. | Deliver an approved feature slice with a human reviewer, release notes and a rollback plan. Keep normal release controls. | Demo the feature and recovery. Review pilot evidence and decide whether to expand, adjust or pause. |

## Decision criteria

- **Participation** — Aim for 80% workshop completion and 70% reporting use
  at least three times weekly. Sample handoffs for 80% successful continuation.
  Test repository instructions in every pilot repository.
- **Delivery** — Compare median cycle time and time to first human review
  with baseline. Look for faster routine work without more rework, slower
  review or higher revert and escaped-defect rates per deployment.
- **Guardrails** — Require human review of every production PR. Pause affected
  work and follow incident procedures for any confirmed sensitive-data exposure.
  Retain aggregate outcomes only. Avoid individual rankings and raw prompts.
- **Decision** — Expand only with credible improvement and intact safeguards.
  Extend observation for small samples or rare defects. Ask the team what
  created friction before revising the next pilot.
