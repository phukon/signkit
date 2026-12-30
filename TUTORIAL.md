# Your first hour with a coding agent

A developer has enabled commit signing on a new laptop. Support wants to
know whether Git has an email configured. Can you answer without revealing
the address?

In one hour you'll ask Codex to trace a real CLI, write a failing test and
make a small change. You'll decide what it may edit and verify the result
yourself. The [ticket](tickets/DEVX-101.md) defines when you're done.

**Before the hour** have [Git](https://git-scm.com/downloads), [Bun](https://bun.com/docs/installation)
and an approved, signed-in [Codex](https://developers.openai.com/codex/quickstart/)
session ready. You need no packages, GPG keys or SSH agent.

[Four-week program](FOUR_WEEK_PROGRAM.md) · [Handoff template](templates/SESSION.md)

## 00–05 · Reproduce the request

Open a terminal and run

```sh
git clone https://github.com/phukon/signkit.git
cd signkit
bun run demo
bun test
```

Expect passing tests and two identical diagnoses.

```text
Email missing      IMPLICIT_KEY
Email inherited    IMPLICIT_KEY
```

`IMPLICIT_KEY` means Git has no explicitly selected signing key. Can you
tell which machine has an email from that finding alone?

[The demo](tests/demo.ts) calls the real Doctor command twice. The only
change between calls is a fictional address in the [fixture's](tests/fixture.ts)
temporary global config. It cleans up on exit. Keep using `bun run demo`
and `bun test` for this hour. The normal menu reads your own settings.

If Bun cannot find the demo, check that you're in the cloned directory and
that `package.json` lists `demo`. If you already see `EMAIL_UNSET`, check
`git status --short` and use a fresh copy for the exercise.

## 05–12 · Give Codex its first task

Keep the terminal open for your own checks. In a second terminal in
`signkit`, run `codex`, or open the same folder in your Codex app.
A coding agent can read files, run commands and edit code. Start with
read-only access. Paste each quoted prompt separately and wait for its
answer before continuing.

> Trace Doctor from the CLI to its findings and tests. How does it read
> user.email? Cite the files and functions. Stay in this checkout, inspect
> source only and stop before editing. Never read personal configuration
> or key records.

Compare its answer with [the Git adapter](src/tools.ts), [Doctor](src/doctor.ts)
and [the tests](tests/cli.test.ts). Find where Doctor returns early if it
cannot find a signing key. What would happen to a new check below that return?

## 12–20 · Challenge the plan

> Propose the smallest change for DEVX-101. Read tickets/DEVX-101.md. What should happen when Git
> inherits an email? How will you test this without using my settings?
> Wait for approval before editing.

Ask whether a missing setting proves that Git cannot commit. Explain why
the ticket requests an informational finding. Record your starting state.

```sh
git status --short
git switch -c workshop/email-diagnostic
git log -1 --oneline
```

## 20–35 · See a test fail, then implement the change

Allow edits in this checkout. Review command requests and ask for tests first.

> Edit only tests/cli.test.ts. Use fixture() and its isolated Git environment
> to test all cases in tickets/DEVX-101.md. Check the finding's severity, exit
> codes and privacy. Preserve existing assertions. Stop before implementation.

Run `bun test` and `git diff` yourself. Find the assertion that fails because
the finding is absent. Resolve any setup errors before continuing.

> Edit only src/doctor.ts to implement DEVX-101. Preserve the existing
> signing rules, exit codes and IMPLICIT_KEY. Add no dependencies. Run bun
> test and explain your diff. What remains unverified?

## 35–43 · Prove it works

Before running the demo, predict which line should change. Then check.

```sh
bun test
git status --short
git diff -- src/doctor.ts tests/cli.test.ts
bun run demo
```

| Scenario | Expected finding codes, in either order |
|---|---|
| Email missing | `IMPLICIT_KEY` and `EMAIL_UNSET` |
| Email inherited | `IMPLICIT_KEY` only |

The demo checks the raw response for the fictional address before printing
codes. If both rows change, ask Codex to explain where Git resolves inherited
settings. If neither changes, return to the early exit. Reject edits that
weaken the tests, change the demo or write to your personal configuration.

## 43–50 · Would you approve this change?

Read [DEVX-102](tickets/DEVX-102.md). Review this suggested change to the
report in [the CLI](src/index.ts) without running it.

```ts
return { format, scope, findings, settings: c };
```

<details>
<summary>Compare your decision with the support policy</summary>

Reject the proposal. The settings include raw values and configuration
origins. A support ticket could reveal an email, signing identity or home
directory. Keep the existing report fields and review finding messages too.

</details>

## 50–55 · Leave a handoff

> Create SESSION.md from templates/SESSION.md. Use the actual diff and
> commands run. Separate the implemented diagnostic from the report review.
> Include one decision I challenged and one open question. Omit personal data.

Check the handoff yourself. Could someone repeat your verification without
reading this conversation?

## 55–60 · Close the conversation

Start a fresh session in the same directory with no chat history.

> Read SESSION.md and inspect the current diff. What changed, how can I
> verify it, and what is still open? Explain without editing.

Correct any gaps. Name one suggestion you challenged and the evidence behind
your decision. Continue in this checkout with the [four-week program](FOUR_WEEK_PROGRAM.md).

**Build notes.** Codex helped build the CLI, tests and menu. Linux checks
covered disposable SSH and OpenPGP signing, verification and rollback.
I’d next watch a first-time user run the demo and revise the first step
where they need help.
