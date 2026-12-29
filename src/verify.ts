import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { config, Failure } from "./tools";
import { formatOf } from "./doctor";
import { selectKey, type Ask } from "./manage";
import { sshFingerprint } from "./keys";

export async function verify(repo: string, ask: Ask) {
  const c = await config(repo);
  const format = formatOf(c);
  const selector = c["user.signingkey"]?.value;
  if (!selector || !["openpgp", "ssh"].includes(format))
    throw new Failure(
      "Select an explicit OpenPGP fingerprint or SSH agent identity.",
    );
  const id =
    format === "ssh"
      ? sshFingerprint(selector.replace(/^key::/, ""))
      : selector.replace(/!$/, "").toUpperCase();
  const key = await selectKey(format, id, ask);
  if (
    (await ask("Sign a temporary test commit with " + id + "? Type sign: ")) !==
    "sign"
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
            "user.signingkey=" + key.selector,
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
        "test@example.invalid " + key.selector.slice(5) + "\n",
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
