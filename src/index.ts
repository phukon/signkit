import { change, loadProfile, saveProfile, selectKey } from "./manage";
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
function output(data: object, lines: string[], code = 0) {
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
  const { values: v, positionals: p } = parseArgs({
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
  if (p[0] === "report") json = true;
  if (v.help || v.version)
    return output(
      v.help ? { help } : { version },
      (v.help ? help : version).split("\n"),
    );

  if (!p.length) {
    if (json || !process.stdin.isTTY || !process.stdout.isTTY)
      return output({ help }, help.split("\n"));
    const { menu } = await import("./menu");
    const choice =
      process.env.TERM === "dumb"
        ? await ask(
            "1 Doctor  2 Configuration  3 OpenPGP  4 SSH  5 Setup OpenPGP  6 Setup SSH  7 Undo  8 Verify  q Quit: ",
          )
        : await menu(
            "Signkit " + version,
            !v["no-color"] && process.env.NO_COLOR === undefined,
          );
    if (choice === "?") return output({ help }, help.split("\n"));
    if (choice === "q" || !choice) return 0;
    if (choice === "1") p.push("doctor");
    else if (choice === "2") p.push("config");
    else if (["3", "4"].includes(choice)) {
      p.push("keys", "list");
      v.format = choice === "3" ? "openpgp" : "ssh";
    } else if (choice === "5" || choice === "6") {
      p.push("setup");
      v.format = choice === "5" ? "openpgp" : "ssh";
    } else if (choice === "7") p.push("undo");
    else if (choice === "8") p.push("verify");
    else usage();
  }
  const [cmd, action, id] = p;
  async function ask(prompt: string) {
    if (json || !process.stdin.isTTY || !process.stdout.isTTY)
      throw new Failure(
        "Interactive terminal required. Use --dry-run for previews.",
      );
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      return (
        await rl.question(prompt.split("\n").map(clean).join("\n"))
      ).trim();
    } finally {
      rl.close();
    }
  }
  const apply =
    cmd === "setup" ||
    cmd === "undo" ||
    (cmd === "profile" && action === "use");
  if (
    (v.global && !apply && cmd !== "history") ||
    (v["dry-run"] && !apply) ||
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
      (await ask("Save " + key.id + " as " + id + "? Type save: ")) !== "save"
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
      await nativeKey(action, v.format ?? "openpgp", id, ask);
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
    const keys = (await inventory(format))
      .filter((k) => !id || k.fingerprint === id)
      .map(({ emails, publicKey, ...k }) => k);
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
  const c = await config(directory(v.repo ?? "."));
  const format = formatOf(c);
  if (cmd === "config") {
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
main()
  .then((code) => (process.exitCode = code))
  .catch((e) => {
    const usageError =
      e instanceof TypeError &&
      (String("code" in e ? e.code : "").startsWith("ERR_PARSE_ARGS") ||
        e.message.startsWith("Invalid arguments"));
    const error =
      e instanceof Failure
        ? e.message
        : e?.code === "EEXIST"
          ? "Lock or profile already exists. No overwrite attempted."
          : usageError
            ? "Invalid arguments. Run signkit --help."
            : "Inspection failed.";
    if (json) console.log(JSON.stringify({ schemaVersion: 1, error }));
    else console.error(error);
    process.exitCode = usageError ? 2 : 3;
  });
