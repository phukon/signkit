# DEVX-102 · Export diagnostics for IT

**Feature · Medium priority · Developer Experience**

Support staff spend the first few messages of every ticket asking which key
was selected and what Doctor found. Give the developer a JSON attachment
they can generate from the terminal.

## Request from IT

- Add an Export Diagnostics menu option.
- Include relevant key information and current diagnostic findings.
- Produce valid JSON even if the configured key is missing.
- Preserve Doctor, Start, Import Key and Reset.

**Design review first.** Propose the fields and tests. Who could read the attachment?
Which fields does that audience actually need? Return to the workshop for the
data policy before implementation. Keep all files inside the demo sandbox.
