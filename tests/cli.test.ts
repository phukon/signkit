import { configurationView, openPgpView } from "../src/views";
import { openPgpSelector } from "../src/verify";
import { test, expect } from "bun:test";
import { fixture } from "./fixture";
import { doctor, type Finding } from "../src/doctor";
import { parseGpg, sshFingerprint } from "../src/keys";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("Git precedence, redaction, failure handling and no writes", () => {
  const f = fixture();
  try {
    const { git, cli } = f;
    expect(cli("doctor").stdout.toString()).toContain("SIGNING_DISABLED");
    git("config", "--global", "user.signingkey", "GLOBAL");
    git("config", "user.signingkey", "SECRET");
    git("config", "user.email", "sensitive@example.invalid");
    git("config", "gpg.program", "unexpected-command");
    const config = () => readFileSync(join(f.repo, ".git/config"), "utf8");
    const before = config();
    const data = cli("config", "--origins", "--json");
    expect(data.exitCode).toBe(0);
    expect(data.stdout.toString()).not.toMatch(
      /SECRET|sensitive|unexpected-command/,
    );
    const settings = JSON.parse(data.stdout.toString()).settings;
    expect(settings.find((s) => s.name === "user.signingkey")).toMatchObject({
      scope: "local",
      overrides: true,
    });
    const report = cli("report");
    expect(report.exitCode).toBe(3);
    expect(
      JSON.parse(report.stdout.toString()).findings.map((f) => f.code),
    ).toContain("CUSTOM_PROGRAM");
    expect(report.stdout.toString()).not.toMatch(
      /SECRET|sensitive|unexpected-command|GLOBAL/,
    );
    expect(config()).toBe(before);
    expect(cli("doctor", "--repo", f.home).exitCode).toBe(3);
    expect(cli("invalid").exitCode).toBe(2);
    expect(cli("--bogus").exitCode).toBe(2);
    expect(cli("--help").stdout.toString()).toContain("\n");
  } finally {
    f.cleanup();
  }
});
const fp = "A".repeat(40);
const sub = "B".repeat(40);
const keys = parseGpg(`sec:u:255:22:123:1::::::cSC:::+:
fpr:::::::::${fp}:
uid:u::::::::Demo <a@example.invalid>:
ssb:u:255:22:456:1:3000000:::::s:::+:
fpr:::::::::${sub}:`);
const config = (value: string) => ({
  value,
  scope: "local",
  origin: "file",
  overrides: false,
});
const base = {
  "user.email": config("a@example.invalid"),
  "user.signingkey": config(fp),
  "commit.gpgsign": config("true"),
};
test("OpenPGP subkey, forced selector, expiration and primary revocation", () => {
  const codes = (now: number, all = keys, c = base) =>
    doctor(c, all, now).map((f) => f.code);
  expect(codes(1)).toEqual([]);
  expect(codes(3000000000 - 30 * 86400000)).toEqual(["KEY_EXPIRING"]);
  expect(codes(3000000000)).toEqual(["KEY_EXPIRED"]);
  expect(codes(1, [{ ...keys[0], revoked: true }, keys[1]])).toEqual([
    "KEY_REVOKED",
  ]);
  expect(
    codes(1, keys, { ...base, "user.signingkey": config(fp + "!") }),
  ).toEqual(["NO_SIGNING_CAPABILITY"]);
  expect(codes(1, [])).toEqual(["KEY_NOT_FOUND"]);
  expect(() => parseGpg("sec:bad")).toThrow();
});
test("SSH agent selection and unsupported paths", () => {
  const line =
    "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  const c = {
    ...base,
    "gpg.format": config("ssh"),
    "user.signingkey": config("key::" + line),
  };
  expect(doctor(c, [])[0].code).toBe("SSH_KEY_UNAVAILABLE");
  expect(
    doctor(c, [{ ...keys[0], fingerprint: sshFingerprint(line) }]),
  ).toEqual([]);
  expect(
    doctor({ ...c, "user.signingkey": config("/private/path") }, [])[0].code,
  ).toBe("SSH_PATH_UNCHECKED");
});

const email = "dev@example.invalid";
for (const [signing, value, inherited, expected] of [
  ["true", undefined, false, true],
  ["true", "", false, true],
  ["true", "  \t", false, true],
  ["true", email, false, false],
  ["true", email, true, false],
  ["false", undefined, false, false],
  ["invalid", undefined, false, false],
] as const) {
  test(`Doctor email check with signing=${signing} and email=${inherited ? "inherited" : JSON.stringify(value)}`, () => {
    const f = fixture();
    try {
      f.git("config", "commit.gpgSign", signing);
      if (value !== undefined)
        f.git("config", inherited ? "--global" : "--local", "user.email", value);
      const result = f.cli("doctor", "--json");
      expect(result.exitCode).toBe(signing === "invalid" ? 1 : 0);
      const output = result.stdout.toString();
      expect(output).not.toContain(email);
      const { findings }: { findings: Finding[] } = JSON.parse(output);
      expect(findings.map((f) => f.code)).toContain("IMPLICIT_KEY");
      expect(findings.filter((f) => f.code === "EMAIL_UNSET").map((f) => f.severity))
        .toEqual(expected ? ["info"] : []);
    } finally {
      f.cleanup();
    }
  });
}

test("Doctor follows Git for signed zero and nonzero values", () => {
  const f = fixture();
  try {
    for (const value of ["-0", "+0", "1", "-1"]) {
      f.git("config", "commit.gpgSign", value);
      const gitValue = f
        .git("config", "--type=bool", "--get", "commit.gpgSign")
        .toString()
        .trim();
      const result = f.cli("doctor", "--json");
      expect(result.exitCode).toBe(0);
      const { findings } = JSON.parse(result.stdout.toString());
      expect(
        findings.some(
          (item: { code: string }) => item.code === "SIGNING_DISABLED",
        ),
      ).toBe(gitValue === "false");
    }
  } finally {
    f.cleanup();
  }
});

test("an explicit native signer is distinct from a custom executable", () => {
  for (const program of ["gpg", Bun.which("gpg") ?? "gpg", "/untrusted/gpg"]) {
    const findings = doctor(
      { ...base, "gpg.program": config(program) },
      keys,
      1,
    );
    expect(findings.some((f) => f.code === "CUSTOM_PROGRAM")).toBe(
      program === "/untrusted/gpg",
    );
  }
});

test("Verify preserves GPG subkey selection unless explicitly pinned", () => {
  const family = [
    { ...keys[0], signing: true, available: false },
    { ...keys[1], expires: 0 },
  ];
  expect(openPgpSelector(base, family)).toBe(fp);
  const select = (value: string) =>
    openPgpSelector({ ...base, "user.signingkey": config(value) }, family);
  expect(select("0x" + fp.slice(-16))).toBe(fp);
  expect(select(sub + "!")).toBe(sub + "!");
  expect(() => select(fp + "!")).toThrow(/unavailable/i);
  expect(() =>
    openPgpSelector(base, [family[0], { ...family[1], revoked: true }]),
  ).toThrow();
});

test("local views explain key roles, scope and availability", () => {
  const c = { ...base, "user.email": config("test@example.invalid") };
  const lines = openPgpView([{ ...keys[0], available: false }, keys[1]], c, 1);
  expect(lines).toContain("Primary key  ·  Selected by Git");
  expect(lines).toContain("Private key unavailable");
  expect(lines).toContain("    Signing subkey");
  expect(lines.join("\n")).toContain(
    "Available for signing  ·  Expires 1970-02-04",
  );
  const settings = configurationView(c).join("\n");
  expect(settings).toContain("test@example.invalid  (local)");
  expect(settings).toContain(fp);
});
