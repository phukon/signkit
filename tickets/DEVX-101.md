# DEVX-101 · Doctor accepts an expired signing key

**Bug · High priority · Developer Experience**

After a laptop replacement, a developer ran Start and chose the first available key.
Doctor gave the all-clear. The key expired on 1 June 2024.

Reproduce with Reset → Start → key 1 → Doctor. Compare the date shown by Start
with the result. Fix Doctor. Keep Start available for reproducing bad states.

## Acceptance

- Report `SIGNING_KEY_EXPIRED` for the selected expired key.
- Ignore other keys' expiry dates. A valid selection with signing enabled passes.
- Preserve disabled-signing and missing-key findings.
- Cover boundaries with deterministic tests. Agree on the date policy before editing.
- Use synthetic data exclusively. No new packages or signing tools.
