# Four weeks to ship Signkit

**Each developer owns one copy from the [first hour](README.md) to a release
candidate.** Each Friday, show a reviewer a working build, an agent suggestion
you challenged and the evidence behind your decision. Build on that release
the following week.

## Week 1 · Verify a fix · v0.2.0

Follow guided prompts to fix expiry detection. Implement [DEVX-102](tickets/DEVX-102.md)
with exactly `keyId`, `expiresAt` and diagnostic `status` in `.sandbox/report.json`.
Use null key fields for a missing key. Add email mismatch detection, a 30-day
expiry warning and actionable messages.

**Demo** — Show the failing test and fix. Add a fictional recovery field to a
test key and prove the report stays unchanged. Resume from a fresh agent session.

## Week 2 · Recover safely · v0.5.0

Write your own prompts from tickets. Split sandbox snapshots, preview and undo
into reviewable changes. Detect revoked keys, simulate SSH signing alongside
GPG and support multiple profiles. Practise rejecting unrelated edits with Git.

**Demo** — Switch profiles and undo. Repeat with an intervening edit and show
that rollback preserves it. Run Week 1's regression tests.

## Week 3 · Inspect a real repository · v0.8.0

Write acceptance criteria and repository instructions. Keep simulation as the
default. Add opt-in, read-only inspection of an approved repository's signing
settings, policy checks, `signkit doctor --json` and metadata-only history.
Automate builds, regression tests and privacy checks in CI.

**Demo** — Prove inspection leaves settings untouched. Compare menu and JSON
findings. Inject an employee field into a report on a test branch and watch CI fail.

## Week 4 · Own the release · v1.0.0-rc.1

Plan independently. Preview repository-local signing changes, require confirmation,
back up settings and support conflict-aware rollback. Never modify global settings
or read private keys. Fix the disclosure regression and document the incident.
Ship a versioned binary with installation, recovery and release notes.

**Demo** — A reviewer follows your instructions in a disposable repository to
install, diagnose, decline a change, apply it and restore the original settings.

## How we'll judge the pilot

- **Learning.** Target 80% completing the first fix within an hour. Each developer
  then tackles an unfamiliar approved work ticket without supplied prompts.
- **Delivery.** Compare team cycle time, review delay, rework and defects with
  similar tickets from the prior four weeks. Extend observation for small samples.
- **Readiness.** Require human review, green CI, proven recovery and no unresolved
  disclosures before a controlled pilot. Defer extra profiles, history or platforms
  first. Broader rollout needs independent review.
