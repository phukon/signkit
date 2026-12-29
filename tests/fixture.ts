import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

export function fixture() {
  const home = mkdtempSync(join(tmpdir(), "signkit-test-"));
  const repo = join(home, "repo");
  mkdirSync(repo);
  const env = {
    PATH: process.env.PATH,
    HOME: home,
    USERPROFILE: home,
    GIT_CONFIG_NOSYSTEM: "1",
    GNUPGHOME: join(home, "gpg"),
    SSH_AUTH_SOCK: join(home, "missing"),
    GIT_CONFIG_GLOBAL: join(home, ".gitconfig"),
  };
  const git = (...args: string[]) =>
    execFileSync("git", args, { env, cwd: repo, stdio: "pipe" });
  git("init", "-q");
  const binary = resolve(
    "./signkit" + (process.platform === "win32" ? ".exe" : ""),
  );
  const cli = (...args: string[]) =>
    Bun.spawnSync([process.execPath, resolve("src/index.ts"), ...args], {
      cwd: repo,
      env,
    });
  return {
    home,
    repo,
    env,
    git,
    cli,
    binary,
    cleanup: () => rmSync(home, { recursive: true, force: true }),
  };
}
