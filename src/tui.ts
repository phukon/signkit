import { on } from "node:events";
import { createInterface, emitKeypressEvents, type Key } from "node:readline";
import { stdin, stdout } from "node:process";
import { doctor } from "./core/doctor";
import { load, reset, saveConfig, saveKeys, spare } from "./sandbox";

const interactive = stdin.isTTY && stdout.isTTY && process.env.TERM !== "dumb";
const title = "Signkit";
const actions = [
  ["Doctor", "Check signing configuration"],
  ["Start", "Choose a key and enable signing"],
  ["Import Key", "Add the demo spare"],
  ["Reset", "Restore the original fixtures"],
  ["Quit", "Leave the playground"],
];
const fileError = ["Cannot use demo files.", "Check .sandbox links and access."];
let demo: ReturnType<typeof load> | undefined;
let page: "home" | "keys" | "reset" = "home";
let focus = 0;
let message = ["Run Doctor to check your setup."];
let warning = false;

function home(lines: string[], next = 0, warn = false) {
  page = "home";
  focus = next;
  message = lines;
  warning = warn;
  try {
    demo = load();
  } catch {
    demo = undefined;
    message = fileError;
    warning = true;
  }
}

function options() {
  if (page === "home") return actions;
  if (page === "reset") return [["Cancel", "Keep current settings"], ["Reset", "Replace both demo files"]];
  const keys = demo!.keys.map(key => [
    key.keyId,
    "expires " + key.expiresAt + (key.keyId === demo!.config.signingKey ? "  • active" : ""),
  ]);
  return [...keys, ["Cancel", "Keep current settings"]];
}

function select(index: number) {
  try {
    if (page === "home" && index === 3 && stdin.isTTY) {
      page = "reset";
      focus = 0;
      return;
    }
    if (page === "reset" || (page === "home" && index === 3)) {
      if (page === "reset" && index !== 1) return home(["No changes saved."]);
      reset();
      return home(["Demo files restored."]);
    }
    if (page === "keys") {
      const key = demo!.keys[index];
      if (!key) return home(["No changes saved."]);
      saveConfig({ ...demo!.config, signing: true, signingKey: key.keyId });
      return home(["Saved. Run Doctor to verify."]);
    }
    const { config, keys } = load();
    if (index === 0) {
      const issues = doctor(config, keys);
      home(issues.length ? issues : ["No issues detected."], 0, !!issues.length);
    } else if (index === 1) {
      demo = { config, keys };
      page = "keys";
      focus = 0;
    } else if (index === 2) {
      const exists = keys.some(key => key.keyId === spare.keyId);
      if (!exists) saveKeys([...keys, spare]);
      home([exists ? "Spare already available." : "Spare imported. Open Start."], 1);
    }
  } catch {
    home(fileError, 0, true);
  }
}

function paint(code: string, text: string) {
  return process.env.NO_COLOR !== undefined ? text : `\x1b[${code}m${text}\x1b[0m`;
}

function tooSmall() {
  return stdout.columns < 38 || stdout.rows < 12;
}

function draw() {
  if (tooSmall()) {
    stdout.write("\x1b[H\x1b[2JResize to 38 × 12 or press q.");
    return;
  }
  const width = Math.min(68, stdout.columns - 2);
  const compact = width < 64;
  const rule = paint("2", "─".repeat(width));
  const accent = (s: string) => paint("1;36", s);
  const menu = options();
  const active = demo?.keys.find(key => key.keyId === demo?.config.signingKey);
  const heading = page === "home" ? "Actions" : page === "keys" ? "Choose a signing key" : "Reset sandbox?";
  const status = demo?.config.signing ? paint("1;32", "ON") : paint("1;33", "OFF");
  const summary = demo ? `Signing ${status}  ·  ${active?.keyId.slice(0, 20) ?? "Key missing"}` : "Sandbox unavailable";
  const lines = [
    accent("◆ " + title) + paint("2", compact ? "  /  Sandbox" : "  /  Git commit signing") +
      (compact ? "" : "Synthetic sandbox".padStart(width - 32)),
    rule,
    summary + (compact || !demo ? "" : `  ·  ${demo.keys.length} available`),
    "",
    accent(heading),
  ];
  const size = Math.min(menu.length, stdout.rows - 11);
  const first = Math.max(0, focus - size + 1);
  menu.slice(first, first + size).forEach(([label, hint], offset) => {
    const i = offset + first;
    const shortcut = page === "home" && i === 4 ? "q" : String(i + 1);
    const row = ` ${focus === i ? "›" : " "} ${shortcut}  ${label.padEnd(page === "keys" ? 23 : 15)}${compact ? "" : hint}`;
    lines.push(focus === i ? paint("1;30;46", row.padEnd(width).slice(0, width)) : row.slice(0, width));
  });
  let notes = message;
  if (page === "reset") notes = ["Restore original settings?", "Imported keys will be removed."];
  if (page === "keys") {
    const saving = focus < demo!.keys.length;
    notes = [saving ? "Enter saves and enables signing." : "Return without saving."];
    if (compact && saving) notes.unshift(menu[focus][1]);
  }
  const color = page === "reset" || (page === "home" && warning) ? "33" : "36";
  const controls = compact ? "↑↓ Move  ↵ Select  Esc Back  q Quit"
    : "↑ ↓  Move     #  Jump     Enter  Select     Esc  Back     q  Quit";
  lines.push("", ...notes.map(line => paint(color, "│ ") + line));
  while (lines.length < Math.min(13, stdout.rows - 3)) lines.push("");
  lines.push(rule, controls);
  const margin = " ".repeat(Math.max(0, Math.floor((stdout.columns - width) / 2)));
  const top = Math.max(0, Math.floor((stdout.rows - lines.length) / 2));
  stdout.write("\x1b[H\x1b[2J" + "\n".repeat(top) + lines.map(line => margin + line).join("\n"));
}

async function navigate() {
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdout.write("\x1b[?1049h\x1b[?25l");
  stdout.on("resize", draw);
  try {
    draw();
    for await (const [, key] of on(stdin, "keypress")) {
      const { name, ctrl }: Key = key;
      if (name === "q" || (ctrl && (name === "c" || name === "d"))) break;
      const count = options().length;
      if (tooSmall()) continue;
      if (name === "escape" && page !== "home") home(["No changes saved."]);
      else if (name === "up" || name === "k") focus = (focus + count - 1) % count;
      else if (name === "down" || name === "j") focus = (focus + 1) % count;
      else if (Number(name) >= 1 && Number(name) <= count) focus = Number(name) - 1;
      else if (name === "return" || name === "enter") {
        if (page === "home" && focus === 4) break;
        select(focus);
      }
      draw();
    }
  } finally {
    stdout.off("resize", draw);
    stdout.write("\x1b[?25h\x1b[?1049l");
    stdin.setRawMode(false);
    stdin.pause();
  }
}

async function plain() {
  const terminal = createInterface({ input: stdin, crlfDelay: Infinity });
  const lines = terminal[Symbol.asyncIterator]();
  console.log(title + " · Git commit signing playground · synthetic data only");
  while (true) {
    if (page === "home") console.log(message.join("\n"));
    if (page === "keys") console.log("Choose a key to enable signing (Enter cancels):");
    if (page === "reset") console.log("Restore settings and remove imported keys?");
    options().forEach(([label, hint], i) => console.log(i + 1, label, hint));
    stdout.write("> ");
    const answer = (await lines.next()).value?.trim();
    if (answer == null || answer === "q" || (page === "home" && answer === "5")) break;
    if (page === "home" && !/^[1-4]$/.test(answer)) console.log("Choose 1–4 or q.");
    else select(/^[1-9]\d*$/.test(answer) ? Number(answer) - 1 : -1);
  }
  terminal.close();
}

home(message);
if (interactive) await navigate();
else await plain();
