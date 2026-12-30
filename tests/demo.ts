import assert from "node:assert/strict";
import type { Finding } from "../src/doctor";
import { fixture } from "./fixture";

const f = fixture();
const email = "dev@example.invalid";

function inspect(label: string) {
  const result = f.cli("doctor", "--json");
  assert.equal(result.exitCode, 0, "Doctor could not inspect the demo repository");
  const output = result.stdout.toString();
  assert(!output.includes(email), "Doctor disclosed the fixture email");
  const { findings }: { findings: Finding[] } = JSON.parse(output);
  assert(findings.some((item) => item.code === "IMPLICIT_KEY"));
  console.log(label.padEnd(18), findings.map((item) => item.code).join(", "));
}

try {
  f.git("config", "commit.gpgSign", "true");
  inspect("Email missing");
  f.git("config", "--global", "user.email", email);
  inspect("Email inherited");
} finally {
  f.cleanup();
}
