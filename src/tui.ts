import { createInterface } from "node:readline";
import { doctor } from "./core/doctor";
import { load, reset, saveConfig, saveKeys, spare } from "./sandbox";

const terminal = createInterface({ input: process.stdin, crlfDelay: Infinity });
const lines = terminal[Symbol.asyncIterator]();

async function ask(prompt: string) {
  process.stdout.write(prompt);
  return (await lines.next()).value?.trim();
}

console.log("Signkit · Git commit signing playground · synthetic data only");
while (true) {
  const choice = await ask("\n1 Doctor   2 Start   3 Import Key   4 Reset   q Quit\n> ");
  if (choice == null || choice === "q") break;
  try {
    if (choice === "4") {
      reset();
      console.log("Demo configuration and keyring restored.");
      continue;
    }
    const { config, keys } = load();
    switch (choice) {
      case "1":
        console.log(doctor(config, keys).join("\n") || "No issues detected.");
        break;
      case "2": {
        const current = keys.find(key => key.keyId === config.signingKey);
        console.log(`Signing: ${config.signing ? "on" : "off"} · Key: ${current?.keyId ?? "missing"}`);
        keys.forEach((key, i) => console.log(`${i + 1} ${key.keyId} · expires ${key.expiresAt}`));
        const answer = await ask("Choose a key to enable signing (Enter cancels): ");
        const key = keys.find((_, i) => String(i + 1) === answer);
        if (!key) {
          console.log("No changes saved.");
          break;
        }
        saveConfig({ ...config, signing: true, signingKey: key.keyId });
        console.log("Saved. Run Doctor to check your configuration.");
        break;
      }
      case "3":
        if (keys.some(key => key.keyId === spare.keyId)) {
          console.log("Spare already available.");
        } else {
          saveKeys([...keys, spare]);
          console.log("Spare imported. Select it in Start.");
        }
        break;
      default:
        console.log("Choose 1–4 or q.");
    }
  } catch {
    console.error("Cannot use demo files. Check .sandbox permissions and links, or use Reset for damaged fixtures.");
  }
}
terminal.close();
