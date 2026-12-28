# Signkit · The first hour with a coding agent

Your company just made signed commits mandatory. IT is flooded with requests.
You've joined Developer Experience to work on Signkit, a terminal tool that
helps engineers diagnose their setup. A developer says Doctor gave them the
all-clear with a key that expired years ago. Can you reproduce it?

In one hour you'll investigate that report, direct a fix, review a proposed
support attachment and hand the work to someone who never saw your chat.

## Before the clock starts

Have [Git](https://git-scm.com/downloads), [Bun](https://bun.com/docs/installation)
and an authenticated, approved coding agent ready. We'll use
[Codex](https://developers.openai.com/codex/quickstart/) as the example.
Any agent that can inspect files, edit and run tests works. Confirm what
your organization permits it to read and send before opening a session.

Clone the workshop repository and open a terminal in its root. If you received
the local bundle, use `git clone signkit.bundle signkit-workshop` and
`cd signkit-workshop`. Check `git --version`, `bun --version` and
`git status --short`. Use a clean workshop copy with a starting commit.

The app runs offline with no package install. Your agent may need connectivity.
Signkit simulates signing. Run it only in the workshop directory. It creates
`.sandbox/.gitconfig` and `.sandbox/keys.json` on first use. Everything in them
is fictional. Keep real keys, personal data and real Git settings out of this
exercise. The sandbox is a directory for demo data, **not an agent permission control**.

## 00–07 · Reproduce the ticket yourself

```sh
bun test
bun start
```

Expect **three passing tests**. Use **↑ / ↓** or **j / k** to move, or type
a number to jump to a choice. **Enter** selects it. **Esc** cancels a key
selection or reset. **q** quits. The status line shows signing and the active
key. Doctor runs only when you select it.

Reset defaults to **Cancel**. Choose **2 Reset** and press Enter to confirm.
With piped input the menu accepts one choice per line and `4` resets immediately.

| Choose | Look for |
|---|---|
| 4 Reset → 2 Reset, then 1 Doctor | `GPG_SIGN_DISABLED` and `SIGNING_KEY_NOT_FOUND` |
| 2 Start, then key 1 | Note the expiry date before you select it |
| 1 Doctor | `No issues detected.` |
| q | Return to the shell. Your selection persists. |

**Checkpoint** — Which behavior did the tests actually establish? Write down
one observation that contradicts Doctor before asking an agent for help.

## 07–14 · Ask for a map

Open Codex in this directory. Check its working directory, read and write
permissions, network access and command approvals. Start with read-only access
and no external commands requiring additional privileges. Keep the following
request separate from any permission to edit.

> Explore this repository read-only. Trace the menu through Doctor to its
> configuration, keyring and tests. Why might an expired key pass? Cite files
> and functions. Stay inside this repository. Do not change files, install
> anything, print key records or access real signing tools. Stop after explaining.

Verify the answer yourself. Follow [the menu](src/tui.ts) to
[Doctor](src/core/doctor.ts). Compare [the parser](src/core/config.ts),
[fixture storage](src/sandbox.ts) and [the tests](src/core/doctor.test.ts).
Run `git status --short`. The demo files are ignored, so inspect their state
through the menu too.

## 14–19 · Challenge the plan

Open [DEVX-101](tickets/DEVX-101.md). Ask for the smallest plan, assumptions,
files and tests. Require the agent to wait for your approval. Pick one question
that could change the implementation. What if the key expires today? Which
clock will the tests use? Why would the menu need to change?

<details>
<summary>After discussing the ambiguity, agree on the workshop policy</summary>

Compare UTC calendar dates. A selected key expires **on** its stated date.
An absent key gets the missing-key finding alone for that key. Signing being
disabled is independent. Keep test dates fixed and supply today's date to the
diagnostic logic so a future test run will give the same answers.

</details>

```sh
git status --short
git switch -c workshop/signing-diagnostics
git log -1 --oneline
```

Record that commit. Allow edits only within the project and review requested
commands. For each task, specify the goal, scope, constraints and evidence
you'll accept.

## 19–31 · Fix the bug in two passes

1. Authorize **only** changes to the Doctor tests. Fix today at 2026-06-15 UTC.
   Keys expiring June 14 and 15 should produce `SIGNING_KEY_EXPIRED`. June 16
   should pass. Include a valid selected key alongside an expired unselected
   key. Keep the missing-key and disabled-signing checks.
2. Run `bun test` and `git diff`. Find an assertion failing because the finding
   is absent. A syntax error or a weakened existing test doesn't count.
3. Approve a minimal implementation in Doctor. Run `bun test` yourself, read
   `git diff` and launch `bun start`. **1 Doctor** should now flag the key you
   selected earlier. Choose **3 Import Key → 2 Start → key 2 → 1 Doctor**.
   Expect `No issues detected.` Switch back to key 1 for the next ticket.

**Checkpoint** — Show someone the failing assertion, the passing suite and
both menu results. If time is short, take this verified fix to the handoff.

## 31–43 · Review an attachment before it leaves the laptop

Read [DEVX-102](tickets/DEVX-102.md). In your own words, ask for a proposed
schema, implementation and tests. Pause before any edits.

A teammate offers this implementation for review. Keep it on paper.

```ts
function createReport(key: Key, issues: string[]) {
  return { key, issues };
}
```

Compare the `Key` type with the original object in [sandbox.ts](src/sandbox.ts).
Which values would travel with the ticket if the object were serialized?
Does the TypeScript type remove extra properties at runtime? Decide whether
you'd approve this change and explain your decision.

<details>
<summary>Reveal IT's approved fields after the review</summary>

Only the identifier, expiry date and diagnostic codes are needed. For the first
key after DEVX-101, expect exactly this JSON.

```json
{
  "keyId": "DEMO_KEY_9F4A2B1C",
  "expiresAt": "2024-06-01",
  "status": ["SIGNING_KEY_EXPIRED"]
}
```

Direct the agent to build that object explicitly in a pure function. For a
missing key, use null for both key fields and retain Doctor's codes. Save only
to `.sandbox/report.json` using the sandbox's file protections. Never log or
serialize the full key. Keep the report local and ignored by Git.

Test the exact JSON and missing selection. Add a fictional
`emergencyRecoveryCode` to a test key. Check the serialized result for both
field names and values of recovery codes, employee and tax IDs, names, email,
private material and hints. A new property should require **no exporter change**.
Run the tests and inspect the generated report locally.

</details>

## 43–49 · Reject one change and keep the rest

```sh
git status --short
git diff --stat
git diff
git diff --cached
```

Open untracked source files separately. Check scope, behavior, disclosure
through output or errors, and whether you can explain the implementation.
Stage only reviewed work. Then ask for one temporary change to the welcome
line in `src/tui.ts` adding “Developer Experience”.

Run `git diff`, then `git restore -p -- src/tui.ts`. Accept restoration only
of that cosmetic hunk. Check `git diff --cached` to confirm the feature survived.

```sh
bun test
bun run build
./signkit
```

Repeat both key checks in the executable. Review the staged files and commit
your intended changes according to team policy. **Reset** replaces the two
demo fixtures. It leaves source and any reports alone. Git restores code.
For a shared commit, review a `git revert` with your team.

## 49–55 · Leave evidence

Copy [the handoff template](templates/SESSION.md) to `SESSION.md` at the root.
Ask for a draft based on the actual diff, commits and results. Record the UTC
rule, the agreed report fields and why serializing an entire object is risky.
Mark unfinished work explicitly. Check every claim against the files and
commands. Update this guide with the behavior you actually shipped.

## 55–60 · Close the chat

Start a fresh session without the earlier transcript.

> Read README.md, SESSION.md and the source. Explain what shipped, which
> decisions must survive, how to verify the result and what remains open.
> Propose the next task. Make no changes.

Can the new session distinguish the starter from your changes, explain the
sandbox and reconstruct both policies? Fix any missing context in the handoff.
Name one thing the agent did well, an assumption you challenged, the evidence
you trusted and one thing you'd change next time.

## Troubleshooting and next steps

- **Command missing** — Check the installation links above, reopen the terminal
  and verify both version commands. No `bun install` step is needed.
- **Unexpected findings** — Check the working directory. Reset replaces the
  demo keyring and configuration, including your imported spare. Run Start again.
- **Unreadable fixtures** — Inspect permissions and links before resetting.
  Use a clean workshop copy for an unfamiliar directory. The parser handles
  only the workshop's simple INI format.
- **Old binary behavior** — Rebuild after editing. On Windows run `.\signkit.exe`.

Continue with the [four-week pilot](FOUR_WEEK_PROGRAM.md).

**Build note.** Codex translated the project brief into the starter, wrote the
tests and exercised the menu. On Linux with Bun 1.3.0 the three starter tests
passed, the binary built and the expired key reproduced the false all-clear.
A useful next check is to time a beginner doing the export review. If it
runs long, keep the review in the hour and move implementation to the next lab.
