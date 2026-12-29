import { execFile } from "node:child_process";
import { realpathSync, statSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";

export class Failure extends Error {}
export function run(tool: string, args: string[], cwd: string, allowed = [0]) {
  return new Promise<{ code: number; out: string }>((ok, fail) => {
    const env = { ...process.env, LC_ALL: "C", GIT_TERMINAL_PROMPT: "0" };
    for (const key of Object.keys(env)) {
      if (
        /^GIT_(DIR|WORK_TREE|COMMON_DIR|INDEX_FILE|CONFIG|TRACE.*|PAGER)$/.test(
          key,
        )
      )
        delete env[key];
    }
    const child = execFile(
      tool,
      args,
      {
        cwd,
        env,
        timeout: 4000,
        killSignal: "SIGKILL",
        maxBuffer: 2 ** 20,
        windowsHide: true,
      },
      (error, out) => {
        const code = error ? error.code : 0;
        if (
          typeof code === "number" &&
          allowed.includes(code) &&
          !error?.killed &&
          !error?.signal
        )
          return ok({ code, out });
        fail(
          new Failure(
            tool +
              (code === "ENOENT"
                ? " unavailable. Check installation and PATH."
                : error?.killed
                  ? " timed out."
                  : " failed. Check permissions and configuration."),
          ),
        );
      },
    );
    child.stdin?.end();
  });
}

export function directory(path: string) {
  try {
    const dir = realpathSync(resolve(path));
    if (statSync(dir).isDirectory()) return dir;
  } catch {}
  throw new Failure("Repository directory unavailable.");
}

export type Setting = {
  value: string;
  scope: string;
  origin: string;
  overrides: boolean;
};
export type Config = Record<string, Setting>;
export const configFields = [
  ["user.name", "User name"],
  ["user.email", "Git email"],
  ["user.signingkey", "Signing key"],
  ["commit.gpgsign", "Sign commits"],
  ["tag.gpgsign", "Sign tags"],
  ["gpg.format", "Format"],
  ["gpg.program", "GPG program"],
  ["gpg.openpgp.program", "OpenPGP program"],
  ["gpg.ssh.program", "SSH program"],
  ["gpg.ssh.allowedsignersfile", "Allowed signers"],
];

const names = [
  ...configFields.map(([name]) => name),
  "gpg.ssh.defaultkeycommand",
];

export async function config(dir: string, file?: string) {
  if (!file)
    await run("git", ["rev-parse", "--git-dir"], dir).catch(() => {
      throw new Failure(
        "Cannot open Git repository. Check Git installation, ownership and --repo.",
      );
    });
  const pattern =
    "^(" + names.map((n) => n.replaceAll(".", "\\.")).join("|") + ")$";
  const { out } = await run(
    "git",
    [
      "config",
      ...(file ? ["--file", file, "--no-includes"] : ["--includes"]),
      "--show-scope",
      "--show-origin",
      "--null",
      "--get-regexp",
      pattern,
    ],
    dir,
    [0, 1],
  );
  const settings: Config = Object.create(null);
  const fields = out.split("\0");
  if (fields.pop() !== "" || fields.length % 3)
    throw new Failure("Malformed Git response.");
  for (let i = 0; i < fields.length; i += 3) {
    const [scope, origin, pair] = fields.slice(i, i + 3);
    const [name, ...rest] = pair.split("\n");
    if (!names.includes(name)) throw new Failure("Unexpected Git setting.");
    const old = settings[name];
    settings[name] = {
      scope,
      origin,
      value: rest.length ? rest.join("\n") : "true",
      overrides: !!old && (old.overrides || old.scope !== scope),
    };
  }
  return settings;
}

export function customSigner(c: Config, format: string) {
  const native = format === "ssh" ? "ssh-keygen" : "gpg";
  const configured =
    c["gpg." + format + ".program"] ??
    (format === "openpgp" ? c["gpg.program"] : undefined);
  if (!configured || configured.value === native) return false;
  const path = Bun.which(native);
  if (!path || !isAbsolute(configured.value)) return true;
  try {
    return realpathSync(configured.value) !== realpathSync(path);
  } catch {
    return true;
  }
}
