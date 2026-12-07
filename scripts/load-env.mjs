import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const envPath = resolve(process.cwd(), ".env");
// Clean clones and remote builds have no .env. Never exit here: this module is
// imported by the build, dev and start commands.
for (const line of existsSync(envPath) ? readFileSync(envPath, "utf8").split(/\r?\n/) : []) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const separator = trimmed.indexOf("=");
  if (separator < 1) continue;
  const key = trimmed.slice(0, separator).trim();
  const value = trimmed.slice(separator + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
  if (!process.env[key]) process.env[key] = value;
}
