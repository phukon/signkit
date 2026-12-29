import { homedir } from "node:os";
import { join, resolve, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  chmodSync,
} from "node:fs";
import { config, customSigner, Failure, run } from "./tools";
import { inventory } from "./keys";
import { doctor } from "./doctor";

export type Profile = { format: string; id: string };
export type Choice = { label: string; value: string; detail?: string };
export type Prompt = { confirm: string; label: string } | { choices: Choice[] };
export type Ask = (prompt: string, options?: Prompt) => Promise<string>;
const root = () => join(homedir(), ".signkit");
function safeDir() {
  const dir = root();
  if (!existsSync(dir)) mkdirSync(dir, { mode: 0o700 });
  const stat = lstatSync(dir);
  if (
    !stat.isDirectory() ||
    (process.platform !== "win32" &&
      (stat.uid !== process.getuid?.() || stat.mode & 0o077))
  )
    throw new Failure("Use a private ~/.signkit directory with mode 0700.");
  return dir;
}
function profilePath(name: string) {
  if (!/^[a-z0-9_-]{1,48}$/i.test(name))
    throw new Failure("Invalid profile name.");
  return join(safeDir(), "profile-" + name + ".json");
}
export function saveProfile(name: string, profile: Profile) {
  writeFileSync(profilePath(name), JSON.stringify(profile), {
    flag: "wx",
    mode: 0o600,
  });
}
export function loadProfile(name: string): Profile {
  const { format, id } = JSON.parse(readFileSync(profilePath(name), "utf8"));
  if (!["openpgp", "ssh"].includes(format) || typeof id !== "string")
    throw new Failure("Invalid profile.");
  return { format, id };
}
export async function selectKey(
  format: string,
  id: string | undefined,
  ask: Ask,
) {
  const keys = await inventory(format);
  const available = keys.filter(
    (k) =>
      !doctor(
        {
          "user.signingkey": {
            value: k.publicKey ? "key::" + k.publicKey : k.fingerprint + "!",
            scope: "",
            origin: "",
            overrides: false,
          },
          "gpg.format": {
            value: format,
            scope: "",
            origin: "",
            overrides: false,
          },
        },
        keys,
      ).some((f) => f.severity === "error"),
  );
  if (!available.length)
    throw new Failure(
      "No usable signing keys found. Generate or import a signing key first.",
    );
  if (!id) {
    const choice = await ask("Choose a signing key", {
      choices: available.map((k) => {
        const role = k.publicKey
          ? k.publicKey.split(" ")[0] + " · SSH agent"
          : k.primary === k.fingerprint
            ? "Primary signing key"
            : "Signing subkey";
        const expiry = k.expires
          ? " · Expires " + new Date(k.expires).toISOString().slice(0, 10)
          : "";
        return {
          value: k.fingerprint,
          label: role + expiry,
          detail: k.emails[0],
        };
      }),
    });
    id = /^[1-9]\d{0,5}$/.test(choice)
      ? available[Number(choice) - 1]?.fingerprint
      : choice;
  }
  const key = available.find((k) => k.fingerprint === id);
  if (!key) throw new Failure("Choose an available signing fingerprint.");
  return {
    format,
    id: key.fingerprint,
    selector: key.publicKey ? "key::" + key.publicKey : key.fingerprint + "!",
  };
}
const hash = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
async function target(dir: string, global: boolean) {
  if (global) {
    const file = process.env.GIT_CONFIG_GLOBAL || join(homedir(), ".gitconfig");
    if (!isAbsolute(file))
      throw new Failure("Use an absolute global config path.");
    return file;
  }
  const path = (
    await run("git", ["rev-parse", "--git-common-dir"], dir)
  ).out.replace(/\r?\n$/, "");
  if (!path || /[\r\n]/.test(path)) throw new Failure("Invalid Git directory.");
  return resolve(dir, path, "config");
}
function snapshot(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (
    !stat ||
    !stat.isFile() ||
    stat.nlink !== 1 ||
    stat.size > 1024 * 1024 ||
    (process.platform !== "win32" && stat.uid !== process.getuid?.())
  )
    throw new Failure(
      "Expected an existing, owned, regular Git configuration file under 1 MiB.",
    );
  return { bytes: readFileSync(path), mode: stat.mode & 0o777 };
}
type Entry = { at: string; before: string; after: string; action: string };
export async function change(
  dir: string,
  global: boolean,
  action: string,
  key: { format: string; id: string; selector: string } | undefined,
  dry: boolean,
  ask: Ask,
) {
  const path = await target(dir, global);
  const original = snapshot(path);
  const before = hash(original.bytes);
  const history = join(root(), hash(path) + ".json");
  const entries: Entry[] = existsSync(history)
    ? JSON.parse(readFileSync(history, "utf8"))
    : [];
  if (action === "history")
    return entries.map(({ at, action, after }) => ({
      at,
      action,
      current: after === before,
    }));
  const last = entries.at(-1);
  if (!key && (!last || last.after !== before))
    throw new Failure(
      "No matching recovery point. Configuration may have changed.",
    );
  if (key && /[\r\n]/.test(key.selector))
    throw new Failure("Invalid signing selector.");
  const preview = key
    ? [
        "gpg.format = " + key.format,
        "user.signingkey → " + key.id,
        "commit.gpgsign = true",
      ]
    : ["Restore configuration before " + last!.at];
  const result = { target: path, preview, applied: false };
  if (dry) return result;
  const c = await config(dir);
  if (
    key &&
    (customSigner(c, key.format) ||
      Object.values(c).some(
        (s) => s.scope === "worktree" || s.scope === "command",
      ))
  )
    throw new Failure(
      "Inspect custom signers and worktree or command overrides before configuring.",
    );
  if (
    (await ask(
      path +
        "\nFull config backup in ~/.signkit (may include credentials).\n" +
        preview.join("\n"),
      {
        confirm: "apply",
        label: key ? "Apply changes" : "Restore configuration",
      },
    )) !== "apply"
  )
    return result;
  safeDir();
  const lock = path + ".lock";
  writeFileSync(lock, original.bytes, { flag: "wx", mode: 0o600 });
  let committed = false;
  try {
    if (key) {
      for (const [name, value] of [
        ["gpg.format", key.format],
        ["user.signingkey", key.selector],
        ["commit.gpgsign", "true"],
      ])
        await run("git", ["config", "--file", lock, name, value], dir);
    } else writeFileSync(lock, Buffer.from(last!.before, "base64"));
    const after = hash(readFileSync(lock));
    if (after === before) return result;
    if (key)
      entries.push({
        at: new Date().toISOString(),
        action,
        before: original.bytes.toString("base64"),
        after,
      });
    else entries.pop();
    const current = snapshot(path);
    if (before !== hash(current.bytes) || current.mode !== original.mode)
      throw new Failure("Concurrent change. Aborted.");
    const temp = history + "." + crypto.randomUUID();
    writeFileSync(temp, JSON.stringify(entries), { flag: "wx", mode: 0o600 });
    chmodSync(lock, original.mode);
    if (key) renameSync(temp, history);
    renameSync(lock, path);
    committed = true;
    if (!key) renameSync(temp, history);
    return { ...result, applied: true };
  } finally {
    if (!committed && existsSync(lock)) unlinkSync(lock);
  }
}
