# Your first hour with a coding agent

Add a diagnostic to Signkit, test it against Git and leave a handoff that
another developer can verify. You’ll use the real CLI with a temporary
repository. You need [Git](https://git-scm.com/downloads), [Bun](https://bun.com/docs/installation)
and an approved, signed-in [Codex](https://developers.openai.com/codex/quickstart/) session.

[Four-week program](FOUR_WEEK_PROGRAM.md) · [Ticket](tickets/DEVX-101.md) · [Handoff](templates/SESSION.md)

## 00–05 · Reproduce a support request

```sh
git clone https://github.com/phukon/signkit.git
cd signkit
bun start --help
bun test
```

Read [DEVX-101](tickets/DEVX-101.md). Run this probe from the checkout.
It uses a temporary home and Git repository and removes both afterward.
The CLI can change real settings. Keep all exercises inside the test fixture.
No personal keys, agent sockets or signing setup are needed.

```sh
bun -e '
import { fixture } from "./tests/fixture";
const f = fixture();
try {
  f.git("config", "commit.gpgSign", "true");
  console.log(f.cli("doctor", "--json").stdout.toString());
} finally { f.cleanup(); }
'
```

Doctor reports `IMPLICIT_KEY`. What does it tell you about the email setting?

## 05–12 · Give Codex its first task

Open Codex in this checkout. A coding agent can read files, run commands and
suggest edits. Start in read-only mode and paste this prompt.

> Trace Doctor from the CLI to its findings and tests. How does it read
> user.email? Cite the files and functions. Stay in this checkout, inspect
> source only and stop before editing. Never read personal configuration
> or key records.

Compare its answer with [the Git adapter](src/tools.ts), [Doctor](src/doctor.ts)
and [the tests](tests/cli.test.ts).

## 12–20 · Challenge the plan

> Propose the smallest change for DEVX-101. What should happen when Git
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
> to test DEVX-101. Include a blank email and an inherited fictional email.
> Preserve existing expectations. Stop before implementing the feature.

Run `bun test` and `git diff` yourself. Find the assertion that fails because
the finding is absent. Resolve any setup errors before continuing.

> Implement DEVX-101 in Doctor. Preserve all other findings, including
> IMPLICIT_KEY. Add no dependencies. Run the tests, explain the diff and
> identify what remains unverified.

## 35–43 · Prove it works

Run `bun test`, inspect `git status --short` and `git diff`, then repeat the
opening probe. Expect both `IMPLICIT_KEY` and `EMAIL_UNSET`. Repeat with
`f.git("config", "user.email", "dev@example.invalid");` before the print.
Only the email finding should disappear. Check that the address stays private.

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

Copy [the template](templates/SESSION.md) to SESSION.md. Ask Codex to draft
a handoff from the actual diff and test results. Check its claims and remove
any personal data. Distinguish the implemented diagnostic from the report review.

## 55–60 · Close the conversation

Start a fresh session in the same directory with no chat history.

> Read SESSION.md and inspect the current diff. What changed, how can I
> verify it, and what is still open? Explain without editing.

Correct any gaps. Name one suggestion you challenged and the evidence behind
your decision. Continue in this checkout with the [four-week program](FOUR_WEEK_PROGRAM.md).

**Build notes.** Codex helped build the CLI, tests and menu. Linux checks
covered disposable SSH and OpenPGP signing, verification and rollback.
I’d next watch a first-time user run the probe and revise the first step
where they need help.
