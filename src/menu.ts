import { on } from "node:events";
import { emitKeypressEvents, type Key } from "node:readline";
import { stdin, stdout } from "node:process";
export async function menu(title: string, color: boolean) {
  const labels = [
    "Doctor",
    "Configuration",
    "OpenPGP keys",
    "SSH keys",
    "Setup OpenPGP",
    "Setup SSH",
    "Undo",
    "Verify",
  ];
  let focus = 0;
  function draw() {
    const lines = [
      color ? "\x1b[36m" + "◆ " + title + "\x1b[0m" : title,
      "─".repeat(Math.max(0, Math.min(56, stdout.columns - 1))),
      ...labels.map((label, i) => {
        const row = (focus === i ? "› " : "  ") + (i + 1) + "  " + label;
        return color && focus === i
          ? "\x1b[1;30;46m" + row.padEnd(26) + "\x1b[0m"
          : row;
      }),
      "",
      "↑ ↓   Enter   ? Help   q Quit",
    ];
    stdout.write(
      "\x1b[H\x1b[2J" +
        (stdout.rows < 13 || stdout.columns < 30
          ? "Resize or q"
          : lines.join("\n")),
    );
  }
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdout.on("resize", draw);
  try {
    stdout.write("\x1b[?1049h\x1b[?25l");
    draw();
    for await (const [char, key] of on(stdin, "keypress")) {
      const { name, ctrl }: Key = key;
      if (name === "q" || name === "escape" || ctrl) return "q";
      if (char === "?") return "?";
      if (stdout.rows < 13 || stdout.columns < 30) continue;
      if (name === "up") focus = (focus + labels.length - 1) % labels.length;
      if (name === "down") focus = (focus + 1) % labels.length;
      if (/^[1-8]$/.test(char)) focus = Number(char) - 1;
      if (name === "return" || name === "enter") return String(focus + 1);
      draw();
    }
  } finally {
    stdout.off("resize", draw);
    stdout.write("\x1b[?25h\x1b[?1049l");
    stdin.setRawMode(false);
    stdin.pause();
  }
}
