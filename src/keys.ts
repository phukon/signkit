import { homedir } from "node:os";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { Failure, run } from "./tools";

export type Key = {
  fingerprint: string;
  primary: string;
  emails: string[];
  expires: number;
  revoked: boolean;
  disabled: boolean;
  signing: boolean;
  available: boolean;
  publicKey?: string;
  capabilities?: string;
};

export function parseGpg(out: string) {
  const keys: Key[] = [];
  let primary: Key | undefined;
  let pending: Key | undefined;
  for (const line of out.split("\n")) {
    const f = line.split(":");
    if (f[0] === "sec" || f[0] === "ssb") {
      if (
        pending ||
        f.length < 15 ||
        !/^\d*$/.test(f[6]) ||
        (f[0] === "ssb" && !primary)
      )
        throw new Failure("Invalid OpenPGP key metadata.");
      if (f[0] === "sec") primary = undefined;
      pending = {
        fingerprint: "",
        primary: "",
        emails: primary?.emails ?? [],
        expires: Number(f[6]) * 1000,
        revoked: f[1] === "r",
        disabled: f[1] === "d" || f[11].includes("D"),
        capabilities: f[11],
        signing: f[11].includes("s"),
        available: !!f[14] && f[14] !== "#",
      };
      if (!primary) primary = pending;
    } else if (f[0] === "fpr" && pending) {
      if (!/^(?:[0-9A-F]{40}|[0-9A-F]{64})$/i.test(f[9]))
        throw new Failure("Invalid fingerprint.");
      pending.fingerprint = f[9].toUpperCase();
      pending.primary = primary!.fingerprint;
      keys.push(pending);
      pending = undefined;
    } else if (primary && f[0] === "uid" && !["r", "e", "d"].includes(f[1])) {
      const email = f[9]?.match(/<([^<>]+@[^<>]+)>/)?.[1];
      if (email) primary.emails.push(email.toLowerCase());
    }
  }
  if (pending || (out.trim() && !keys.length && !out.startsWith("tru:")))
    throw new Failure("Incomplete OpenPGP response.");
  return keys;
}

export function sshFingerprint(line: string) {
  const [type, data] = line.trim().split(/\s+/);
  if (!/^(ssh-|ecdsa-|sk-)/.test(type) || !data || !/^[\w+/]+=*$/.test(data))
    throw new Failure("Invalid SSH public identity.");
  const blob = Buffer.from(data, "base64");
  if (
    blob.length <= type.length + 4 ||
    blob.readUInt32BE(0) !== type.length ||
    blob.toString("ascii", 4, 4 + type.length) !== type
  )
    throw new Failure("Invalid SSH response.");
  return (
    "SHA256:" +
    createHash("sha256").update(blob).digest("base64").replace(/=+$/, "")
  );
}

export async function inventory(format: string): Promise<Key[]> {
  const home = homedir();
  if (format === "ssh") {
    const { out, code } = await run("ssh-add", ["-L"], home, [0, 1, 2]);
    if (code === 2)
      throw new Failure("SSH agent unavailable. Check SSH_AUTH_SOCK.");
    if (code === 1 && out.includes("no identities")) return [];
    if (code || !out.trim())
      throw new Failure("Cannot list SSH agent identities.");
    return out
      .trim()
      .split("\n")
      .map((line) => {
        const fingerprint = sshFingerprint(line);
        return {
          fingerprint,
          publicKey: line.split(/\s+/).slice(0, 2).join(" "),
          primary: fingerprint,
          emails: [],
          expires: 0,
          revoked: false,
          disabled: false,
          signing: true,
          available: true,
        };
      });
  }
  const dir = process.env.GNUPGHOME || join(home, ".gnupg");
  if (!existsSync(dir))
    throw new Failure("OpenPGP home unavailable. Check GNUPGHOME.");
  const { out } = await run(
    "gpg",
    [
      "--no-options",
      "--batch",
      "--no-tty",
      "--no-autostart",
      "--no-auto-check-trustdb",
      "--with-colons",
      "--with-subkey-fingerprint",
      "--list-secret-keys",
    ],
    home,
  );
  return parseGpg(out);
}
