import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  validateFieldChecksLedger,
  type LedgerFieldCheckEntry,
  type VerifiersManifest,
} from "./index.ts";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
const manifestPath = join(repoRoot, "data", "verifiers", "VERIFIERS.json");
const checksDir = join(repoRoot, "data", "field-checks");

const manifest = JSON.parse(readFileSync(manifestPath, "utf-8")) as VerifiersManifest;
const entries: LedgerFieldCheckEntry[] = [];

if (existsSync(checksDir)) {
  for (const file of readdirSync(checksDir).sort()) {
    if (!file.endsWith(".json")) continue;
    const raw = JSON.parse(readFileSync(join(checksDir, file), "utf-8")) as
      | LedgerFieldCheckEntry
      | LedgerFieldCheckEntry[];
    if (Array.isArray(raw)) entries.push(...raw);
    else entries.push(raw);
  }
}

const result = validateFieldChecksLedger(manifest, entries, new Date().toISOString());
if (!result.valid) {
  console.error("Field-check ledger validation failed:", result.errors);
  process.exit(1);
}
console.log(
  `Field-check ledger verified: quorum=${manifest.quorum}, verifiers=${manifest.verifiers.length}, entries=${entries.length}`,
);
