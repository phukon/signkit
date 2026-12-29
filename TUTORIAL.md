# Signkit · Your first hour with a coding agent

**Three tests pass. A key expired in 2024. Signkit says everything is fine.**

You're on the Developer Experience team. A developer just reported that
Signkit's diagnostic tool, Doctor, gave their signing setup the all-clear.
In this hour you'll reproduce the bug, direct Codex to fix it and prove
the fix works. You'll leave a handoff another developer can use.

[Four-week program](FOUR_WEEK_PROGRAM.md) · [Bug ticket](tickets/DEVX-101.md) · [Handoff template](templates/SESSION.md)

## Before you start

Have [Git](https://git-scm.com/downloads), [Bun](https://bun.com/docs/installation)
and an approved, signed-in [Codex](https://developers.openai.com/codex/quickstart/)
session ready. You can use another coding agent with the same prompts.
Signkit needs no package installation or network access.

```sh
git clone https://github.com/phukon/signkit.git
cd signkit
bun start
```

Run the app from the project root. It simulates Git signing using fictional
records in `.sandbox/`. It never signs commits or uses your real keys. Your
coding agent has its own permissions. Keep it in this checkout and keep
credentials out of the conversation.

## 00–05 · Catch Doctor in a mistake

A signing key lets Git attach a verifiable signature to a commit. Doctor
checks whether signing is enabled and whether the configured key exists.

Use **↑ / ↓** or a number to highlight a choice, then **Enter** to select.
**Esc** cancels a selection. **q** quits.

| Choose | What you should see |
|---|---|
| **1 Doctor** | `GPG_SIGN_DISABLED` and `SIGNING_KEY_NOT_FOUND` |
| **2 Start → 1** | The key expires on `2024-06-01`. Select it anyway. |
| **1 Doctor** | `No issues detected.` |
| **q** | Your selection persists after you quit. |

Run `bun test`. Expect **three passing tests**. What did they miss?

If you're repeating the exercise, choose **4 Reset → 2 Reset** first. This
replaces the demo settings and keyring. Your source edits stay intact.

## 05–12 · Give Codex its first task

A coding agent can read files, suggest changes, edit code and run commands.
Start by asking it to explain. Open Codex in the project directory in a
second terminal or editor. Choose read-only access and paste this prompt.

> Trace the Doctor menu option from the terminal to the diagnostic checks
> and tests. Why might a key that expired in 2024 pass? Cite the files and
> functions I should inspect. Stay inside this repository. Don't edit files,
> install packages, run signing tools or print key records. Stop after explaining.

Check its answer against [Doctor](src/core/doctor.ts) and
[the tests](src/core/doctor.test.ts). Can you point to the line that selects
the key? Run `git status --short`. A clean checkout should print nothing.

## 12–20 · Challenge the plan

Read [DEVX-101](tickets/DEVX-101.md). Ask Codex for a plan.

> Propose the smallest fix for DEVX-101. Which files would you change?
> Which assumptions affect the result? List the tests you would add.
> Wait for my approval before editing.

Challenge one assumption. If the key expires **today**, should it pass?
Whose clock determines today? Would the same tests pass five years from now?

<details>
<summary>Open after asking the agent for its recommendation</summary>

Use UTC calendar dates. A key expires **on** its expiry date. Only the
selected key matters. Preserve the missing-key and disabled-signing checks.
Use a fixed date in tests so the answers never depend on when you run them.

</details>

Create a branch in your fresh workshop clone and record the starting commit.

```sh
git switch -c workshop/signing-diagnostics
git log -1 --oneline
```

## 20–35 · See a test fail, then fix the bug

Allow edits in this project. Keep reviewing command requests.

**First, ask for tests only.**

> Edit only src/core/doctor.test.ts. Use 2026-06-15 as today in UTC.
> A selected key expiring June 14 or 15 should produce SIGNING_KEY_EXPIRED.
> June 16 should pass, even with an expired unselected key present.
> Preserve existing assertions. Stop before implementing the fix.

Run `bun test` and `git diff` yourself. Find a failure where the expected
diagnostic is missing. If the tests fail to load, resolve that first.
If everything passes, check whether the agent already changed Doctor.

**Then authorize the fix.**

> Implement the agreed UTC rule in Doctor. Preserve the existing checks
> and menu behavior. Add no dependencies. Run the tests, explain the diff
> and tell me what you haven't verified.

## 35–43 · Prove it works

```sh
bun test
git status --short
git diff
bun start
```

Check the diff for unrelated changes and weakened tests. Inspect any new
files listed by Git separately. Try both paths through the menu.

| Action | Expected result |
|---|---|
| **1 Doctor** with the original key | `SIGNING_KEY_EXPIRED` |
| **3 Import Key → 2 Start → 2 → 1 Doctor** | `No issues detected.` |

**Your first change is complete** when the suite passes, both menu results
match and you can explain why today's expiry fails. Press **q**.

## 43–50 · Would you approve this change?

Read [DEVX-102](tickets/DEVX-102.md). A teammate proposes this support report.
Review the snippet without running it.

```ts
function createReport(key: Key, issues: string[]) {
  return { key, issues };
}
```

Compare the `Key` type in [Doctor](src/core/doctor.ts) with the original
record in [sandbox.ts](src/sandbox.ts). What could someone with access to
the support ticket learn? Make your decision before opening the review.

<details>
<summary>Compare your decision with IT's data policy</summary>

Reject the proposal. TypeScript's type annotation leaves extra properties
on the runtime object. Serializing the entire key would include employee
identifiers and private material. IT only needs `keyId`, `expiresAt` and
`status`. Build a new object containing exactly those fields. In Week 3, compare this proposal
with what the real CLI actually sends to support.

</details>

## 50–55 · Leave a handoff

Copy [the template](templates/SESSION.md) to `SESSION.md` at the project root.
Ask Codex to draft a short handoff using the actual diff and test results.
Check the date rule, both menu results and the starting commit. Mark the
exporter as pending. Leave out key records and chat transcripts.

## 55–60 · Close the conversation

Start a fresh agent session in the same directory. Give it no chat history.

> Read SESSION.md and inspect the code and current changes. What did the
> previous developer finish? How can I verify it? What's still open?
> Explain without editing anything.

Can it tell the difference between the fix you made and the exporter you
only reviewed? Correct any gaps in the handoff. Name one agent suggestion
you challenged and the evidence that convinced you the fix worked.

## After the hour

Continue with the [four-week program](FOUR_WEEK_PROGRAM.md). You'll take
the investigation skills you practised here into the real Signkit CLI.
Your facilitator supplies a pinned training copy after the hour. Start a
fresh session there and run `bun test`. The CLI can change real Git settings,
so keep every exercise inside the supplied test fixtures.

For extra practice in this workshop checkout, try either exercise below.

- **Package it.** Run `bun run build`, then `./signkit` on Linux or macOS,
  or `.\\signkit.exe` on Windows. Rebuild after changing the source.
- **Practise selective undo.** With a clean, committed checkpoint, ask for
  one temporary title change in `src/tui.ts`. Inspect `git diff`, then use
  `git restore -p -- src/tui.ts` to discard only that change.

**How this was built.** Codex built the starter, tests and keyboard menu.
On Linux with Bun 1.3.0, all three starter tests passed. The source and
compiled app both reproduced the false all-clear. The next improvement
I'd make is to watch a first-time user run the tutorial and revise the
first step where they need help.
