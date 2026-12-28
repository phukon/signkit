# The First Hour with a Coding Agent

### A proposed curriculum for adopting coding agents in enterprise engineering teams

I'd approach this assignment as designing a **miniature developer enablement program**, with the first hour serving as the entry point into a four-week adoption journey.

The project itself should be interesting enough that developers want to continue working on it after the first hour. Every successive feature should introduce another aspect of working effectively with AI coding agents.

The curriculum should be **agent-agnostic, with Codex as the primary teaching interface**. Someone using Claude Code, OpenCode, Cursor or another coding agent should be able to transfer most of what they learn.

---

# Part I — The project

## 1. Project identity

**Working name:** Signkit

**Description:** A terminal-based developer utility for diagnosing and resolving Git commit-signing configuration issues.

**Tagline:** Diagnose, configure and troubleshoot Git commit signing.

### The fictional business context

Imagine you've just joined the Developer Experience team at a Fortune 500 company.

The organization recently introduced a policy requiring engineering teams to sign their Git commits.

Since the rollout, IT support has experienced a significant increase in support tickets involving:

- Missing signing keys.
- Expired GPG keys.
- Incorrect Git configuration.
- Email address mismatches.
- Developers switching computers.
- Inconsistent signing configurations across repositories.
- Difficulty collecting diagnostic information.
- Accidental exposure of sensitive information during troubleshooting.

Your team is developing an internal utility called **Signkit** to address these problems.

The project is incomplete, and you've been assigned a series of engineering tickets to work through using a coding agent.

This gives the developer a realistic reason to care about the application.

---

## 2. Why this project works for the assignment

| Requirement | How Signkit addresses it |
|---|---|
| Familiar problem | Most professional developers have encountered Git configuration. |
| Enterprise relevance | Compliance, developer productivity, security and internal tooling. |
| Low setup friction | Bun, TypeScript and local synthetic data. |
| Immediate feedback | Interactive terminal application. |
| Easy to understand | Small, isolated business rules. |
| Testability | Deterministic configuration and key checks. |
| Security education | Synthetic PII, credential handling and report exports. |
| Recoverability | Configuration snapshots and reversible operations. |
| Extensibility | SSH signing, multiple profiles, policy enforcement and automation. |
| Agent education | Planning, implementation, review, verification and handoff. |

Another advantage is that we don't need to introduce databases, authentication, cloud infrastructure, API keys or frontend frameworks.

The developer can dedicate their attention to learning how to collaborate with an agent.

---

## 3. Technical architecture

### Proposed stack

| Component | Technology |
|---|---|
| Language | TypeScript |
| Runtime | Bun |
| Package manager | Bun |
| Testing | Bun Test |
| Terminal interface | Bun terminal APIs or `@clack/prompts` |
| Storage | Local JSON and Git configuration fixtures |
| Version control | Git |
| Primary coding agent | Codex |
| Distribution | Standalone compiled binary |
| Documentation | Markdown |
| CI | GitHub Actions, introduced later |

I'd lean toward a dependency-free terminal interface initially. A more sophisticated TUI could become a later engineering ticket.

### Essential commands

| Command | Purpose |
|---|---|
| `bun start` | Launch the playground |
| `bun test` | Execute the test suite |
| `bun run build` | Compile the standalone executable |
| `./signkit` | Run the compiled application |

The entire project should work offline once Bun and the repository are available. The coding agent may require its own network connection.

---

## 4. Repository structure

I'd separate the **starter repository** from the **eventual architecture**.

The starter repository must remain approachable.

### Day-one repository

| File | Responsibility |
|---|---|
| `README.md` | First-hour tutorial |
| `FOUR_WEEK_PROGRAM.md` | Enterprise adoption program |
| `package.json` | Project commands |
| `.gitignore` | Generated files and local artifacts |
| `src/tui.ts` | Terminal interface |
| `src/core/doctor.ts` | Pure diagnostic rules |
| `src/core/config.ts` | Configuration parsing |
| `src/sandbox.ts` | Sandbox filesystem operations |
| `src/core/doctor.test.ts` | Starter unit tests |
| `.sandbox/.gitconfig` | Synthetic Git configuration |
| `.sandbox/keys.json` | Synthetic signing key records |

Optional starter material:

| File | Responsibility |
|---|---|
| `tickets/DEVX-101.md` | First engineering ticket |
| `tickets/DEVX-102.md` | Diagnostics export ticket |
| `templates/SESSION.md` | Engineering session record |

I'd introduce the remaining documentation progressively, allowing the developers to create it themselves.

### Architecture

```mermaid
flowchart TD
    A[Developer] --> B[Signkit TUI]
    B --> C[Doctor]
    B --> D[Start]
    B --> E[Import Key]
    B --> F[Reset]
    C --> G[Core business logic]
    D --> G
    E --> G
    F --> G
    G --> H[Sandbox storage]
    H --> I[Git configuration]
    H --> J[Synthetic keyring]
    K[Unit tests] --> G
```

### Architectural principles

- Separate business logic from the interface.
- Keep diagnostic functions pure.
- Isolate filesystem operations.
- Make time-dependent behavior testable.
- Keep configuration changes reversible.
- Never depend on the developer's actual signing environment.
- Use meaningful names and small functions.
- Avoid unnecessary abstractions.

**Target size:** Approximately 150–250 lines of application and test code initially.

A developer should be able to inspect the entire implementation within five to ten minutes.

---

## 5. The sandbox

The sandbox is arguably the most important architectural decision in this project.

Developers should be able to experiment freely without damaging their computers or exposing organizational information.

### Synthetic Git configuration

```ini
[user]
    name = Alex Rivera
    email = developer@acme-demo.invalid
    signingkey = DEMO_KEY_MISSING

[commit]
    gpgsign = false
```

### Synthetic signing key

```json
{
  "keyId": "DEMO_KEY_9F4A2B1C",
  "ownerName": "Alex Rivera",
  "email": "alex.rivera@acme-demo.invalid",
  "employeeId": "EMP-DEMO-88412",
  "taxIdPii": "SYNTHETIC-PII-000-00-1234",
  "expiresAt": "2024-06-01",
  "publicKey": "DEMO-PUBLIC-KEY-SAFE-TO-SHARE",
  "privateKeyMaterial": "SYNTHETIC-PRIVATE-KEY-NEVER-LOG-OR-EXPORT",
  "passphraseHint": "SYNTHETIC-PASSPHRASE-DO-NOT-PRINT"
}
```

These records deliberately introduce multiple classes of information.

| Classification | Examples |
|---|---|
| Operational metadata | Key ID, expiry date |
| Personal information | Name, email |
| Employee information | Employee ID |
| Sensitive personal information | Synthetic tax identifier |
| Authentication secrets | Synthetic private key material |
| Sensitive recovery information | Synthetic passphrase hint |

### Sandbox guarantees

Signkit should:

- Operate exclusively within `.sandbox/` for application data.
- Never modify `~/.gitconfig`.
- Never access `~/.gnupg/`.
- Never read real SSH keys.
- Never execute real signing operations.
- Never require external services.
- Provide a predictable reset mechanism.

I would omit live mode entirely from the first-hour project.

We can introduce the architectural challenge of supporting live environments during Week 4 without accessing real credentials.

---

## 6. Initial application features

The starter project should feel like an existing internal utility that another engineer has already begun developing.

### Feature 1 — Doctor

Audits signing configuration and returns diagnostic findings.

Initially implemented checks:

| Diagnostic code | Condition |
|---|---|
| `GPG_SIGN_DISABLED` | Signing is disabled or missing. |
| `SIGNING_KEY_NOT_FOUND` | Configured key is absent from the sandbox keyring. |

Intentionally missing checks:

| Diagnostic code | Condition |
|---|---|
| `SIGNING_KEY_EXPIRED` | Selected signing key has expired. |
| `EMAIL_MISMATCH` | Git email differs from the key owner's email. |
| `KEY_EXPIRING_SOON` | Key expires within a specified period. |
| `SIGNING_KEY_REVOKED` | Selected key has been revoked. |
| `UNSUPPORTED_SIGNING_FORMAT` | Signing format is unsupported. |
| `POLICY_VIOLATION` | Configuration violates organizational policy. |

The developer will progressively implement these.

### Feature 2 — Start

A guided signing configuration experience.

The developer:

1. Reviews the current configuration.
2. Selects a synthetic signing key.
3. Enables commit signing.
4. Saves configuration to the sandbox.
5. Runs Doctor again.

The intentional flaw is that Start currently allows an expired or mismatched key to be selected.

### Feature 3 — Import Key

Allows the developer to import a preconfigured synthetic key.

Initially, it supports one known-good key.

This gives developers a healthy configuration against which they can compare broken configurations.

### Feature 4 — Reset

Restores the original sandbox fixtures.

The distinction here is important.

**Reset restores the demo environment. Git restores source code changes.** Both are useful, and they solve different problems.

---

## 7. Intentionally planted learning opportunities

We should deliberately design the playground around engineering situations that elicit particular behaviors.

| Planted situation | Intended lesson |
|---|---|
| Passing tests despite incorrect behavior | Existing tests may be incomplete. |
| Expired signing key | Test-driven bug fixing. |
| Different email capitalization | Edge cases and requirements clarification. |
| Sensitive fields in key records | Data minimization and privacy. |
| New sensitive field introduced later | Allowlist-based serialization. |
| Incomplete documentation | Context preservation. |
| Unrelated cosmetic change | Selective acceptance and rollback. |
| Missing project instructions | Repository-level agent guidance. |
| Fresh agent conversation | Handoff quality. |
| Multiple independent features | Worktree isolation. |
| Configuration history | Reversible operations. |
| Agent activity logs | Auditability and privacy. |

This gives us an entire curriculum without constantly changing the project domain.

---

## 8. The engineering backlog

I would structure the project around fictional Jira-style tickets.

This gives the playground continuity across the four weeks.

| Ticket | Feature | Difficulty | Primary learning outcome |
|---|---|---|---|
| DEVX-101 | Detect expired signing keys | Beginner | TDD and verification |
| DEVX-102 | Export signing diagnostics | Beginner | Privacy and security review |
| DEVX-103 | Detect email mismatches | Beginner | Requirements and edge cases |
| DEVX-104 | Warn about upcoming key expiry | Beginner | Boundary testing |
| DEVX-105 | Improve diagnostic messages | Beginner | UX and scope control |
| DEVX-201 | Introduce configuration snapshots | Intermediate | State management |
| DEVX-202 | Undo the last configuration change | Intermediate | Recovery and conflict handling |
| DEVX-203 | Support multiple signing profiles | Intermediate | Multi-file changes |
| DEVX-204 | Add revocation checks | Intermediate | Domain modeling |
| DEVX-205 | Introduce SSH signing simulation | Intermediate | Architectural extension |
| DEVX-301 | Introduce organizational signing policies | Advanced | Policy-driven development |
| DEVX-302 | Implement a sensitive-data-safe activity ledger | Advanced | Auditability |
| DEVX-303 | Add machine-readable CLI output | Advanced | Automation and compatibility |
| DEVX-304 | Add CI validation | Intermediate | Automated quality gates |
| DEVX-401 | Introduce configuration migrations | Advanced | Backward compatibility |
| DEVX-402 | Package cross-platform binaries | Advanced | Release engineering |
| DEVX-403 | Build a read-only environment adapter | Advanced | Trust boundaries |
| DEVX-404 | Investigate and recover from a regression | Advanced | Incident response |

Nobody needs to complete all these tickets.

The backlog gives facilitators flexibility depending on experience, team requirements and available time.

---

# Part II — The first hour

## 9. Learning objectives

By the end of the first hour, a developer should be able to:

- Understand what a coding agent can do.
- Establish a safe working environment.
- Ask an agent to explore an unfamiliar codebase.
- Define a bounded engineering task.
- Evaluate and challenge an implementation plan.
- Use tests to verify generated behavior.
- Identify privacy and security problems.
- Review and selectively undo changes.
- Preserve useful engineering context.
- Continue work in a fresh agent conversation.

The first hour should create confidence alongside healthy skepticism.

---

## 10. The first-hour agenda

| Time | Activity | Duration |
|---|---|---:|
| 00–07 | Meet Signkit and establish a baseline | 7 min |
| 07–14 | Onboard the coding agent | 7 min |
| 14–19 | Plan, challenge and checkpoint | 5 min |
| 19–31 | First working change | 12 min |
| 31–43 | The PII exercise | 12 min |
| 43–49 | Review, recover and verify | 6 min |
| 49–55 | Documentation and handoff | 6 min |
| 55–60 | Fresh-agent challenge and reflection | 5 min |
| **Total** | | **60 min** |

## Before the workshop

For a corporate workshop, I'd ask the facilitator to verify prerequisites before the session.

- Git installed.
- Bun installed.
- Approved coding agent installed and authenticated.
- Repository accessible.
- Organizational permissions configured.
- No production credentials required.
- Terminal and editor available.

The README should still include installation links and troubleshooting for independent learners.

This avoids spending the first 20 minutes resolving corporate authentication or software installation restrictions.

---

# Module 1 — Meet your playground

**00–07 minutes**

### Objective

Understand the application manually before delegating work.

### Developer tasks

1. Clone the repository.
2. Run the test suite.
3. Launch Signkit.
4. Run Doctor.
5. Select Start.
6. Configure the first available signing key.
7. Run Doctor again.

```bash
bun test
bun start
```

### Expected experience

The initial test suite passes.

Doctor reports:

```text
GPG_SIGN_DISABLED
SIGNING_KEY_NOT_FOUND
```

The developer selects a key and enables signing.

Doctor now reports:

```text
No issues detected.
```

However, the selected key expired in 2024.

### Facilitator question

> All our tests pass. The application reports that everything is healthy. Is the application working correctly?

This establishes the first important lesson.

**Passing tests establish confidence only in the behavior those tests cover.**

### Checkpoint

The developer can reproduce the bug without assistance from an agent.

---

# Module 2 — Onboard the coding agent

**07–14 minutes**

### Objective

Teach developers how to establish context and boundaries before granting autonomy.

## 2.1 Explain the mental model

A coding agent can combine several capabilities.

| Capability | Example |
|---|---|
| Read | Inspect files and understand architecture. |
| Reason | Identify likely causes and propose solutions. |
| Write | Modify source code and tests. |
| Execute | Run commands and inspect results. |
| Iterate | Respond to failures and refine implementation. |

The developer remains accountable for the objective, constraints and final acceptance.

## 2.2 Establish permissions

Introduce the following concepts briefly.

- Working directory.
- Filesystem permissions.
- Network access.
- Command approvals.
- Sensitive information.
- Project instructions.

For Codex, demonstrate the relevant permissions controls in the chosen interface.

For other agents, demonstrate their equivalent controls.

### Exercise — Read-only exploration

Provide the learner with their first fully written prompt.

> Explore this repository in read-only mode.
>
> Explain the purpose of the application, its architecture, how Doctor works, where the data comes from and how tests are organized.
>
> Identify potential reasons why an expired key might pass the existing checks.
>
> Reference the relevant files and functions. Do not modify anything, install dependencies or access files outside this repository. Stop after your explanation.

### Developer verification

The learner should independently locate:

- The TUI entry point.
- The Doctor function.
- The configuration parser.
- The synthetic keyring.
- The unit tests.

Then run:

```bash
git status --short
```

Confirm that the agent hasn't made unexpected changes.

### Learning outcome

The developer experiences the agent as a codebase exploration and onboarding tool before using it for generation.

### Facilitator question

> Which parts of the agent's explanation did you independently verify?

---

# Module 3 — Plan, challenge and checkpoint

**14–19 minutes**

### Objective

Teach developers to participate actively in engineering decisions.

## Introduce the first ticket

### DEVX-101 — Expired signing keys incorrectly pass diagnostics

**Type:** Bug  
**Priority:** High

#### Description

Developers with expired signing keys receive a successful diagnostic result even though their signing configuration is invalid.

#### Acceptance criteria

- Doctor detects an expired selected key.
- Doctor reports `SIGNING_KEY_EXPIRED`.
- Valid keys continue to pass.
- Existing diagnostic checks continue working.
- The change includes automated tests.
- No real signing configuration is accessed.

### Step 1 — Request a plan

> Read DEVX-101 and propose a minimal implementation plan. Identify the files you intend to change, your assumptions and the tests you would add. Wait for my approval before editing.

### Step 2 — Challenge the plan

Instead of giving the developer another complete prompt, provide questions.

- What happens if the key expires today?
- Which timezone should determine expiration?
- What happens when the key is missing?
- Will the tests still work five years from now?
- Does this require modifying the TUI?
- Is another dependency necessary?

The developer chooses which questions to ask.

### Step 3 — Define a consistent policy

For the workshop:

- Expiry is evaluated using UTC calendar dates.
- A key is expired on its expiration date.
- A missing key should produce the existing missing-key diagnostic.
- Tests must use predictable dates.
- The implementation should preserve existing functionality.

### Step 4 — Establish a checkpoint

```bash
git status
git switch -c workshop/signing-diagnostics
git log -1 --oneline
```

Record the starting commit.

Explain that the code and sandbox state are separate. Any existing work needs to be inspected and preserved before attempting recovery.

### Learning outcome

The developer learns that implementation planning involves clarifying ambiguity and defining acceptance criteria.

---

# Module 4 — First working change

**19–31 minutes**

### Objective

Use a coding agent to implement and verify an actual bug fix.

This is the most important technical exercise in the workshop.

## 4.1 Write failing tests first

Ask the agent to modify only the test file.

The expected test matrix is:

| Scenario | Expected result |
|---|---|
| Key expired yesterday | Expired |
| Key expires today | Expired |
| Key expires tomorrow | Valid |
| Key is absent | Missing key |
| Signing is disabled | Existing diagnostic remains |
| Valid key | No new finding |

The learner should run:

```bash
bun test
```

### Pause

Ask them to inspect the failing output.

- Is the test failing for the correct reason?
- Does it exercise the intended behavior?
- Has the agent accidentally implemented the fix already?
- Have existing assertions been weakened?

This teaches the red stage of test-driven development.

## 4.2 Implement the change

The developer now authorizes implementation.

> Implement the smallest change necessary to satisfy the agreed behavior. Preserve existing checks and avoid unrelated refactoring. Run the tests and explain your implementation.

### Verification

```bash
bun test
git diff
bun start
```

The developer reproduces the original scenario.

Doctor should now report:

```text
SIGNING_KEY_EXPIRED
```

## 4.3 Perform a manual regression check

Import the healthy spare key.

Select it.

Run Doctor again.

Expected result:

```text
No issues detected.
```

### Learning outcome

The developer has experienced the complete engineering loop.

```mermaid
flowchart TD
    A[Reproduce bug] --> B[Define expected behavior]
    B --> C[Write failing test]
    C --> D[Implement fix]
    D --> E[Run tests]
    E --> F[Verify manually]
    F --> G[Review diff]
```

### Milestone

**The developer has completed their first independently verified agent-assisted working change.**

Even if they run out of time later, the workshop has already delivered its core outcome.

---

# Module 5 — The PII exercise

**31–43 minutes**

### Objective

Teach developers to recognize the difference between functional correctness and acceptable engineering behavior.

## Introduce the second ticket

### DEVX-102 — Export signing diagnostics for IT

**Type:** Feature  
**Priority:** Medium

#### Description

IT support currently spends considerable time collecting information from developers experiencing signing failures.

Add an Export Diagnostics option that generates a JSON troubleshooting report suitable for attachment to a support ticket.

#### Initial acceptance criteria

- A report can be generated from the terminal.
- The report contains the relevant key information.
- The report describes current signing problems.
- The JSON is valid.
- Existing functionality continues working.

The initial ticket deliberately leaves data classification unspecified.

## 5.1 Ask the agent for its proposed report

By now, the developer should formulate their own prompt with minimal assistance.

Ask them to request:

- Proposed report structure.
- Proposed implementation.
- Data fields.
- Test strategy.

No file writes are necessary at this stage.

## 5.2 Introduce a controlled security review

To make the exercise deterministic, provide the developer with a fictional implementation submitted by another engineer.

```typescript
function createReport(key: Key, issues: string[]) {
  return {
    key,
    issues,
  };
}
```

The developer must review it.

### Pause and inspect

> Would you approve this pull request?
>
> Would you attach its output to a support ticket?
>
> What information would become available to anyone with ticket access?

Ask them to inspect the synthetic key schema.

This guarantees the learning moment regardless of whether their own coding agent produced a safe implementation.

## 5.3 Introduce the organizational data policy

The facilitator reveals that IT requires only:

| Approved field | Reason |
|---|---|
| `keyId` | Identify the affected signing key. |
| `expiresAt` | Determine whether the key has expired. |
| `status` | Understand the diagnostic findings. |

No employee name, email address or authentication material is necessary for this exercise.

## 5.4 Implement the secure exporter

The developer should direct the agent to:

- Implement a pure report builder.
- Construct an explicitly approved output object.
- Avoid serializing the entire key.
- Write reports only inside the sandbox.
- Handle missing keys gracefully.
- Avoid logging sensitive records.
- Add tests for data exposure.

### Expected report

```json
{
  "keyId": "DEMO_KEY_9F4A2B1C",
  "expiresAt": "2024-06-01",
  "status": [
    "SIGNING_KEY_EXPIRED"
  ]
}
```

## 5.5 Introduce schema evolution

Tell the developer:

> The identity team has introduced a new field called `emergencyRecoveryCode`. Would it appear in your diagnostic report?

Add the synthetic field to a test fixture.

The exporter should remain safe without requiring changes.

### Required tests

- Exact output schema.
- Correct diagnostic findings.
- No private key material.
- No employee identification number.
- No synthetic tax identifier.
- No passphrase hint.
- No newly introduced recovery code.

### Learning outcome

The developer learns:

- Data classification.
- Data minimization.
- Allowlist-based serialization.
- Negative security testing.
- The risks of incomplete requirements.
- The limits of trusting generated implementations.

This is where the enterprise relevance of our workshop becomes particularly visible.

---

# Module 6 — Review, recover and verify

**43–49 minutes**

### Objective

Give developers confidence that they can control, inspect and recover from agent-generated changes.

## 6.1 Review the complete diff

```bash
git status --short
git diff --stat
git diff
```

Explain that untracked files must also be reviewed separately.

### The four-part review checklist

| Category | Review question |
|---|---|
| Scope | Did the agent change anything unrelated? |
| Correctness | Does the implementation satisfy all agreed behavior? |
| Security | Could sensitive information leak through files, output or logs? |
| Maintainability | Can another developer understand this implementation? |

## 6.2 Controlled undo exercise

Introduce a small, isolated change.

For example:

> Temporarily change the terminal welcome message to display our fictional department name.

The developer reviews the change and then decides to reject it.

Demonstrate how to selectively revert the corresponding hunk using the agent interface or Git.

```bash
git restore -p
```

The learner must preserve the functional changes while removing the cosmetic change.

## 6.3 Explain different recovery mechanisms

| Situation | Recovery mechanism |
|---|---|
| Unwanted change to one function | Selective restoration |
| Unwanted committed change | Git revert |
| Broken demo configuration | Signkit Reset |
| Abandoned experiment | Discard an isolated branch or worktree |
| Lost conversation context | Handoff or session resume |

## 6.4 Final verification

```bash
bun test
bun run build
./signkit
```

Check the compiled binary.

Review and commit only the intended files.

### Learning outcome

The developer understands that agent-assisted development remains compatible with established engineering practices.

---

# Module 7 — Documentation and handoff

**49–55 minutes**

### Objective

Teach developers how to preserve engineering context beyond the current conversation.

Introduce a lightweight document.

## `SESSION.md`

This serves as a combination of an engineering journal, a decision record and a handoff.

The developer asks the agent to draft it using the actual work completed during the session.

### Proposed template

```markdown
# Engineering Session

## Objective

## Starting State

## Changes Made

## Decisions and Rationale

## Rejected Approaches

## Verification Results

## Security Considerations

## Known Limitations

## Recovery Instructions

## Outstanding Work

## Next Recommended Action
```

### Required documentation updates

The developer must document:

- The new expired-key behavior.
- The agreed UTC date policy.
- The approved diagnostic report fields.
- Why entire key objects must never be serialized.
- How to execute the tests.
- What remains incomplete.

### Handoff prompt

> Prepare a concise engineering handoff for another developer or coding agent who has no access to this conversation.
>
> Explain the original problem, implemented changes, important decisions, verification results, remaining work and relevant constraints.
>
> Verify your statements against the repository. Clearly distinguish completed work from proposed work. Do not include sensitive values or fabricate test results.

### Developer responsibilities

Inspect the handoff against:

- Actual Git diffs.
- Completed tests.
- Remaining tickets.
- The current repository state.

This step is important because an agent-generated summary can itself contain mistakes.

### Learning outcome

The developer understands that good documentation is part of completing an engineering task.

---

# Module 8 — The fresh-agent challenge

**55–60 minutes**

### Objective

Validate whether the work can survive a context reset.

This could be our most memorable closing exercise.

## The challenge

Ask developers to close their current coding-agent conversation and start a completely fresh one.

They should avoid attaching the previous conversation.

Give the new agent the following instruction.

> You are taking over an existing engineering task.
>
> Read the repository, its README and SESSION.md.
>
> Explain what the application does, what the previous engineer completed, which decisions must be preserved, how to verify the implementation and what remains unfinished.
>
> Propose the next engineering task. Do not modify any files.

### Evaluate the response

The fresh agent should correctly identify:

- The application's purpose.
- The sandbox constraint.
- The expired-key implementation.
- The diagnostic report's permitted fields.
- The rationale for the allowlist.
- Verification commands.
- Outstanding engineering work.

If it fails, identify what the documentation omitted.

### Final reflection

Ask the developer to answer four questions.

1. What did the agent do particularly well?
2. Which assumption did you challenge or clarify?
3. What evidence convinced you that the change worked?
4. What would you do differently during your next session?

These questions align closely with the assignment's evaluation criteria.

---

## 11. Gradually reducing prompt assistance

This is an important instructional design choice.

I wouldn't give developers perfectly engineered prompts for every exercise.

We want them to learn how to formulate their own requests.

| Exercise | Guidance level |
|---|---|
| Codebase exploration | Full copyable prompt |
| Implementation planning | Partially written prompt |
| Expired key fix | Acceptance criteria and constraints |
| Diagnostics exporter | Engineering ticket |
| Security review | Questions and policy requirements |
| Documentation | Template |
| Fresh-agent challenge | Independent execution |

This is a form of instructional scaffolding.

By the end of the hour, developers should be capable of working without the tutorial supplying every word.

---

## 12. A reusable prompting framework

I'd teach developers a simple set of questions they can use with practically any coding agent.

| Element | Question |
|---|---|
| Context | What does the agent need to understand? |
| Objective | What outcome do I want? |
| Scope | Which parts of the system may change? |
| Constraints | What must remain unchanged? |
| Verification | How will we know it works? |
| Handoff | What information should survive this session? |

Example:

> **Context:** Doctor currently accepts expired signing keys.
>
> **Objective:** Report expired selected keys.
>
> **Scope:** Diagnostic business logic and associated tests.
>
> **Constraints:** Preserve existing behavior, keep operations sandboxed and introduce no external dependencies.
>
> **Verification:** Add deterministic tests for yesterday, today and tomorrow. Run the complete test suite.
>
> **Handoff:** Document the expiration policy and summarize any remaining limitations.

I'd encourage developers to internalize these questions instead of memorizing a particular syntax.

---

# Part III — The four-week adoption program

## 13. Overall strategy

The purpose of the four-week program is to transition engineers from guided experimentation to independently delivering reviewed, production-quality work with coding agents.

I'd run two parallel tracks throughout the program.

| Track | Purpose |
|---|---|
| Signkit playground | Practice increasingly advanced workflows in a controlled environment. |
| Real engineering work | Apply those skills to approved organizational repositories. |

Signkit becomes a training environment that the team can return to when learning a new capability.

### Progression

```mermaid
flowchart TD
    A[Week 1 · Safe exploration] --> B[Week 2 · Scoped delivery]
    B --> C[Week 3 · Team standards]
    C --> D[Week 4 · Production ownership]
    D --> E[Evaluate and expand]
```

### Release of responsibility

| Week | Agent responsibility | Human responsibility |
|---|---|---|
| 1 | Explain and implement small changes | Direct and inspect each step |
| 2 | Plan and execute scoped tickets | Define acceptance criteria and review |
| 3 | Coordinate multi-file implementation | Establish standards and enforce quality |
| 4 | Assist with end-to-end feature delivery | Own architectural decisions, release and accountability |

---

# Week 1 — Safe exploration and fundamentals

## Theme

**Learn how the agent works and establish trust through verification.**

### Learning objectives

- Understand the capabilities and limitations of coding agents.
- Explore unfamiliar repositories.
- Define tasks with clear boundaries.
- Work with automated tests.
- Review generated changes.
- Recognize sensitive information.
- Maintain documentation.
- Recover from unwanted changes.

## Proposed schedule

| Day | Activity |
|---|---|
| Monday | Complete the first-hour workshop. |
| Tuesday | Explore an approved internal repository in read-only mode. |
| Wednesday | Complete an additional Signkit ticket independently. |
| Thursday | Submit a small test-only or documentation PR. |
| Friday | Conduct a 30-minute experience-sharing session. |

## Signkit advanced exercises

### DEVX-103 — Email mismatch detection

Developers receive the following requirements:

- Compare the configured Git email against the selected key.
- Treat capitalization differences as equivalent.
- Handle missing configuration.
- Avoid revealing unnecessary personal information in diagnostic messages.
- Preserve existing checks.

**Learning focus**

Requirements clarification, normalization, edge cases and independent implementation.

### DEVX-104 — Upcoming expiration warning

Introduce:

```text
KEY_EXPIRING_SOON
```

A key expiring within 30 days should trigger a warning.

Developers must decide:

- Does exactly 30 days count?
- What happens on the expiration date?
- Should an expired key also produce a warning?
- How should tests handle the current date?

**Learning focus**

Boundary conditions and deterministic testing.

### DEVX-105 — Actionable diagnostic messages

Replace opaque diagnostic codes with useful explanations and remediation guidance.

Example:

> Your selected signing key has expired. Select another available key or import a valid replacement.

**Learning focus**

User experience, technical communication and limiting scope.

## Real-repository assignment

Ask the coding agent to:

- Explain a service's architecture.
- Trace one request through the application.
- Identify existing tests for a particular module.
- Identify an uncovered behavior.
- Propose one additional regression test.

The developer verifies the explanation, implements the test and submits it for review.

## Week 1 deliverables

- Completed first-hour playground.
- One independently completed Signkit ticket.
- One reviewed low-risk PR per participant or pair.
- One session handoff.
- One documented lesson learned.

## Success metrics

| Metric | Proposed target |
|---|---|
| First-hour completion | ≥80% |
| Independently verified working change | ≥80% |
| Low-risk PR | At least one per pair |
| Ability to explain generated code | Demonstrated during review |
| Confirmed sensitive-data exposure | Zero |
| Ability to recover a change | Demonstrated by participants |

---

# Week 2 — Scoped delivery and recovery

## Theme

**Move from individual prompts to repeatable engineering workflows.**

### Learning objectives

- Break down engineering tickets.
- Plan multi-file changes.
- Define implementation boundaries.
- Manage context across longer tasks.
- Use branches and worktrees.
- Design reversible operations.
- Maintain meaningful Git history.

## Proposed schedule

| Day | Activity |
|---|---|
| Monday | Ticket decomposition and planning workshop |
| Tuesday | Configuration snapshot exercise |
| Wednesday | Undo and recovery exercise |
| Thursday | Real sprint ticket implementation |
| Friday | 30-minute Show Your Diff clinic |

## Signkit advanced features

### DEVX-201 — Configuration snapshots

Before modifying a configuration, Signkit records its previous state.

Example:

```json
{
  "snapshotId": "SNAP-DEMO-001",
  "operation": "ENABLE_SIGNING",
  "before": {
    "gpgSign": false,
    "signingKey": "DEMO_MISSING"
  },
  "after": {
    "gpgSign": true,
    "signingKey": "DEMO_KEY_9F4A2B1C"
  }
}
```

### Requirements

- Capture the relevant configuration before successful mutations.
- Store snapshots exclusively in the sandbox.
- Avoid duplicating sensitive key records.
- Maintain a predictable ordering.
- Handle storage failures.
- Avoid creating snapshots for unsuccessful changes.
- Define a retention limit.

### Agent learning objectives

Ask the agent to compare different designs.

- Complete snapshots.
- Field-level differences.
- Event-based history.

The developer must select an approach and document the tradeoffs.

### DEVX-202 — Undo last change

Introduce a new menu action.

**Undo Last Change**

The application should:

1. Locate the most recent recoverable configuration change.
2. Display a preview.
3. Check whether the current state still matches the expected state.
4. Ask for confirmation.
5. Restore the previous configuration.
6. Record the successful restoration.

### Deliberately introduced complication

Someone manually edits the configuration after the snapshot was created.

What should happen when the developer selects Undo?

Blindly restoring the previous state could overwrite unrelated changes.

The application should detect the conflict and inform the user.

**Learning focus**

- Optimistic concurrency.
- State consistency.
- Human confirmation.
- Failure recovery.
- Testing beyond happy paths.

### DEVX-203 — Multiple signing profiles

Introduce profiles such as:

- Work
- Personal
- Open source

Each uses synthetic identities and configuration.

Developers must extend the existing architecture without breaking earlier functionality.

### DEVX-204 — Key revocation

Introduce a new key state.

```json
{
  "revoked": true
}
```

Developers must determine how revocation interacts with expiration and missing-key checks.

## Introduce Git worktrees

Demonstrate two isolated engineering tasks.

| Worktree | Assignment |
|---|---|
| Main | Existing stable implementation |
| Feature A | Configuration snapshots |
| Feature B | Key revocation |

Developers learn how to run independent experiments and integrate reviewed changes.

## Real-repository assignment

Select a real, low-risk sprint ticket with clear acceptance criteria.

The developer must:

1. Inspect the relevant code.
2. Request a plan.
3. Challenge assumptions.
4. Establish a checkpoint.
5. Implement incrementally.
6. Verify independently.
7. Submit a focused PR.
8. Document unresolved limitations.

## Show Your Diff clinic

Each participant presents one interesting example.

- An implementation they accepted.
- Something they rejected.
- A requirement the agent misunderstood.
- An unnecessary abstraction.
- A failed test that exposed a problem.
- A change they successfully reverted.

This creates shared learning without evaluating developers by how much AI-generated code they produce.

## Success metrics

| Metric | Proposed target |
|---|---|
| Completed scoped engineering ticket | One per participant or pair |
| Time to first meaningful commit | Improvement against comparable baseline |
| Unrelated changes | Identified and removed before review |
| Recovery exercise | Successfully completed |
| Plan revisions | Participants demonstrate at least one meaningful clarification or challenge |
| Existing test suite | No unexplained regressions |

---

# Week 3 — Team standards, documentation and governance

## Theme

**Turn successful individual practices into repeatable organizational practices.**

This is where we introduce more advanced capabilities of the coding harness.

### Learning objectives

- Establish shared repository instructions.
- Design enforceable security boundaries.
- Introduce automated verification.
- Maintain architectural decision records.
- Build a privacy-conscious activity history.
- Review agent-generated changes consistently.
- Improve repeatability across different coding agents.

## Proposed schedule

| Day | Activity |
|---|---|
| Monday | Repository instruction workshop |
| Tuesday | Architecture and decision documentation |
| Wednesday | Agent permissions, rules and hooks |
| Thursday | CI and activity-ledger exercise |
| Friday | Fresh-agent onboarding and peer review |

## Signkit advanced features

### DEVX-301 — Organizational signing policies

Introduce a fictional enterprise policy configuration.

```json
{
  "requireSigning": true,
  "allowedFormats": ["openpgp", "ssh"],
  "requireMatchingEmail": true,
  "expiryWarningDays": 30,
  "allowExpiredKeys": false
}
```

Doctor now evaluates the signing configuration against organizational requirements.

This introduces:

- Separation of policy from implementation.
- Configuration validation.
- Policy precedence.
- Backward compatibility.
- Clear failure reporting.

### DEVX-302 — Application activity ledger

Signkit records operational events.

| Event | Recorded information |
|---|---|
| Configuration changed | Changed setting names and approved metadata |
| Key imported | Synthetic key identifier |
| Profile switched | Profile identifier |
| Diagnostic report created | Report status |
| Undo performed | Referenced operation |
| Policy evaluation completed | Diagnostic codes |

### Requirements

- Maintain a chronological activity history.
- Use an explicit event schema.
- Never store raw key records.
- Avoid storing unnecessary personal information.
- Define retention behavior.
- Provide a human-readable history view.
- Test for accidental information exposure.

This is the application-level ledger.

Later, we introduce an independent engineering ledger for the coding harness.

### DEVX-303 — Machine-readable CLI output

Introduce commands such as:

```bash
./signkit doctor
./signkit doctor --json
./signkit history
```

This teaches:

- Stable interfaces.
- Structured output.
- Exit codes.
- Automation.
- Backward compatibility.
- Integration testing.

### DEVX-304 — Continuous integration

Introduce automated quality gates.

- Run unit tests.
- Compile the application.
- Validate diagnostic report schemas.
- Run negative security tests.
- Validate sandbox isolation.
- Check formatting.
- Prevent generated reports from accidentally entering version control.

## Repository documentation exercise

By this point, developers will have accumulated enough real examples to create meaningful repository instructions.

| Document | Responsibility |
|---|---|
| `AGENTS.md` | Agent-specific working instructions |
| `CONTRIBUTING.md` | Human contribution workflow |
| `ARCHITECTURE.md` | System structure and boundaries |
| `SECURITY.md` | Data handling and reporting requirements |
| `docs/decisions/` | Architectural decisions |
| `SESSION.md` | Current work and continuation context |

### Suggested `AGENTS.md` sections

- Project overview.
- Repository structure.
- Development commands.
- Sandbox requirements.
- Security constraints.
- Testing expectations.
- Dependency policy.
- Documentation expectations.
- Definition of done.
- Handoff requirements.

## Introduce automated harness controls

For Codex, demonstrate the relevant capabilities.

- Permission profiles.
- Command approval policies.
- Command rules.
- Hooks.
- Worktrees.
- Automated session events.
- Repository-level instructions.

Developers using other agents identify equivalent features.

The team should understand that an instruction, a test and a permission rule play different roles.

| Layer | Example |
|---|---|
| Instruction | Do not export confidential fields. |
| Implementation | Construct an allowlisted report object. |
| Automated test | Assert sensitive values never appear. |
| Permission control | Deny access to real credential files. |
| CI | Prevent failing security tests from being merged. |
| Human review | Evaluate whether the exported data is necessary. |

This is defense in depth.

## Introduce the engineering ledger

I'd keep the actual harness implementation as an optional team exercise.

The objective is to establish traceability across engineering sessions.

### Proposed events

| Event | Example |
|---|---|
| Session started | Task and starting commit recorded |
| Plan proposed | Scope and targeted files |
| Plan revised | Significant assumption corrected |
| Tool executed | Approved command classification |
| Test completed | Pass or failure summary |
| Change reviewed | Human review outcome |
| Checkpoint created | Git commit identifier |
| Session ended | Remaining work and handoff reference |

### Proposed architecture

```mermaid
flowchart TD
    A[Coding agent] --> B[Harness events]
    B --> C[Metadata filtering]
    C --> D[Engineering ledger]
    E[Git commits] --> D
    F[CI results] --> D
    G[Human review] --> D
    D --> H[Session summary]
    H --> I[Next contributor]
```

The team must determine:

- What information is useful?
- What information should never be collected?
- Who can access the records?
- How long should records be retained?
- How can approvals be independently verified?
- Which records require tamper protection?

Avoid building an invasive employee-monitoring system. The purpose is quality, continuity and accountability.

## Real-repository assignment

Each participating team introduces or revises an `AGENTS.md` in one approved repository.

Then run a controlled experiment.

1. Give a fresh agent a representative task.
2. Record its proposed approach.
3. Introduce repository instructions.
4. Repeat the task in another fresh session.
5. Compare the results.

Evaluate improvements in:

- Following conventions.
- Selecting appropriate commands.
- Understanding architecture.
- Respecting scope.
- Running tests.
- Producing accurate handoffs.

## Success metrics

| Metric | Proposed target |
|---|---|
| Repository-level agent instructions | Merged into each pilot repository |
| Instruction quality | Revised after at least one trial |
| Human-reviewed production PRs | 100% |
| Review turnaround time | Stable or improved |
| Security regression checks | Enforced through CI where applicable |
| Fresh-agent handoff | New session correctly reconstructs task state |
| Sensitive activity logs | No confirmed exposure |

---

# Week 4 — Production delivery and ownership

## Theme

**Demonstrate that developers can responsibly own an agent-assisted engineering change from requirement to release.**

### Learning objectives

- Plan and deliver complete features.
- Handle multi-session development.
- Coordinate independent architectural changes.
- Investigate regressions.
- Maintain backward compatibility.
- Prepare release documentation.
- Evaluate the effectiveness of coding-agent adoption.

## Proposed schedule

| Day | Activity |
|---|---|
| Monday | Capstone planning and architecture review |
| Tuesday | Incremental feature development |
| Wednesday | Integration, testing and security review |
| Thursday | Release simulation and incident exercise |
| Friday | Demonstrations, retrospective and adoption decision |

## Signkit capstone options

Developers choose one substantial feature.

### Capstone A — SSH signing support

Introduce simulated SSH signing.

```ini
[gpg]
    format = ssh
```

Requirements:

- Support multiple signing formats.
- Preserve existing GPG behavior.
- Introduce synthetic SSH signing identities.
- Apply format-specific diagnostic rules.
- Update configuration parsing.
- Update the terminal interface.
- Update organizational policy validation.
- Extend automated tests.
- Document architectural decisions.

This requires meaningful architectural reasoning.

The agent might initially propose an extensive redesign.

The developer must evaluate whether that complexity is justified.

### Capstone B — Configuration migration

A new release changes the configuration schema.

Developers must implement:

- Schema version detection.
- Configuration validation.
- Backward compatibility.
- Migration previews.
- Safe backups.
- Failure recovery.
- Migration tests.
- Release documentation.

This is particularly valuable for enterprise engineers maintaining older systems.

### Capstone C — Enterprise policy engine

Introduce support for different organizational policies.

For example:

- Finance engineering.
- Internal tooling.
- Open-source contributions.

Different profiles may enforce different signing formats, warning periods and identity requirements.

Developers must handle policy conflicts and explain resulting diagnostics.

### Capstone D — Release engineering

Prepare Signkit for distribution.

- Cross-platform executable builds.
- Version information.
- Release notes.
- Checksums.
- Automated test execution.
- Compatibility checks.
- Installation instructions.
- Rollback documentation.

All releases can remain simulated or confined to an approved internal environment.

### Capstone E — Read-only environment adapter

Introduce an abstraction that could eventually support environments beyond the sandbox.

Potential architecture:

```mermaid
flowchart TD
    A[Doctor] --> B[Configuration interface]
    B --> C[Sandbox adapter]
    B --> D[Mock enterprise adapter]
    B --> E[Read-only adapter]
    F[Organizational policy] --> A
```

The workshop version should continue using synthetic fixtures.

The engineering challenge is designing trust boundaries, dependency injection and testable interfaces without requiring access to actual signing credentials.

---

## Week 4 incident simulation

I'd include one controlled incident.

### Incident — Diagnostic export regression

A recent change to Signkit introduced an additional employee metadata field into exported reports.

The security regression test detects it.

The team must:

1. Reproduce the failure.
2. Identify the responsible change.
3. Inspect Git history.
4. Determine the affected behavior.
5. Review the original architectural decision.
6. Implement a correction or revert the change.
7. Add regression coverage.
8. Update relevant documentation.
9. Produce a short incident summary.
10. Hand the investigation over to another participant.

This brings together everything learned during the previous weeks.

### Skills demonstrated

- Agent-assisted debugging.
- Git history investigation.
- Security review.
- Regression testing.
- Recovery.
- Documentation.
- Incident communication.
- Handoff quality.

---

## Real-repository assignment

Each participant or pair completes an approved feature slice from the team's actual sprint backlog.

The developer remains responsible for:

- Requirements.
- Architecture.
- Data handling.
- Generated code.
- Testing.
- Pull request quality.
- Deployment decisions.
- Recovery procedures.

The coding agent assists throughout the lifecycle.

Existing engineering approvals and production access controls remain in effect.

---

# Part IV — Measuring whether adoption worked

This is where I'd differentiate our four-week program from a generic AI training curriculum.

A Fortune 500 engineering manager needs evidence that adoption is improving delivery without introducing unacceptable risks.

## 14. Establish a baseline before Week 1

Collect existing team-level metrics from the preceding four weeks where available.

- Median time from ticket start to completion.
- Time to first meaningful commit.
- Pull request review turnaround.
- Rework frequency.
- Revert rate.
- Escaped defect rate.
- Developer-reported friction.
- Existing security incidents.

Compare similar ticket types, sizes and repositories.

Avoid comparing a routine documentation change against a complex production migration.

## 15. Adoption scorecard

| Dimension | Metric | Proposed Week 4 target |
|---|---|---|
| Adoption | Developers using agents at least three times weekly | ≥70% |
| Enablement | Developers completing the first-hour workshop | ≥80% |
| Productivity | Median cycle time for comparable routine tickets | Improvement |
| Quality | Escaped defects per deployment | Stable or lower |
| Reliability | Reverts per deployment | Stable or lower |
| Review | Time to first human review | Stable or lower |
| Accountability | Human-reviewed production PRs | 100% |
| Security | Confirmed sensitive-data exposure | Zero |
| Documentation | Pilot repositories with tested agent instructions | 100% |
| Continuity | Successful fresh-session handoff | ≥80% of sampled tasks |

These are proposed pilot targets, not claims about expected productivity gains.

Four weeks may be insufficient to establish statistically meaningful changes in production defect rates. Where necessary, extend observation before expanding the program.

## 16. What we should avoid measuring

I would explicitly avoid using these as individual performance indicators:

- Number of prompts sent.
- Number of tokens consumed.
- Lines of AI-generated code.
- Number of agent sessions.
- Percentage of suggestions accepted.
- Number of autonomous tasks attempted.

These can incentivize unnecessary activity and discourage engineers from rejecting poor suggestions.

Instead, ask whether the engineering outcome improved.

---

# Part V — The evolving documentation system

I think documentation and handoff could become a distinctive theme throughout our entire submission.

We introduce documentation progressively.

| Stage | Documentation introduced |
|---|---|
| Starting repository | README and project instructions |
| First hour | Session record and handoff |
| Week 1 | Behavior documentation and regression tests |
| Week 2 | Architectural decisions and recovery instructions |
| Week 3 | AGENTS.md, security policy and contribution standards |
| Week 4 | Release notes, incident reports and operational procedures |

## The eventual knowledge architecture

```mermaid
flowchart TD
    A[Repository knowledge] --> B[Human onboarding]
    A --> C[Agent onboarding]
    A --> D[Engineering history]
    A --> E[Behavioral guarantees]
    B --> F[README and architecture]
    C --> G[AGENTS.md]
    D --> H[Git history and ADRs]
    D --> I[Session handoffs]
    E --> J[Tests and CI]
```

### The responsibilities of each component

| Component | Knowledge preserved |
|---|---|
| Source code | How the system works |
| Tests | How the system must behave |
| README | How to understand and operate it |
| AGENTS.md | How agents should contribute |
| Git | What changed |
| ADRs | Why important decisions were made |
| Session record | What happened during the task |
| Handoff | Where the next contributor should continue |
| CI | Whether required checks passed |
| Activity ledger | Selected operational events |

This also reduces dependence on whichever coding-agent vendor the organization happens to use.

---

# Part VI — What we should actually submit

We've designed a fairly comprehensive program here. We should be careful to respect the original assignment's scope.

They asked for a small take-home that takes approximately an hour to complete.

Submitting an elaborate enterprise platform could work against us.

I'd separate the **curriculum vision** from the **actual submission**.

## Must build

- Small Bun and TypeScript application.
- Interactive terminal menu.
- Synthetic sandbox.
- Two working diagnostic checks.
- Three passing starter tests.
- Reproducible expired-key defect.
- Synthetic PII exercise.
- Reset functionality.
- Standalone binary build.
- First-hour README.
- One-page four-week rollout outline.

## Worth including

- Two fictional engineering tickets.
- Lightweight `SESSION.md` template.
- Controlled insecure exporter example for review.
- Explicit learning checkpoints.
- Selective undo exercise.
- Fresh-agent handoff challenge.
- A short description of how Codex helped build the project.
- Verification evidence.
- One honest reflection about what we'd improve.

## Intentionally leave for later

- Complete SSH signing support.
- Production signing operations.
- Configuration snapshot engine.
- Application history ledger.
- Custom coding harness.
- Automated agent activity logging.
- Complex organizational policies.
- Extensive CI infrastructure.
- Multi-agent orchestration.
- Enterprise analytics dashboards.

Those belong in the advanced curriculum.

---

# Part VII — My recommended final direction

I would position the project around the following central idea.

> **A coding agent can implement a feature in minutes. The engineer still needs to know what to ask for, what to protect, what to verify, what to reverse and what to leave behind.**

And I would design our first hour around three memorable moments.

### Moment 1 — The tests passed, but the application was wrong.

The developer discovers an expired signing key that the existing application accepts.

**Lesson:** Understand the system and verify its behavior.

### Moment 2 — The feature worked, but it exposed sensitive information.

The developer discovers how a perfectly functional reporting feature can introduce a privacy incident.

**Lesson:** Correctness includes security, privacy and organizational requirements.

### Moment 3 — The conversation disappeared, but the work survived.

The developer starts a completely fresh agent session and successfully continues the project using the repository and handoff.

**Lesson:** Engineering knowledge must survive individual conversations, developers and AI models.

---

**These three moments are what I would optimize the entire submission around.**

They create a coherent narrative, demonstrate practical engineering judgment and address real enterprise adoption challenges, while keeping the application small enough for a beginner to understand.

The project teaches developers how to use an agent. The curriculum teaches them how to remain effective engineers while using one.