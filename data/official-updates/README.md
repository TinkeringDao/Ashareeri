# Verified Official Updates & Redacted RTI Records (Layer 2)

This directory stores strictly verified official updates (such as gazetted IAS/KAS transfers, SEC by-election orders, and flattened, PII-redacted SPIO RTI replies) approved through Ashareeri's cross-cohort verifier quorum.

## Immutable Separation of Truth (Layer 1 vs. Layer 2 vs. Layer 3)

- **Layer 1 (`scripts/sync_phase1_data.py`):** Automated upstream `.gov.in` sync. Community issue reports never overwrite Layer 1 directly.
- **Layer 2 (`data/official-updates/`):** Verified official orders and redacted SPIO RTI disclosures backed by an allowlisted primary `.gov.in`/`.nic.in` URL, cryptographic `SHA-256` hash, optional Wayback archive snapshot, zero citizen PII, and cross-cohort verifier approval.
- **Layer 3 (`data/field-checks/`):** Peer-verified physical ground-truth observations using controlled factual enums and server-verified Panoramax street photos.

Validated automatically in CI via `npm --prefix packages/compliance run verify-ledger`.
