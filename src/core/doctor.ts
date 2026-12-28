import type { Config } from "./config";

export type Key = {
  keyId: string;
  email: string;
  expiresAt: string;
};

export function doctor(config: Config, keys: Key[]): string[] {
  const issues: string[] = [];
  if (!config.signing) issues.push("GPG_SIGN_DISABLED");
  const selected = keys.find(key => key.keyId === config.signingKey);
  if (!selected) issues.push("SIGNING_KEY_NOT_FOUND");
  return issues;
}
