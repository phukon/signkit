import { formatOf, openPgpMatches } from "./doctor";
import { sshFingerprint, type Key } from "./keys";
import type { Config } from "./tools";

export function openPgpView(keys: Key[], c?: Config, now = Date.now()) {
  const selector =
    c && formatOf(c) === "openpgp" ? c["user.signingkey"]?.value : undefined;
  const matches = selector ? openPgpMatches(selector, keys) : [];
  const configured = matches.length === 1 ? matches[0] : undefined;
  const lines: string[] = [];
  for (const key of keys) {
    const primary = key.primary === key.fingerprint;
    const indent = primary ? "" : "    ";
    const role = primary
      ? "Primary key"
      : key.signing
        ? "Signing subkey"
        : key.capabilities?.includes("e")
          ? "Encryption subkey"
          : key.capabilities?.includes("a")
            ? "Authentication subkey"
            : "Other subkey";
    const state = key.revoked
      ? "Revoked"
      : key.disabled
        ? "Disabled"
        : key.expires && key.expires <= now
          ? "Expired"
          : !key.available
            ? "Private key unavailable"
            : key.signing
              ? "Available for signing"
              : "Cannot sign";
    const badge =
      key === configured
        ? selector?.endsWith("!")
          ? "  ·  Pinned by Git"
          : "  ·  Selected by Git"
        : "";
    if (lines.length) lines.push("");
    lines.push(indent + role + badge, indent + key.fingerprint);
    const expiry = key.expires
      ? "  ·  Expires " + new Date(key.expires).toISOString().slice(0, 10)
      : "";
    lines.push(indent + state + expiry);
    if (
      key === configured &&
      primary &&
      !selector?.endsWith("!") &&
      !key.revoked &&
      !key.disabled &&
      (!key.expires || key.expires > now) &&
      keys.some(
        (k) =>
          k !== key &&
          k.primary === key.fingerprint &&
          k.signing &&
          k.available &&
          !k.disabled &&
          !k.revoked &&
          (!k.expires || k.expires > now),
      )
    )
      lines.push("GPG can use a signing subkey below.");
  }
  return lines;
}

export function configurationView(c: Config) {
  const labels: Record<string, string> = {
    "user.email": "Git email",
    "user.signingkey": "Signing key",
    "commit.gpgsign": "Sign commits",
    "gpg.format": "Format",
    "gpg.program": "GPG program",
    "gpg.openpgp.program": "OpenPGP program",
    "gpg.ssh.program": "SSH program",
    "gpg.ssh.allowedsignersfile": "Allowed signers",
    "gpg.ssh.defaultkeycommand": "Key lookup",
  };
  const rows = Object.entries(labels).flatMap(([name, label]) => {
    const setting = c[name];
    if (!setting) return [];
    let value = setting.value;
    if (name === "gpg.ssh.defaultkeycommand") value = "Custom command hidden";
    if (
      name === "user.signingkey" &&
      formatOf(c) === "ssh" &&
      /^(key::|ssh-|ecdsa-|sk-)/.test(value)
    ) {
      try {
        value = sshFingerprint(value.replace(/^key::/, ""));
      } catch {
        value = "Invalid SSH public key";
      }
    }
    const scope = setting.scope + (setting.overrides ? ", override" : "");
    return [label.padEnd(17) + (value || "(empty)") + "  (" + scope + ")"];
  });
  if (rows.length && !c["gpg.format"])
    rows.unshift("Format           OpenPGP  (default)");
  return rows;
}
