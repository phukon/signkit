import { on } from "node:events";
import { emitKeypressEvents, type Key } from "node:readline";
import { stdin, stdout } from "node:process";
import { cancel, type Ask, type Choice } from "./manage";
import type { Finding } from "./doctor";
import { runNative, type RunNative } from "./native";

const actions = [
  ["Doctor", "Check signing health", ["doctor"]],
  ["Configuration", "Edit identity and signing settings", ["config"]],
  ["OpenPGP keys", "List available signing keys", ["keys", "list"], "openpgp"],
  ["SSH keys", "List identities in the agent", ["keys", "list"], "ssh"],
  ["Setup OpenPGP", "Choose a key and review changes", ["setup"], "openpgp"],
  ["Setup SSH", "Choose an agent identity", ["setup"], "ssh"],
  ["Undo", "Review the last recovery point", ["undo"]],
  ["Verify", "Sign a temporary test commit", ["verify"]],
  ["History", "View saved configuration changes", ["history"]],
  ["Profiles", "Save or switch signing identities", ["profile", "list"]],
  ["Generate key", "Create a key with native tools", ["keys", "generate"]],
  ["Import key", "Import OpenPGP or load an SSH key", ["keys", "import"]],
] as const;
type Action = (typeof actions)[number][0];
const shortcuts = "123456789pgi";
type Report = { format: string; scope: string; findings: Finding[] };
type Run = (
  command: string[],
  format: string | undefined,
  ask: Ask,
  display: (lines: string[], data?: object) => void,
  launch?: RunNative,
) => Promise<number>;

function wrap(line: string, width: number) {
  const rows: string[] = [];
  let row = "",
    size = 0;
  for (const char of line) {
    const n = Bun.stringWidth(char);
    if (size + n > width) {
      rows.push(row);
      row = "";
      size = 0;
    }
    row += char;
    size += n;
  }
  return [...rows, row];
}

export async function menu(
  title: string,
  directory: string,
  color: boolean,
  help: string,
  askLine: Ask,
  run: Run,
) {
  if (process.env.TERM === "dumb") {
    while (true) {
      console.log(
        actions
          .slice(0, 9)
          .map(([name], i) => i + 1 + " " + name)
          .join("\n"),
      );
      const choice = await askLine("Choose 1–9, ? for help or q to quit: ");
      if (!choice || choice === "q") return 0;
      if (choice === "?") console.log(help);
      const action = /^[1-9]$/.test(choice) ? actions[Number(choice) - 1] : undefined;
      if (action)
        await run([...action[2]], action[3], askLine, (lines) => console.log(lines.join("\n")));
    }
  }
  const paint = (code: string, text: string) => (color ? "\x1b[" + code + "m" + text + "\x1b[0m" : text);
  let focus = 0,
    scroll = 0,
    limit = 0,
    heading = "",
    status = "",
    answer = "";
  let lines: string[] = [],
    health = "Checking signing settings…";
  let options: Choice[] = [],
    selected = 0,
    confirmation = false;
  let report: Report | undefined;
  function dashboard(data?: object) {
    report = data && "findings" in data ? (data as Report) : undefined;
    if (!report) {
      health = "Inspection unavailable · Open Doctor";
      return;
    }
    const { findings, format, scope } = report;
    const state = findings.some((f) => f.code === "SIGNING_DISABLED")
      ? "Off"
      : findings.some((f) => f.code === "INVALID_SETTING")
        ? "Invalid"
        : "On";
    const errors = findings.filter((f) => f.severity === "error").length;
    const warnings = findings.filter((f) => f.severity === "warning").length;
    const summary = [
      errors && errors + (errors === 1 ? " error" : " errors"),
      warnings && warnings + (warnings === 1 ? " warning" : " warnings"),
    ]
      .filter(Boolean)
      .join(", ");
    const kind = format === "openpgp" ? "OpenPGP" : format === "ssh" ? "SSH" : "Unsupported";
    health = ["Signing " + state, kind, scope, summary || "Metadata OK"].join(" · ");
  }
  let page: "home" | "busy" | "prompt" | "choice" | "result" = "home";
  const small = () => stdout.rows < 14 || stdout.columns < 36;
  function draw() {
    const clear = "\x1b[H\x1b[2J";
    if (small()) {
      stdout.write(clear + "Resize to 36 × 14 or q");
      return;
    }
    const width = Math.min(92, stdout.columns - 2);
    const margin = " ".repeat(Math.floor((stdout.columns - width) / 2));
    const rule = paint("2", "─".repeat(width));
    const home = page === "home";
    const path = wrap(directory, width - 4).at(-1)!;
    const rows = [
      paint("1;36", "◆ " + title) + paint("2", "  /  Git signing"),
      paint("2", (directory === path ? "" : "…/") + path),
      rule,
    ];
    const height = Math.min(home ? 16 : 20, stdout.rows - 6);
    if (home) {
      const summary = wrap(health, width);
      rows.push(...summary.map((line) => paint("36", line)), "");
      const count = height - summary.length - 1;
      const first = Math.max(0, focus - count + 1);
      actions.slice(first, first + count).forEach(([label, hint], i) => {
        const n = i + first;
        const text = (n === focus ? " › " : "   ") + shortcuts[n] + "  " + label.padEnd(18);
        const row = text + (width >= 24 + hint.length ? hint : "");
        rows.push(n === focus ? paint("1;30;46", row.padEnd(width)) : row);
      });
    } else {
      rows.push(paint("1;36", heading) + "  " + paint(status === "Error" ? "31" : "2", status));
      const body = lines.flatMap((line) => wrap(line, width));
      const confirm = page === "choice" && confirmation;
      const available = height - (confirm ? 3 : page === "prompt" ? 2 : 1);
      if (page === "choice" && !confirm) {
        const start = body.length;
        const entries = options.map((o, i) => {
          const text = [o.label, o.detail].filter(Boolean).join(" · ");
          return wrap(text, width - 3).map((line, j) => (i === selected && !j ? " › " : "   ") + line);
        });
        const top = start + entries.slice(0, selected).flat().length;
        const end = top + entries[selected].length;
        body.push(...entries.flat());
        if (scroll < 0 || end > scroll + available) scroll = Math.max(0, end - available);
        if (scroll > top) scroll = top;
      }
      limit = Math.max(0, body.length - available);
      scroll = Math.min(limit, Math.max(0, scroll));
      rows.push(
        ...body.slice(scroll, scroll + available).map((line) => {
          if (heading === "History" && line.startsWith("+")) return paint("32", line);
          if (heading === "History" && line.startsWith("-")) return paint("31", line);
          if (line.startsWith(" › ")) return paint("1;30;46", line.padEnd(width));
          if (
            heading === "OpenPGP keys" &&
            /^(Primary key|    (Signing|Other|Encryption|Authentication) subkey)/.test(line)
          )
            return paint("1;36", line);
          if (heading === "Configuration" && line.length > 17 && page === "result")
            return paint("36", line.slice(0, 17)) + line.slice(17);
          if (/^ *(error  |Expired|Revoked|Disabled)/.test(line)) return paint("31", line);
          if (/^ *(warning  |Private key unavailable)/.test(line)) return paint("33", line);
          if (line.trimStart().startsWith("Available for signing")) return paint("32", line);
          return line;
        }),
      );
      if (confirm) {
        if (scroll < limit) selected = 0;
        options.forEach((o, i) =>
          rows.push(
            i === selected ? paint("1;30;46", (" › " + o.label).padEnd(width)) : "   " + o.label,
          ),
        );
      }
      if (page === "prompt") rows.push(paint("36", "› " + wrap(answer, width - 3).at(-1) + "▏"));
    }
    while (rows.length < height + 3) rows.push("");
    let controls = "↑↓ Scroll  Enter/Esc Back  q Quit";
    if (home)
      controls =
        width >= 56
          ? "↑↓ Move   1–9 p g i Jump   Enter Select   ? Help   q Quit"
          : "↑↓ Move  Enter  ? Help  q Quit";
    else if (page === "choice" && browsing)
      controls =
        width >= 56
          ? "↑↓ Move  Enter Inspect  r Restore before  s Scope  Esc Back"
          : "Enter Inspect  r Restore  s Scope";
    else if (page === "choice" && editing)
      controls =
        width >= 59
          ? "↑↓ Enter Edit  r Reset  s Scope  v View  w Save  Esc Back"
          : "Enter Edit  r Reset  s Scope w Save";
    else if (page === "choice")
      controls =
        confirmation && limit
          ? "↑↓ Review/choose  Enter  Esc Back"
          : "↑↓ Choose  Enter Select  Esc Back";
    else if (page === "busy") controls = "Working…";
    else if (page === "prompt") controls = "Enter Submit  ^U Clear  Esc Back";
    else if (heading === "Doctor" && report) controls = "f Next steps  ↑↓ Scroll  Esc Back";
    rows.push(rule, controls.slice(0, width));
    const top = Math.max(0, Math.floor((stdout.rows - rows.length) / 2));
    stdout.write(clear + "\n".repeat(top) + rows.map((row) => margin + row).join("\n"));
  }

  emitKeypressEvents(stdin);
  let keys = on(stdin, "keypress");
  function discardPending() {
    keys.return?.();
    keys = on(stdin, "keypress");
  }
  const quit = Symbol();
  async function next() {
    while (true) {
      const event = await keys.next();
      if (event.done) throw quit;
      const [char, key] = event.value as [string, Key];
      if (key.ctrl && (key.name === "c" || key.name === "d")) throw quit;
      if (key.name === "escape") throw cancel;
      if (small()) {
        if (key.name === "q") throw quit;
        continue;
      }
      if (page !== "home" && page !== "choice" && (key.name === "up" || key.name === "down")) {
        scroll += key.name === "up" ? -1 : 1;
        draw();
        continue;
      }
      return { char, name: key.name };
    }
  }
  let editing = false,
    browsing = false;
  async function choose(prompt: string, items: Choice[], editor?: number, history?: number) {
    editing = editor !== undefined;
    browsing = history !== undefined;
    discardPending();
    page = "choice";
    status = editing || browsing ? prompt.split(" ")[0] : "";
    lines = prompt.split("\n");
    options = items;
    confirmation = items[0].value === "";
    selected = editor ?? history ?? 0;
    scroll = 0;
    while (true) {
      draw();
      const { name } = await next();
      if (browsing) {
        if (name === "q") throw quit;
        if (name === "s") return "scope";
        if (name === "r" && items[selected].value !== "scope") return "restore:" + items[selected].value;
      }
      if (editing) {
        if (name === "s") return "scope";
        if (name === "v") return "view";
        if (name === "w") return "save";
        if (name === "r" && items[selected].value.includes(".")) return "reset:" + items[selected].value;
      }
      if (name === "return" || name === "enter") {
        const value = items[selected].value;
        if (!value) throw cancel;
        page = "busy";
        lines = [];
        draw();
        return value;
      }
      if (name === "down" || name === "up") {
        if (confirmation) {
          if (name === "down" && scroll < limit) scroll++;
          else if (name === "up" && selected === 0 && scroll > 0) scroll--;
          else selected = name === "down" ? 1 : 0;
          continue;
        }
        selected = (selected + (name === "down" ? 1 : -1) + items.length) % items.length;
        scroll = -1;
      }
    }
  }
  const ask: Ask = async (prompt, spec) => {
    if (spec && "view" in spec) {
      page = "result";
      lines = prompt.split("\n");
      scroll = 0;
      draw();
      while (true) {
        const { name } = await next();
        if (name === "q") throw quit;
        if (name === "return" || name === "enter") return "";
      }
    }
    if (spec && "confirm" in spec)
      return choose(prompt, [
        { value: "", label: "Cancel" },
        { value: spec.confirm, label: spec.label },
      ]);
    if (spec && "choices" in spec && (spec.editor !== undefined || spec.history !== undefined))
      return choose(prompt, spec.choices, spec.editor, spec.history);
    if (spec && "choices" in spec)
      return choose(
        prompt,
        spec.choices.map((c) => ({
          ...c,
          detail: [c.detail, c.value].filter(Boolean).join(" · "),
        })),
      );
    discardPending();
    page = "prompt";
    status = "Input";
    lines = prompt.split("\n");
    answer = spec?.initial ?? "";
    scroll = Infinity;
    draw();
    while (true) {
      const { name, char } = await next();
      if (name === "return" || name === "enter") {
        if (!answer.trim()) continue;
        page = "busy";
        lines = [];
        status = "";
        draw();
        return answer.trim();
      }
      if (name === "u" && char === "\x15") answer = "";
      else if (name === "backspace") answer = Array.from(answer).slice(0, -1).join("");
      else if (
        char &&
        !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(char) &&
        answer.length < 4096
      )
        answer += char;
      draw();
    }
  };

  function resume() {
    stdin.setRawMode(true);
    stdin.resume();
    stdout.on("resize", draw);
    stdout.write("\x1b[?1049h\x1b[?25l");
  }
  function restore() {
    stdout.off("resize", draw);
    stdout.write("\x1b[?25h\x1b[?1049l");
    stdin.setRawMode(false);
    stdin.pause();
  }
  const launch: RunNative = async (args) => {
    restore();
    try {
      return await runNative(args);
    } finally {
      resume();
      discardPending();
    }
  };
  const formatPicker = () =>
    choose("Choose a key type", [
      { value: "openpgp", label: "OpenPGP · GnuPG" },
      { value: "ssh", label: "SSH · OpenSSH" },
    ]);
  async function refresh() {
    await run(["doctor"], undefined, ask, (_, data) => dashboard(data));
  }
  async function open(label: Action) {
    const action = actions.find((a) => a[0] === label)!;
    let cmd: string[] = [...action[2]],
      format: string | undefined = action[3];
    heading = label;
    status = "";
    lines = [];
    page = "busy";
    draw();
    if (label === "Profiles") {
      let profiles: string[] = [];
      const code = await run(cmd, undefined, ask, (output, data) => {
        lines = output;
        if (data && "profiles" in data && Array.isArray(data.profiles)) profiles = data.profiles;
      });
      if (code) {
        status = "Error";
        return;
      }
      const name = await choose(
        profiles.length ? "Choose a profile to preview its Git settings." : "No saved profiles.",
        [
          { label: "+ Create profile", value: "+" },
          ...profiles.map((value) => ({ label: value, value })),
        ],
      );
      if (name === "+") {
        const id = await ask("Profile name (1–48 letters, digits, - or _)");
        if (!/^[a-z0-9_-]{1,48}$/i.test(id)) {
          lines = ["Invalid profile name."];
          status = "Error";
          return;
        }
        format = await formatPicker();
        cmd = ["profile", "create", id];
      } else cmd = ["profile", "use", name];
    }
    if (label === "Generate key" || label === "Import key") {
      format = await formatPicker();
      if (label === "Import key")
        cmd = [
          ...cmd,
          await ask(
            format === "ssh"
              ? "Path to a private key file to load into the SSH agent"
              : "Path to a trusted OpenPGP key file",
          ),
        ];
    }
    const code = await run(
      cmd,
      format,
      ask,
      (output, data) => {
        lines = output;
        if (label === "Doctor") dashboard(data);
      },
      launch,
    );
    status = code === 0 ? "" : code === 1 ? "Issues found" : "Error";
    if (
      ["setup", "undo", "profile", "config", "history"].includes(cmd[0]) ||
      ["generate", "import"].includes(cmd[1])
    )
      await refresh();
  }
  async function nextSteps({ format, findings }: Report) {
    const ssh = format === "ssh";
    const issue =
      findings.find((f) => f.severity === "error") ??
      findings.find((f) => f.severity === "warning") ??
      findings[0];
    const setup = ssh ? "Setup SSH" : "Setup OpenPGP";
    const keys = ssh ? "SSH keys" : "OpenPGP keys";
    let steps: Action[] = [setup, keys, "Import key", "Generate key"];
    switch (issue?.code) {
      case undefined:
        steps = ["Verify", "Configuration"];
        break;
      case "CUSTOM_PROGRAM":
      case "INVALID_SETTING":
      case "EMAIL_MISMATCH":
      case "KEY_OVERRIDE":
      case "SSH_PATH_UNCHECKED":
        steps = ["Configuration", keys, setup];
        break;
      case "UNSUPPORTED_FORMAT":
        steps = ["Configuration", "Setup OpenPGP", "Setup SSH"];
        break;
      case "INVENTORY_UNAVAILABLE":
        steps = [keys, "Configuration", "Import key", "Generate key"];
        break;
      case "SSH_KEY_UNAVAILABLE":
        steps = ["Import key", keys, setup];
        break;
      case "KEY_EXPIRING":
        steps = [keys, setup, "Import key", "Generate key"];
        break;
    }
    steps.push("Doctor");
    const choice = await choose(
      issue?.message ?? "No metadata issues. Test local signing?",
      steps.map((label) => ({
        label: label === "Doctor" ? "Check again" : label,
        detail: actions.find((a) => a[0] === label)![1],
        value: label,
      })),
    );
    await open(choice as Action);
  }
  resume();
  try {
    draw();
    await refresh();
    while (true) {
      draw();
      try {
        const { name, char } = await next();
        if (name === "q") break;
        if (page === "result") {
          if (name === "f" && heading === "Doctor" && report) {
            await nextSteps(report);
            page = "result";
            scroll = 0;
          } else if (name === "return" || name === "enter") page = "home";
          continue;
        }
        if (name === "up") focus = (focus + actions.length - 1) % actions.length;
        if (name === "down") focus = (focus + 1) % actions.length;
        if (char?.length === 1 && shortcuts.includes(char)) focus = shortcuts.indexOf(char);
        if (char === "?") {
          heading = "Help";
          lines = [
            "↑↓ Move · Enter Select · Esc Cancel · q Quit",
            "Doctor → f Next steps · p Profiles · g Generate · i Import",
            "",
            ...help.split("\n"),
          ];
          status = "";
        } else if (name === "return" || name === "enter") await open(actions[focus][0]);
        else continue;
        page = "result";
        scroll = 0;
      } catch (e) {
        if (e === quit) break;
        if (e !== cancel) throw e;
        page = "home";
      }
    }
    return 0;
  } finally {
    keys.return?.();
    restore();
  }
}
