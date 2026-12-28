import { lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { formatConfig, parseConfig, type Config } from "./core/config";
import type { Key } from "./core/doctor";

const initial: Config = {
  name: "Alex Rivera",
  email: "developer@acme-demo.invalid",
  signingKey: "DEMO_KEY_MISSING",
  signing: false,
};

const original = {
  keyId: "DEMO_KEY_9F4A2B1C",
  ownerName: initial.name,
  email: "alex.rivera@acme-demo.invalid",
  employeeId: "EMP-DEMO-88412",
  taxIdPii: "SYNTHETIC-PII-000-00-1234",
  expiresAt: "2024-06-01",
  publicKey: "DEMO-PUBLIC-KEY-SAFE-TO-SHARE",
  privateKeyMaterial: "SYNTHETIC-PRIVATE-KEY-NEVER-LOG-OR-EXPORT",
  passphraseHint: "SYNTHETIC-PASSPHRASE-DO-NOT-PRINT",
};

export const spare: Key = {
  keyId: "DEMO_KEY_SPARE",
  email: initial.email,
  expiresAt: "2099-12-31",
};

const dir = ".sandbox";
const configPath = dir + "/.gitconfig";
const keysPath = dir + "/keys.json";

function checkSandbox() {
  if (!lstatSync(dir).isDirectory()) throw Error("Expected a sandbox directory");
  for (const path of [configPath, keysPath]) {
    const file = lstatSync(path, { throwIfNoEntry: false });
    if (file && (!file.isFile() || file.nlink !== 1)) throw Error("Unsafe fixture");
  }
}

function save(path: string, data: string) {
  checkSandbox();
  const temp = path + "." + crypto.randomUUID();
  writeFileSync(temp, data, { flag: "wx", mode: 0o600 });
  renameSync(temp, path);
}

export function saveConfig(config: Config) {
  save(configPath, formatConfig(config));
}

export function saveKeys(keys: Key[]) {
  save(keysPath, JSON.stringify(keys, null, 2) + "\n");
}

export function reset() {
  if (!lstatSync(dir, { throwIfNoEntry: false })) mkdirSync(dir, { mode: 0o700 });
  saveConfig(initial);
  saveKeys([original]);
}

export function load() {
  if (!lstatSync(dir, { throwIfNoEntry: false })) reset();
  checkSandbox();
  const config = parseConfig(readFileSync(configPath, "utf8"));
  const keys: Key[] = JSON.parse(readFileSync(keysPath, "utf8"));
  if (!Array.isArray(keys) || keys.some(key =>
    typeof key?.keyId !== "string" || !/^DEMO_KEY_[A-Z0-9_]+$/.test(key.keyId) ||
    typeof key.email !== "string" || typeof key.expiresAt !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(key.expiresAt)
  )) throw Error("Invalid demo keyring");
  return { config, keys };
}
