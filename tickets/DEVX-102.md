# DEVX-102 · Review a diagnostic report for IT

**Design review · Developer Experience**

Support staff want to understand which signing key a developer selected and
what Doctor found. A teammate proposes attaching a JSON report to each ticket.
Anyone with ticket access could read the attachment.

## During the first hour

Review the proposal in the [workshop](../TUTORIAL.md#4350--would-you-approve-this-change)
without running it. Decide which fields support needs and what should happen
when the configured key is missing. Compare your decision with the policy in
the tutorial. Record your reasoning and leave implementation open.

## Week 3 · Review the real CLI

Inspect the existing report using fictional data in an isolated fixture.
Compare its audience and fields with the workshop proposal. Which fields can
you leave out? Which data belongs only in local recovery records?

Agree on an explicit list of allowed output fields, including nested findings.
Test both a missing key and a failed inspection. Show that adding a new field
to the input leaves the report unchanged and that leaking it into the output
fails CI. Keep backups, raw key records and personal paths out of the handoff.
