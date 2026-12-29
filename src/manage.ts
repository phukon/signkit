import { homedir, tmpdir } from "node:os";
import { join, resolve, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  chmodSync,
} from "node:fs";
import {
  type Config,
  config,
  configFields,
  customSigner,
  Failure,
  run,
} from "./tools";
import { inventory } from "./keys";
import type { RunNative } from "./native";
import { configurationView } from "./views";
import { doctor } from "./doctor";

export type Profile = { format: string; id: string };
export type Choice = { label: string; value: string; detail?: string };
export const cancel = Symbol("cancel");
export type Prompt =
  | { view: true }
  | { confirm: string; label: string }
  | { choices: Choice[]; editor?: number; history?: number }
  | { initial: string };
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
type Entry = {
  at: string;
  before: string;
  after: string;
  action: string;
  fields?: string[];
};

function readHistory(path: string) {
  const history = join(root(), hash(path) + ".json");
  const entries: Entry[] = existsSync(history)
    ? JSON.parse(readFileSync(history, "utf8"))
    : [];
  return { history, entries };
}

async function configDiff(old: Buffer, updated: Buffer) {
  const temp = mkdtempSync(join(tmpdir(), "signkit-diff-"));
  try {
    for (const [name, bytes] of [
      ["before", old],
      ["after", updated],
    ] as const)
      writeFileSync(join(temp, name), bytes, { mode: 0o600 });
    const diff = await run(
      "git",
      [
        "diff",
        "--no-index",
        "--no-ext-diff",
        "--no-textconv",
        "--no-color",
        "--unified=0",
        "--",
        "before",
        "after",
      ],
      temp,
      [1],
    );
    const preview = diff.out
      .split("\n")
      .slice(4, -1)
      .map((line) => line.replaceAll("\t", "  "));
    if (!preview.some((line) => line.startsWith("@@")))
      throw new Failure("Cannot preview configuration changes.");
    return preview;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export async function change(
  dir: string,
  global: boolean,
  action: string,
  key: { format: string; id: string; selector: string } | undefined,
  dry: boolean,
  ask: Ask,
  edit?: {
    path: string;
    original: ReturnType<typeof snapshot>;
    bytes: Buffer;
    preview: string[];
    fields?: string[];
  },
) {
  const path = await target(dir, global);
  if (edit && path !== edit.path)
    throw new Failure("Configuration target changed.");
  const original = edit?.original ?? snapshot(path);
  const restoring = !key && !edit;
  const before = hash(original.bytes);
  const { history, entries } = readHistory(path);
  if (action === "history")
    return entries.map(({ at, action, after }) => ({
      at,
      action,
      current: after === before,
    }));
  const last = entries.at(-1);
  if (restoring && (!last || last.after !== before))
    throw new Failure(
      "No matching recovery point. Configuration may have changed.",
    );
  if (key && /[\r\n]/.test(key.selector))
    throw new Failure("Invalid signing selector.");
  const preview = edit
    ? edit.preview
    : key
      ? [
          "gpg.format = " + key.format,
          "user.signingkey → " + key.id,
          "commit.gpgsign = true",
        ]
      : ["Restore configuration before " + last!.at];
  const result = { target: path, preview, applied: false };
  if (dry) return result;
  if (key) {
    const c = await config(dir);
    if (
      customSigner(c, key.format) ||
      Object.values(c).some(
        (s) => s.scope === "worktree" || s.scope === "command",
      )
    )
      throw new Failure(
        "Inspect custom signers and worktree or command overrides before configuring.",
      );
  }
  if (
    (await ask(
      path +
        "\nFull config backup in ~/.signkit (may include credentials).\n" +
        preview.join("\n"),
      {
        confirm: "apply",
        label:
          restoring || action === "restore"
            ? "Restore configuration"
            : "Apply changes",
      },
    )) !== "apply"
  )
    return result;
  safeDir();
  const lock = path + ".lock";
  writeFileSync(lock, original.bytes, { flag: "wx", mode: 0o600 });
  let committed = false;
  try {
    if (edit) {
      writeFileSync(lock, edit.bytes);
      if (action === "restore") await config(dir, lock);
    } else if (key) {
      for (const [name, value] of [
        ["gpg.format", key.format],
        ["user.signingkey", key.selector],
        ["commit.gpgsign", "true"],
      ])
        await run("git", ["config", "--file", lock, name, value], dir);
    } else writeFileSync(lock, Buffer.from(last!.before, "base64"));
    const after = hash(readFileSync(lock));
    if (after === before) return result;
    if (!restoring)
      entries.push({
        at: new Date().toISOString(),
        action,
        fields: edit?.fields,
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
    if (!restoring) renameSync(temp, history);
    renameSync(lock, path);
    committed = true;
    if (restoring) renameSync(temp, history);
    return { ...result, applied: true };
  } finally {
    if (!committed && existsSync(lock)) unlinkSync(lock);
  }
}

export async function editConfig(
  dir: string,
  global: boolean,
  ask: Ask,
  launch: RunNative,
) {
  const temp = mkdtempSync(join(tmpdir(), "signkit-config-"));
  const draft = join(temp, "draft");
  try {
    while (true) {
      const scope = global ? "Global" : "Local";
      const path = await target(dir, global);
      const original = snapshot(path);
      const effective = await config(dir);
      writeFileSync(draft, original.bytes, { mode: 0o600 });
      const baseline = await config(dir, draft);
      let focus = 0;
      while (true) {
        const bytes = snapshot(draft).bytes;
        const dirty = !bytes.equals(original.bytes);
        const settings = dirty ? await config(dir, draft) : baseline;
        const choices: Choice[] = configFields.map(([name, label]) => {
          const own = settings[name];
          const current = effective[name];
          const value = own
            ? (own.value || "(empty)") + "  (" + scope.toLowerCase() + ")"
            : baseline[name]
              ? "Removed"
              : !global && current
                ? current.value + "  (" + current.scope + ")"
                : "Unset";
          return { value: name, label: label.padEnd(17) + value };
        });
        choices.push(
          { value: "save", label: "Review and save" },
          { value: "view", label: "View effective settings" },
          {
            value: "scope",
            label: "Switch to " + (global ? "local" : "global"),
          },
          { value: "advanced", label: "Open draft in Git editor" },
          {
            value: "undo",
            label: "Undo last " + scope.toLowerCase() + " change",
          },
        );
        const name = await ask(
          scope +
            " settings" +
            (dirty ? " · Unsaved changes · Esc discards" : "") +
            "\n" +
            (global
              ? "Global changes affect all repositories. Local values may override them."
              : "Changes affect this repository and its worktrees."),
          { choices, editor: focus },
        );
        try {
          if (name === "view") {
            await ask(
              [
                "Effective settings before edits",
                ...configurationView(effective),
              ].join("\n"),
              { view: true },
            );
            continue;
          }
          if (name === "scope" || name === "undo") {
            if (
              dirty &&
              (await ask("Discard unsaved changes?", {
                confirm: "discard",
                label: "Discard changes",
              })) !== "discard"
            )
              continue;
            if (name === "undo")
              return await change(dir, global, "undo", undefined, false, ask);
            global = !global;
            break;
          }
          if (name === "advanced") {
            if (
              (await ask(
                "Open a private copy in your Git editor? It may contain credentials. Save and exit to return.",
                { confirm: "open", label: "Open editor" },
              )) === "open"
            ) {
              if (
                (await launch(["git", "config", "--file", draft, "--edit"])) !==
                0
              )
                throw new Failure(
                  "Git editor failed. Configuration unchanged.",
                );
            }
            continue;
          }
          if (name === "save") {
            if (!dirty) return { applied: false };
            const preview = await configDiff(original.bytes, bytes);
            return await change(dir, global, "edit", undefined, false, ask, {
              path,
              original,
              bytes,
              preview: [scope + " configuration", ...preview],
              fields: changedFields(baseline, settings),
            });
          }
          const reset = name.startsWith("reset:");
          const field = reset ? name.slice(6) : name;
          focus = configFields.findIndex(([n]) => n === field);
          if (focus < 0) throw new Failure("Unknown configuration field.");
          const own = settings[field]?.value;
          const inherited =
            !global && !baseline[field] ? effective[field]?.value : undefined;
          await editField(dir, draft, field, reset, own, inherited, ask);
        } catch (e) {
          if (e instanceof Failure && name === "user.signingkey") {
            try {
              await ask(e.message, { view: true });
            } catch (back) {
              if (back !== cancel) throw back;
            }
          } else if (e !== cancel) throw e;
        }
      }
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

async function editField(
  dir: string,
  draft: string,
  field: string,
  reset: boolean,
  own: string | undefined,
  inherited: string | undefined,
  ask: Ask,
) {
  const current = own ?? inherited;

  async function set(key: string, value: string) {
    await run("git", ["config", "--file", draft, key, value], dir);
  }
  if (reset) {
    if (own !== undefined)
      await run("git", ["config", "--file", draft, "--unset-all", field], dir);
  } else if (field.endsWith(".gpgsign")) {
    const enabled = /^(yes|on|true|[+-]?0*[1-9]\d*)$/i.test(current ?? "");
    await set(field, enabled ? "false" : "true");
  } else if (field === "gpg.format" || field === "user.signingkey") {
    const format = await ask("Choose signing format", {
      choices: [
        { label: "OpenPGP", value: "openpgp" },
        { label: "SSH", value: "ssh" },
      ],
    });
    if (field === "user.signingkey") {
      const key = await selectKey(format, undefined, ask);
      await set(field, key.selector);
    }
    await set("gpg.format", format);
  } else {
    await set(field, await ask("Edit " + field, { initial: own ?? "" }));
  }
}

function changedFields(before: Config, after: Config) {
  return configFields
    .filter(([name]) => before[name]?.value !== after[name]?.value)
    .map(([name]) => name);
}

function describeEntry(entry: Entry) {
  if (entry.action === "restore") return "Restored configuration";
  if (entry.action === "profile") return "Applied signing profile";
  if (entry.action === "setup") return "Configured commit signing";
  const names = configFields
    .filter(([name]) => entry.fields?.includes(name))
    .map(([, label]) => label);
  return names.length
    ? "Updated " + names.join(", ")
    : "Edited Git configuration";
}

export async function browseHistory(
  dir: string,
  global: boolean,
  ask: Ask,
  dry: boolean,
) {
  const date = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  while (true) {
    const path = await target(dir, global);
    const { entries } = readHistory(path);
    const scope = global ? "Global" : "Local";
    const original = entries.length ? snapshot(path) : undefined;
    const current = original && hash(original.bytes);
    function afterBytes(i: number) {
      const next = entries[i + 1];
      const bytes = next ? Buffer.from(next.before, "base64") : original!.bytes;
      return hash(bytes) === entries[i].after ? bytes : undefined;
    }
    // Older edits stored no field names. Derive them only from a verified pair.
    for (const [i, entry] of entries.entries()) {
      if (entry.action !== "edit" || entry.fields) continue;
      const after = afterBytes(i);
      if (!after) continue;
      const temp = mkdtempSync(join(tmpdir(), "signkit-history-"));
      const file = join(temp, "config");
      try {
        writeFileSync(file, Buffer.from(entry.before, "base64"), {
          mode: 0o600,
        });
        const previous = await config(dir, file);
        writeFileSync(file, after);
        entry.fields = changedFields(previous, await config(dir, file));
      } finally {
        rmSync(temp, { recursive: true, force: true });
      }
    }
    const choices = entries
      .map((entry, i) => ({
        value: String(i),
        label:
          date.format(new Date(entry.at)) +
          "  " +
          describeEntry(entry) +
          (i === entries.length - 1 && current === entry.after
            ? "  (current)"
            : ""),
      }))
      .reverse();
    if (!choices.length)
      choices.push({
        value: "scope",
        label: "Switch to " + (global ? "local" : "global"),
      });
    let focus = 0;
    while (true) {
      const selection = await ask(
        scope +
          " history · " +
          (entries.length ? "Newest first" : "No changes."),
        { choices, history: focus },
      );
      if (selection === "scope") {
        global = !global;
        break;
      }
      const restore = selection.startsWith("restore:");
      const i = Number(restore ? selection.slice(8) : selection);
      focus = entries.length - 1 - i;
      const entry = entries[i];
      const before = Buffer.from(entry.before, "base64");
      const title =
        date.format(new Date(entry.at)) + " · " + describeEntry(entry);
      try {
        if (!restore) {
          const after = afterBytes(i);
          const diff = after
            ? await configDiff(before, after)
            : ["Diff unavailable. Configuration changed outside Signkit."];
          await ask([title, "− Before / + After", ...diff].join("\n"), {
            view: true,
          });
          continue;
        }
        if (dry) throw new Failure("Restore is unavailable in dry-run mode.");
        // A gap means restoring this snapshot could erase edits outside Signkit.
        let expected = current;
        for (let j = entries.length - 1; j >= i; j--) {
          if (entries[j].after !== expected)
            throw new Failure(
              "Restore blocked. Configuration changed outside Signkit.",
            );
          expected = hash(Buffer.from(entries[j].before, "base64"));
        }
        if (before.equals(original!.bytes))
          throw new Failure(
            "This version already matches the current configuration.",
          );
        if (before.length > 1024 * 1024)
          throw new Failure(
            "Recovery file exceeds the configuration size limit.",
          );
        const diff = await configDiff(original!.bytes, before);
        return await change(dir, global, "restore", undefined, false, ask, {
          path,
          original: original!,
          bytes: before,
          preview: [
            scope + " · Restore the full file to before",
            title,
            "− Current / + Restored",
            ...diff,
          ],
        });
      } catch (e) {
        if (e !== cancel) throw e;
      }
    }
  }
}
