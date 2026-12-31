import { type Config, customSigner } from "./tools";
import { type Key, sshFingerprint } from "./keys";

export type Finding = {
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
};
export function formatOf(c: Config) {
  return c["gpg.format"]?.value.toLowerCase() ?? "openpgp";
}

export function openPgpMatches(selected: string, keys: Key[]) {
  const id = selected.replace(/^0x/i, "").replace(/!$/, "").toUpperCase();
  return keys.filter((k) =>
    /^[0-9A-F]{8,64}$/.test(id)
      ? k.fingerprint.endsWith(id)
      : k.primary === k.fingerprint && k.emails.includes(id.toLowerCase()),
  );
}

export function doctor(c: Config, keys: Key[] | undefined, now = Date.now()) {
  const findings: Finding[] = [];
  function add(
    code: string,
    message: string,
    severity: Finding["severity"] = "error",
  ) {
    findings.push({ code, message, severity });
  }
  const format = formatOf(c);
  const signing = c["commit.gpgsign"]?.value.toLowerCase() ?? "";
  if (/^(false|no|off|[+-]?0+|)$/.test(signing))
    add(
      "SIGNING_DISABLED",
      "Enable commit.gpgSign to sign automatically.",
      "warning",
    );
  else if (!/^(true|yes|on|[+-]?\d+)$/.test(signing))
    add("INVALID_SETTING", "Check commit.gpgSign.");
  else if (!c["user.email"]?.value.trim())
    add("EMAIL_UNSET", "Check your Git user.email configuration.", "info");
  if (c["user.signingkey"]?.overrides)
    add(
      "KEY_OVERRIDE",
      "A higher priority setting overrides the signing key. Inspect config --origins.",
      "info",
    );
  if (!["openpgp", "ssh"].includes(format)) {
    add(
      "UNSUPPORTED_FORMAT",
      "Only OpenPGP and SSH inspection are supported.",
      "warning",
    );
    return findings;
  }
  if (customSigner(c, format))
    add(
      "CUSTOM_PROGRAM",
      "Custom signer configured. Only native tools were checked.",
      "warning",
    );
  const selected = c["user.signingkey"]?.value;
  if (!selected) {
    add(
      "IMPLICIT_KEY",
      "No explicit signing key. Check the default identity or set user.signingKey.",
      "warning",
    );
    return findings;
  }
  if (!keys) return findings;
  if (format === "ssh") {
    if (!selected.startsWith("key::") && !selected.startsWith("ssh-")) {
      add(
        "SSH_PATH_UNCHECKED",
        "File-based key. Compare its public fingerprint with keys list --format ssh.",
        "warning",
      );
      return findings;
    }
    try {
      const id = sshFingerprint(selected.replace(/^key::/, ""));
      if (!keys.some((k) => k.fingerprint === id))
        add(
          "SSH_KEY_UNAVAILABLE",
          "Load the selected identity in the SSH agent.",
        );
    } catch {
      add("INVALID_SSH_KEY", "Check the configured SSH public key.");
    }
    return findings;
  }
  const matches = openPgpMatches(selected, keys);
  if (!matches.length)
    add(
      "KEY_NOT_FOUND",
      "Check the key selector and available OpenPGP fingerprints.",
    );
  else if (matches.length > 1)
    add("AMBIGUOUS_KEY", "Use a full fingerprint to select one identity.");
  else {
    const key = matches[0];
    const primary = keys.find((k) => k.fingerprint === key.primary)!;
    const candidates = selected.endsWith("!")
      ? [key]
      : keys.filter((k) => k.primary === key.primary);
    const expired = (k: Key) => !!k.expires && k.expires <= now;
    const usable = candidates.filter(
      (k) =>
        k.available && k.signing && !k.revoked && !k.disabled && !expired(k),
    );
    const signingKeys = candidates.filter((k) => k.signing);
    if (
      primary.revoked ||
      (signingKeys.length && signingKeys.every((k) => k.revoked))
    )
      add("KEY_REVOKED", "Choose a non-revoked signing key.");
    else if (primary.disabled) add("KEY_DISABLED", "Choose an enabled key.");
    else if (
      expired(primary) ||
      (signingKeys.length && signingKeys.every(expired))
    )
      add("KEY_EXPIRED", "Renew or replace the expired signing key.");
    else if (!signingKeys.length)
      add("NO_SIGNING_CAPABILITY", "Select a signing-capable key or subkey.");
    else if (!usable.length)
      add(
        "KEY_UNAVAILABLE",
        "Check secret key availability and signing subkeys.",
      );
    else {
      const soon = (k: Key) =>
        k.expires > 0 && k.expires <= now + 30 * 86400000;
      if (soon(primary) || usable.every(soon))
        add(
          "KEY_EXPIRING",
          "Renew signing credentials within 30 days.",
          "warning",
        );
    }
    const email = c["user.email"]?.value;
    if (email && !primary.emails.includes(email.toLowerCase()))
      add(
        "EMAIL_MISMATCH",
        "Check the configured email against key identities.",
        "warning",
      );
  }
  return findings;
}
