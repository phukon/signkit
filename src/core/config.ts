export type Config = {
  name: string;
  email: string;
  signingKey: string;
  signing: boolean;
};

// Only the workshop's INI subset. Never follow Git includes.
export function parseConfig(text: string): Config {
  let section = "";
  const values = new Map<string, string>();
  for (const line of text.split("\n")) {
    const header = line.trim().match(/^\[(\w+)\]$/);
    if (header) section = header[1].toLowerCase();
    const entry = line.trim().match(/^(\w+)\s*=\s*(.*)$/);
    if (entry) values.set(section + "." + entry[1].toLowerCase(), entry[2]);
  }
  return {
    name: values.get("user.name") ?? "",
    email: values.get("user.email") ?? "",
    signingKey: values.get("user.signingkey") ?? "",
    signing: values.get("commit.gpgsign")?.toLowerCase() === "true",
  };
}

export function formatConfig(config: Config) {
  return `[user]
    name = ${config.name}
    email = ${config.email}
    signingkey = ${config.signingKey}

[commit]
    gpgsign = ${config.signing}
`;
}
