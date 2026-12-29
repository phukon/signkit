import { realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { Failure } from "./tools";
import type { Ask } from "./manage";

export type RunNative = (args: string[]) => Promise<number>;
export const runNative: RunNative = async (args) =>
  Bun.spawn(args, {
    cwd: homedir(),
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  }).exited;

export async function nativeKey(
  action: string,
  format: string,
  file: string | undefined,
  ask: Ask,
  launch = runNative,
) {
  const ssh = format === "ssh";
  const args = ssh
    ? ["ssh-keygen", "-t", "ed25519"]
    : ["gpg", "--full-generate-key"];
  if (action === "import") {
    if (!file || !statSync(file, { throwIfNoEntry: false })?.isFile())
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
        " in your home directory? This affects real keys and cannot be undone by Signkit.",
      { confirm: "continue", label: "Run " + args[0] },
    )) !== "continue"
  )
    return;
  if ((await launch(args)) !== 0)
    throw new Failure("Native key command failed or was cancelled.");
  return true;
}
