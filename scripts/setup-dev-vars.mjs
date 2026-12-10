/**
 * Creates the git-ignored .dev.vars file with a random SESSION_SECRET, the
 * only local secret the app needs. The value is generated here and never
 * printed. An existing .dev.vars is left unchanged.
 *
 *   npm run setup
 */
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

const FILE = ".dev.vars";

if (existsSync(FILE)) {
  console.log(`${FILE} already exists; left unchanged.`);
} else {
  writeFileSync(
    FILE,
    `SESSION_SECRET=${randomBytes(32).toString("base64")}\n`,
    { mode: 0o600, flag: "wx" }
  );
  console.log(`Created ${FILE} with a random session secret (not shown).`);
}
