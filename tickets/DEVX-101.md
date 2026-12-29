# DEVX-101 · Explain a missing Git email

A developer enabled commit signing on a new machine. Doctor reports that Git
will choose a signing key implicitly. Support also needs to know whether the
developer explicitly configured an email.

## Acceptance

- When automatic signing is enabled and `user.email` is absent or blank,
  add an informational `EMAIL_UNSET` finding suggesting a configuration check.
- Keep existing findings and exit codes. A missing setting alone does not
  prove that Git cannot commit.
- Respect inherited settings. Never print the email value in the finding.
- Exercise enabled, disabled, invalid and inherited settings in isolated tests.
