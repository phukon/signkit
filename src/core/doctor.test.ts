import { expect, test } from "bun:test";
import { parseConfig } from "./config";
import { doctor } from "./doctor";

const key = {
  keyId: "DEMO_KEY_TEST",
  email: "test@acme-demo.invalid",
  expiresAt: "2099-12-31",
};
const user = "[user]\nsigningkey = DEMO_KEY_TEST\n";
const enabled = parseConfig(user + "[commit]\ngpgsign = true");

test("disabled or omitted signing is reported", () => {
  for (const setting of ["gpgsign = false", ""]) {
    const config = parseConfig(user + "[commit]\n" + setting);
    expect(doctor(config, [key])).toEqual(["GPG_SIGN_DISABLED"]);
  }
});

test("a different key cannot satisfy the configured selection", () => {
  expect(doctor(enabled, [{ ...key, keyId: "DEMO_KEY_OTHER" }]))
    .toEqual(["SIGNING_KEY_NOT_FOUND"]);
});

test("signing enabled with a matching valid key passes", () => {
  expect(doctor(enabled, [key])).toEqual([]);
});
