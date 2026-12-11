import { cpSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const configPath = "dist/server/wrangler.json";
const config = JSON.parse(readFileSync(configPath, "utf8"));
const db = config.d1_databases.find(binding => binding.binding === "DB");
if (!db || !/^[0-9a-f-]{36}$/i.test(db.database_id) ||
    db.database_id === "00000000-0000-4000-8000-000000000000") {
  throw new Error("Set LEDGER_D1_ID in the Cloudflare build environment and rebuild before deploying.");
}

cpSync("drizzle", "dist/server/drizzle", { recursive: true });

for (const args of [
  ["d1", "migrations", "apply", "DB", "--remote"],
  ["deploy"],
]) {
  const result = spawnSync(process.execPath, [
    "node_modules/wrangler/bin/wrangler.js", ...args, "--config", configPath,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
