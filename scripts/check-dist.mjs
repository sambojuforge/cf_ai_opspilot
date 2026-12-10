/**
 * Fails when the build output holds local secret files. The Cloudflare Vite
 * plugin copies a local `.dev.vars` into dist/<worker>/ on build, so a
 * release must be built without one (CI has none) and checked with this
 * before anything is deployed. Prints file names only, never contents.
 */
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = "dist";
const FORBIDDEN = /^(\.dev\.vars(\..*)?|\.env(\..*)?)$/;

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

let found;
try {
  found = [...walk(ROOT)].filter((path) =>
    FORBIDDEN.test(path.split(/[\\/]/).at(-1) ?? "")
  );
} catch {
  console.error(`No ${ROOT}/ directory: run the build first.`);
  process.exit(1);
}

if (found.length > 0) {
  console.error("Local secret files found in the build output:");
  for (const path of found) console.error(`  ${relative(".", path)}`);
  console.error("Rebuild without .dev.vars before any release.");
  process.exit(1);
}
console.log(`No local secret files in ${ROOT}/.`);
