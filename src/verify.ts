import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { config, Failure, type Config } from "./tools";
import { doctor, formatOf, openPgpMatches } from "./doctor";
import { selectKey, type Ask } from "./manage";
import { inventory, sshFingerprint, type Key } from "./keys";

export function openPgpSelector(c: Config, keys: Key[]) {
  const selected = c["user.signingkey"];
  if (!selected?.value)
    throw new Failure("Choose an OpenPGP signing identity first.");
  const error = doctor({ "user.signingkey": selected }, keys).find(
    (f) => f.severity === "error",
  );
  if (error) throw new Failure(error.code + " · " + error.message);
  const [match] = openPgpMatches(selected.value, keys);
  // Only an explicit ! should prevent GPG from choosing a signing subkey.
  return match.fingerprint + (selected.value.endsWith("!") ? "!" : "");
}

export async function verify(repo: string, ask: Ask) {
  const c = await config(repo);
  const format = formatOf(c);
  const selector = c["user.signingkey"]?.value;
  if (!selector || !["openpgp", "ssh"].includes(format))
    throw new Failure(
      "Select an explicit OpenPGP fingerprint or SSH agent identity.",
    );
  const signingKey =
    format === "ssh"
      ? (
          await selectKey(
            "ssh",
            sshFingerprint(selector.replace(/^key::/, "")),
            ask,
          )
        ).selector
      : openPgpSelector(c, await inventory("openpgp"));
  const id =
    format === "ssh" ? sshFingerprint(signingKey.slice(5)) : signingKey;
  const note =
    format === "openpgp" && !signingKey.endsWith("!")
      ? "GPG may use a signing subkey.\n"
      : "";
  if (
    (await ask(
      note + "Sign a temporary test commit with\n" + id + "\nYour repository stays unchanged.",
      { confirm: "sign", label: "Sign and verify" },
    )) !== "sign"
  )
    throw new Failure("Cancelled.");
  const dir = mkdtempSync(join(tmpdir(), "signkit-verify-"));
  try {
    const env = {
      ...process.env,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: join(dir, "empty"),
    };
    for (const name of Object.keys(env))
      if (
        name.startsWith("GIT_") &&
        !["GIT_CONFIG_GLOBAL", "GIT_CONFIG_NOSYSTEM"].includes(name)
      )
        delete env[name];
    function git(...args: string[]) {
      return (
        Bun.spawnSync(
          [
            "git",
            "-c",
            "core.hooksPath=" + join(dir, "disabled"),
            "-c",
            "user.name=Signkit",
            "-c",
            "user.email=test@example.invalid",
            "-c",
            "gpg.format=" + format,
            "-c",
            "user.signingkey=" + signingKey,
            "-c",
            "gpg.ssh.allowedSignersFile=" + join(dir, "allowed"),
            ...args,
          ],
          {
            cwd: dir,
            env,
            stdin: "ignore",
            stdout: "ignore",
            stderr: "ignore",
            timeout: 60000,
          },
        ).exitCode === 0
      );
    }
    if (format === "ssh")
      writeFileSync(
        join(dir, "allowed"),
        "test@example.invalid " + signingKey.slice(5) + "\n",
      );
    if (!git("init", "--template="))
      throw new Failure("Cannot initialize verification repository.");
    const signed = git(
      "commit",
      "--allow-empty",
      "-S",
      "-m",
      "Signkit verification",
    );
    return { signed, verified: signed && git("verify-commit", "HEAD") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
