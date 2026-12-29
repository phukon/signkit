import { configurationView, openPgpView } from "./views";
import type { RunNative } from "./native";
import { type Ask, type Prompt, browseHistory, change, editConfig, loadProfile, saveProfile, selectKey } from "./manage";
import { inventory } from "./keys";
import { doctor, formatOf } from "./doctor";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { homedir } from "node:os";
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { version } from "../package.json";

import { config, directory, Failure } from "./tools";

const help = `Signkit ${version} · Git signing toolkit

  signkit doctor                 Check effective signing settings and key metadata
  signkit config [--origins]     Explain configuration precedence
  signkit keys list              List fingerprints and capabilities
  signkit keys generate | import FILE   Interactive native key management
  signkit keys inspect ID        Inspect one fingerprint
  signkit setup [ID]             Preview and configure an existing signing key
  signkit profile create NAME [ID]  Save a fingerprint and format
  signkit profile list | use NAME   List or apply a profile
  signkit history | undo         Inspect or restore the last configuration
  signkit verify                 Sign and check a disposable test commit
  signkit report                 Print a sanitized JSON report

Options: --repo PATH  --format openpgp|ssh (keys, setup, profile create)  --json  --no-color
         --dry-run  --global  --help  --version
Exit: 0 completed, 1 error findings, 2 usage, 3 inspection failed.
Only verify creates a signature. A successful check does not prove signing works.`;
const args = process.argv.slice(2);
let json = args.includes("--json") || args[0] === "report";
const clean = (s: string) =>
  s.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, "?");
function printOutput(data: object, lines: string[], code = 0) {
  console.log(
    json
      ? JSON.stringify({ schemaVersion: 1, ...data })
      : lines.map(clean).join("\n"),
  );
  return code;
}
function usage(): never {
  throw new TypeError("Invalid arguments. Run signkit --help.");
}
async function main() {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      global: { type: "boolean" },
      "dry-run": { type: "boolean" },
      repo: { type: "string" },
      format: { type: "string" },
      origins: { type: "boolean" },
      json: { type: "boolean" },
      "no-color": { type: "boolean" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });
  if (positionals[0] === "report") json = true;
  if (values.help || values.version)
    return printOutput(
      values.help ? { help } : { version },
      (values.help ? help : version).split("\n"),
    );
  if (positionals.length) return execute(positionals, values);
  if (json || !process.stdin.isTTY || !process.stdout.isTTY)
    return printOutput({ help }, help.split("\n"));

  const { menu } = await import("./menu");
  return menu(
    "Signkit " + version,
    clean(values.repo ?? process.cwd()),
    !values["no-color"] && process.env.NO_COLOR === undefined,
    help,
    askLine,
    async (command, format, ask, display, launch) => {
      try {
        if (
          values["dry-run"] &&
          ((command[0] === "keys" && ["import", "generate"].includes(command[1])) ||
            command[1] === "create" ||
            command[0] === "verify")
        )
          throw new Failure("This action is unavailable in dry-run mode.");
        const writesConfig = ["setup", "undo", "config","history"].includes(command[0]) || command[1] === "use";
        return await execute(
          command,
          {
            repo: values.repo,
            format,
            global: writesConfig && values.global,
            "dry-run": writesConfig && values["dry-run"],
          },
          ask,
          (data, lines, code = 0) => {
            display(lines.map(clean), data);
            return code;
          },
          true,
          launch,
        );
      } catch (e) {
        if (typeof e === "symbol") throw e;
        const { error, code } = describeError(e);
        display([clean(error)]);
        return code;
      }
    },
  );

  async function askLine(prompt: string, options?: Prompt) {
    if (options && "confirm" in options) prompt += "\nType " + options.confirm + " to continue: ";
    if (options && "choices" in options)
      prompt =
        options.choices.map((c, i) => i + 1 + "  " + c.value).join("\n") +
        "\nSelect a number or enter a fingerprint: ";
    if (json || !process.stdin.isTTY || !process.stdout.isTTY)
      throw new Failure("Interactive terminal required. Use --dry-run for previews.");
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      return (await rl.question(prompt)).trim();
    } finally {
      rl.close();
    }
  }
  async function execute(p:string[],v:typeof values,read:Ask=askLine,output=printOutput, interactive=false, launch?: RunNative){
    const ask: Ask = (prompt, options) => {
      if (options && "choices" in options)
        options = {...options, choices: options.choices.map(c => ({
          ...c, label: clean(c.label), detail: c.detail && clean(c.detail)
        }))};
      if (options && "initial" in options) options = {initial: clean(options.initial)};
      return read(prompt.split("\n").map(clean).join("\n"), options);
    };
    const [cmd, action, id] = p;
    const apply =
    cmd === "setup" ||
    cmd === "undo" ||
    (cmd === "profile" && action === "use");
  if (
    (v.global && !apply && cmd !== "history" && !(interactive && cmd==="config")) ||
    (v["dry-run"] && !apply && !(interactive && ["config","history"].includes(cmd))) ||
    (v.origins && cmd !== "config")
  )
    usage();
  if (
    v.format !== undefined &&
    (!["openpgp", "ssh"].includes(v.format) ||
      !(
        cmd === "keys" ||
        cmd === "setup" ||
        (cmd === "profile" && action === "create")
      ))
  )
    usage();
  if (cmd === "profile" && action === "list" && p.length === 2) {
    const profiles = (
      readdirSync(join(homedir()), { withFileTypes: true }).some(
        (e) => e.name === ".signkit" && e.isDirectory(),
      )
        ? readdirSync(join(homedir(), ".signkit"))
        : []
    )
      .filter((n) => /^profile-[a-z0-9_-]+\.json$/i.test(n))
      .map((n) => n.slice(8, -5));
    return output({ profiles }, profiles.length ? profiles : ["No profiles."]);
  }
  if (cmd === "profile" && action === "create" && id && p.length <= 4) {
    const key = await selectKey(v.format ?? "openpgp", p[3], ask);
    if (
      (await ask("Save " + key.id + " as " + id + "?", {confirm:"save",label:"Save profile"})) !== "save"
    )
      return 0;
    saveProfile(id, { format: key.format, id: key.id });
    return output({ saved: true }, ["Profile saved."]);
  }
  if (cmd === "verify" && p.length === 1) {
    const { verify } = await import("./verify");
    const r = await verify(directory(v.repo ?? "."), ask);
    return output(
      r,
      ["Signed: " + r.signed, "Verified: " + r.verified],
      r.verified ? 0 : 1,
    );
  }
  if (apply || cmd === "history") {
    if (
      cmd === "profile"
        ? p.length !== 3
        : cmd === "setup"
          ? p.length > 2
          : p.length !== 1
    )
      usage();
    const dir = directory(v.repo ?? ".");
    if (cmd==="history" && launch) {
      const result=await browseHistory(dir,!!v.global,ask,!!v["dry-run"]);
      return output({},[!Array.isArray(result)&&result.applied?"Configuration restored. Use Undo in the same scope to reverse it.":"No changes."]);
    }
    const profile =
      cmd === "profile"
        ? loadProfile(id)
        : { format: v.format ?? "openpgp", id: action };
    const key =
      cmd === "setup" || cmd === "profile"
        ? await selectKey(profile.format, profile.id, ask)
        : undefined;
    const r = await change(dir, !!v.global, cmd, key, !!v["dry-run"], ask);
    if (Array.isArray(r))
      return output(
        { history: r },
        r.length
          ? r.map(
              (e) => e.at + " " + e.action + (e.current ? " (current)" : ""),
            )
          : ["No changes."],
      );
    return output(r, [
      r.target,
      ...r.preview,
      r.applied ? "Applied." : "No changes.",
    ]);
  }
  if (
    (v.origins && cmd !== "config") ||
    (v.format !== undefined && cmd !== "keys")
  )
    usage();
  if (cmd === "keys") {
    if (action === "import" || action === "generate") {
      if (p.length !== (action === "import" ? 3 : 2)) usage();
      const { nativeKey } = await import("./native");
      if (await nativeKey(action, v.format ?? "openpgp", id, ask, launch)) {
        if (interactive) {
          const lines = [action === "generate" ? "Key generated." : "Key imported."];
          if (v.format === "ssh" && action === "generate")
            lines.push("Use Import key to load the new private key into your SSH agent.");
          lines.push("Use Setup to configure signing with an available key.");
          return output({}, lines);
        }
      }
      return 0;
    }
    if (
      !(
        (action === "list" && p.length === 2) ||
        (action === "inspect" && id && p.length === 3)
      )
    )
      usage();
    const format = v.format ?? "openpgp";
    if (!["openpgp", "ssh"].includes(format)) usage();
    const inventoryKeys = await inventory(format);
    if (interactive && format === "openpgp" && inventoryKeys.length) {
      const git = await config(directory(v.repo ?? ".")).catch(() => undefined);
      return output({}, openPgpView(inventoryKeys, git));
    }
    const keys = inventoryKeys
      .filter((k) => !id || k.fingerprint === id)
      .map(({ emails, publicKey, capabilities, ...k }) => k);
    if (id && !keys.length) throw new Failure("Fingerprint unavailable.");
    return output(
      { format, keys },
      keys.length
        ? keys.map((k) =>
            [
              k.fingerprint,
              k.signing ? "sign" : "no signing",
              k.available ? "present" : "unavailable",
              k.revoked ? "revoked" : "",
              k.disabled ? "disabled" : "",
              k.expires ? "expires " + new Date(k.expires).toISOString() : "",
            ]
              .filter(Boolean)
              .join("  "),
          )
        : ["No keys found."],
    );
  }
  if (p.length !== 1 || !["config", "doctor", "report"].includes(cmd)) usage();
  const dir = directory(v.repo ?? ".");
  if (cmd === "config" && launch && !v["dry-run"]) {
    const result = await editConfig(dir, !!v.global, ask, launch);
    return output({}, [!Array.isArray(result) && result.applied ? "Applied." : "No changes."]);
  }
  const c = await config(dir);
  const format = formatOf(c);
  if (cmd === "config") {
    if (interactive && Object.keys(c).length) return output({}, configurationView(c));
    const settings = Object.entries(c).map(([name, s]) => ({
      name,
      scope: s.scope,
      overrides: s.overrides,
      value: ["commit.gpgsign", "gpg.format"].includes(name)
        ? s.value
        : "[configured]",
      ...(v.origins ? { origin: s.origin } : {}),
    }));
    return output(
      { settings },
      settings.length
        ? settings.map(
            (s) =>
              s.name +
              " = " +
              s.value +
              " (" +
              s.scope +
              (s.overrides ? ", override" : "") +
              ")" +
              (s.origin ? " " + s.origin : ""),
          )
        : ["No explicit signing settings."],
    );
  }
  let keys, failure;
  if (["ssh", "openpgp"].includes(format) && c["user.signingkey"]) {
    try {
      keys = await inventory(format);
    } catch (e) {
      if (!(e instanceof Failure)) throw e;
      failure = e.message;
    }
  }
  const findings = doctor(c, keys);
  if (failure)
    findings.push({
      code: "INVENTORY_UNAVAILABLE",
      severity: "error",
      message: failure,
    });
  const scope = c["user.signingkey"]?.scope ?? "implicit";
  const kind = ["openpgp", "ssh"].includes(format) ? format : "unsupported";
  return output(
    { format: kind, scope, findings },
    [
      "Signkit Doctor · " + kind + " · key source: " + scope,
      ...findings.map((f) => f.severity + "  " + f.code + "  " + f.message),
      findings.length
        ? "Metadata inspection only."
        : "No metadata issues detected. Signing was not tested.",
    ],
    failure ? 3 : findings.some((f) => f.severity === "error") ? 1 : 0,
  );
  }
}
function describeError(e:unknown) {
    const usageError =
      e instanceof TypeError &&
      (String("code" in e ? e.code : "").startsWith("ERR_PARSE_ARGS") ||
        e.message.startsWith("Invalid arguments"));
    const error =
      e instanceof Failure
        ? e.message
        : e instanceof Error && "code" in e && e.code === "EEXIST"
          ? "Lock or profile already exists. No overwrite attempted."
          : usageError
            ? "Invalid arguments. Run signkit --help."
            : "Inspection failed.";
  return {error,code:usageError?2:3};
}
main().then(code => process.exitCode=code).catch(e=>{
    const {error,code}=describeError(e);
    if (json) console.log(JSON.stringify({ schemaVersion: 1, error }));
    else console.error(error);
    process.exitCode = code;
  });
