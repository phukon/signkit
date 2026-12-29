import { fixture } from "./fixture";
const f = fixture();
try {
  for (const arg of ["--version", "--help", "config", "doctor"]) {
    const values = [];
    for (let i = 0; i < 21; i++) {
      const start = performance.now();
      const p = Bun.spawnSync([f.binary, arg], { cwd: f.repo, env: f.env });
      if (p.exitCode) throw Error("Build first or inspect " + arg);
      values.push(performance.now() - start);
    }
    const first = values.shift()!;
    values.sort((a, b) => a - b);
    console.log(
      arg,
      "first / median / p95 ms",
      ...[first, (values[9] + values[10]) / 2, values[18]].map((n) =>
        n.toFixed(1),
      ),
    );
  }
} finally {
  f.cleanup();
}
