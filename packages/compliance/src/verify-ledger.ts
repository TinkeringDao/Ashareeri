import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  validateFieldChecksLedger,
  validateOfficialUpdatesLedger,
  type LedgerFieldCheckEntry,
  type OfficialUpdateEntry,
  type VerifiersManifest,
} from "./index.ts";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
const manifestPath = join(repoRoot, "data", "verifiers", "VERIFIERS.json");
const checksDir = join(repoRoot, "data", "field-checks");
const officialUpdatesDir = join(repoRoot, "data", "official-updates");

const manifest = JSON.parse(readFileSync(manifestPath, "utf-8")) as VerifiersManifest;

function readJsonDir<T>(dirPath: string): T[] {
  const out: T[] = [];
  if (!existsSync(dirPath)) return out;
  for (const file of readdirSync(dirPath).sort()) {
    if (!file.endsWith(".json")) continue;
    const raw = JSON.parse(readFileSync(join(dirPath, file), "utf-8")) as T | T[];
    if (Array.isArray(raw)) out.push(...raw);
    else out.push(raw);
  }
  return out;
}

const fieldChecks = readJsonDir<LedgerFieldCheckEntry>(checksDir);
const officialUpdates = readJsonDir<OfficialUpdateEntry>(officialUpdatesDir);

const fcResult = validateFieldChecksLedger(manifest, fieldChecks, new Date().toISOString());
const ouResult = validateOfficialUpdatesLedger(manifest, officialUpdates);

if (!fcResult.valid || !ouResult.valid) {
  if (!fcResult.valid) console.error("Field-check ledger validation failed:", fcResult.errors);
  if (!ouResult.valid) console.error("Official-updates ledger validation failed:", ouResult.errors);
  process.exit(1);
}

console.log(
  `Civic ledgers verified: quorum=${manifest.quorum}, crossCohort=${Boolean(manifest.requireCrossCohort)}, verifiers=${manifest.verifiers.length}, fieldChecks=${fieldChecks.length}, officialUpdates=${officialUpdates.length}`,
);
