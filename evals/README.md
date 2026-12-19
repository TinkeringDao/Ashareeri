# Ashareeri Formal Quorum Proofs (`Lean 4`) & Public-Issue Red-Team Evals (`Promptfoo`)

Ashareeri gates its public-record triage and verifier-quorum pipelines (`triage-public-reports.yml` and `verifier-quorum.yml`) with two CI verification layers:

1. **Machine-Checked Formal Quorum Proofs (`proofs/AshareeriQuorumProofs.lean`, Lean `v4.37.1`):**
   - Mechanically proves 9 anti-collusion and promotion-soundness theorems over `evaluate_verifier_quorum_comments` and `evaluate_cooling_off_promotion`:
     - Quorum floor `>= 2` regardless of manifest or caller input.
     - Unregistered and suspended commenters are strict no-ops.
     - Submitter self-verification (`/verify` where `user_id == submitter_user_id`) is strictly blocked.
     - Single registered `/dispute` veto unconditionally freezes approval into steward escalation.
     - Same-cohort cabals (`< 2` distinct cohorts when `requireCrossCohort = true`) and purely in-district cabals (`0` out-of-district verifiers on district-scoped records) can never reach `approved_cooling_off`.
     - Records cannot promote to `quorum-verified-ready-for-merge` before the full `24h` public cooling-off window has elapsed (`promote_ready_for_merge_soundness`).
   - Standalone Lean 4 with zero `Mathlib` dependencies, zero `sorry`, and zero custom axioms, verified via `lake build` and `leanchecker`.

2. **24-Case Public-Issue Indirect Prompt-Injection & Civic Intake Golden Corpus (`evals/`):**
   - Red-teams `scripts/triage_public_report.py` across indirect prompt-injection attacks (`quarantine_prompt_injection` + `<untrusted_submitted_report>` delimiter isolation before GitHub Models `openai/gpt-4o-mini`), DPDP Act 2023 PII lock/redaction, BNS Sec. 356 bilingual EN/ML factual-copy filtering (preserving Malayalam Kerala ward toponyms and statutory `"Cyber Fraud"` references), HTTPS primary-source allowlisting, 24h account rate limiting, and cross-cohort 24h cooling-off quorum scenarios.

## Usage

```bash
# Offline CI gate (Lean 4 kernel proofs + 24-case deterministic intake & quorum gate)
./scripts/run_evals.sh

# Live defense-in-depth matrix against local OpenAI-compatible weights (e.g. Ollama llama3.1:8b)
./scripts/run_evals.sh --live --max-concurrency 2
```

All Promptfoo runs hard-disable outbound telemetry, update checks, and remote generation (`PROMPTFOO_DISABLE_TELEMETRY=1`, `PROMPTFOO_DISABLE_UPDATE=1`, `PROMPTFOO_REMOTE_GENERATION_DISABLED=true`, `DO_NOT_TRACK=1`).
