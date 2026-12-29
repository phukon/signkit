import { realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { Failure } from "./tools";
import type { Ask } from "./manage";

export async function nativeKey(
  action: string,
  format: string,
  file: string | undefined,
  ask: Ask,
) {
  const ssh = format === "ssh";
  const args = ssh
    ? ["ssh-keygen", "-t", "ed25519"]
    : ["gpg", "--full-generate-key"];
  if (action === "import") {
    if (!file || !statSync(file).isFile())
      throw new Failure("Choose a regular key file.");
    const path = realpathSync(file);
    args.splice(
      0,
      args.length,
      ...(ssh ? ["ssh-add", path] : ["gpg", "--import", path]),
    );
  }
  if (
    (await ask(
      "Run " +
        args.join(" ") +
        " in your home directory? This affects real keys and cannot be undone by Signkit. Type continue: ",
    )) !== "continue"
  )
    return;
  const p = Bun.spawn(args, {
    cwd: homedir(),
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });
  if ((await p.exited) !== 0)
    throw new Failure("Native key command failed or was cancelled.");
}
