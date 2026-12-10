# Contributing to Ashareeri (അശരീരി)

Welcome to **Ashareeri**. We actively invite contributions from **university and college students across Kerala, India, and worldwide** — whether you study computer science, GIS and cartography, civil engineering, Malayalam linguistics, economics, journalism, public policy, or law — alongside civic researchers, open-source developers, and everyday residents.

You do not need prior open-source experience to make a meaningful contribution. Fixing a misspelled ward name in your home Panchayat, verifying Malayalam spelling, documenting an official `.gov.in` dataset, or shipping a clean TypeScript/Python pull request all help millions of residents read public records more clearly.

---

## 1. Student & Campus Contribution Tracks

Whether you are contributing through a campus FOSS club (such as TinkerHub, ICFOSS, FOSSCell, IEEE, NSS, or a university GIS/law clinic) or building a semester mini-project or B.Tech/M.Tech/Master's thesis, choose a track that matches your skills:

| Track | Ideal For | Starter Contributions |
| :--- | :--- | :--- |
| **Track A — Local Civic Data & Ward Accuracy (No Coding Needed)** | Any college student or resident in Kerala's 14 districts | Verify local ward spellings, taluk offices, bus stands, boat jetties, or broken `.gov.in` links via [Data Correction](https://github.com/TinkeringDao/Ashareeri/issues/new?template=data-correction.yml) or [Officer Update](https://github.com/TinkeringDao/Ashareeri/issues/new?template=officer-change.yml). |
| **Track B — Malayalam Language & Plain-Words Accessibility** | Malayalam literature, linguistics, media, and UX students | Improve plain-Malayalam citizen summaries (`apps/web/src/lib/i18n.ts`, `plainLanguage.ts`) using atomic Unicode chillus (`ൺ, ൻ, ർ, ൽ, ൾ, ക്`) and everyday non-bureaucratic phrasing. |
| **Track C — Geospatial, Python & Public Finance Connectors** | GIS, civil engineering, economics, data science, and CS students | Propose or build deterministic, zero-PII connectors in `scripts/sync_phase1_data.py` for open public datasets (`GODL-India`, `ODbL 1.0`, `RTI Act 2005 § 4`) joined cleanly on LGD/SEC codes. |
| **Track D — MapLibre WebGL, Accessibility & Edge Engineering** | Frontend, graphics, mobile-web, and systems students | Improve keyboard navigation, screen-reader labels, low-bandwidth mobile performance, color-blind-safe cartography (`apps/web/`), or edge tests (`packages/compliance/`). |
| **Track E — District Field-Check Verifiers & RTI Clinics** | Law students, NSS volunteers, and civil-engineering chapters | Help review blur-verified **Panoramax** street-level photos in your home district (`data/verifiers/VERIFIERS.json`) or improve statutory RTI Act Sec. 6(1) templates. |

If your university team uses Ashareeri in academic coursework or publications, cite the repository via [`CITATION.cff`](../CITATION.cff) (GitHub's **"Cite this repository"** button outputs formatted APA and BibTeX with permanent CERN Zenodo DOIs).

---

## 2. Hardened Security, Legal & Privacy Gates (Non-Negotiable)

Because Ashareeri is a public-interest civic ledger, every issue and pull request is enforced by automated CI and security gates (`.github/workflows/ci.yml` and `.github/workflows/security.yml`). Pull requests that violate any rule below are rejected automatically:

1. **Zero Citizen Personal Data (`DPDP Act 2023` & `GDPR`)** — Never ingest, commit, paste, or log private citizen names, personal mobile numbers, landlines, 12-digit Aadhaar numbers, individual PANs (`4th character = P`), voter-roll entries, private house/survey ownership records, or personal email addresses (`@gmail.com`, `@yahoo.com`, etc.). Only institutional office designations, publicly gazetted officials, and official `*.gov.in` / `*.nic.in` contacts are permitted. Every string helper and connector must pass `@ashareeri/compliance` (`scrubPiiText`).
2. **Strictly Public, Unauthenticated Open Data (Zero Scraping Abuse)** — Connectors may fetch **only** publicly published open datasets (`GODL-India`, `ODbL 1.0`, `CC BY 4.0`, or statutory `RTI Act 2005 § 4` proactive disclosures). Never bypass logins, session cookies, paywalls, rate limits, or CAPTCHAs (`CAPTCHA_OR_AUTH_GATED_HOSTS` in `packages/compliance/src/index.ts`), and never link to or fetch from retired or hijacked domains (`HIJACKED_OR_DENYLISTED_HOSTS`).
3. **Strict Non-Partisan Factual Neutrality (`BNS § 356` & `RPA 1951 § 126`)** — Never introduce political party promotion, partisan colors on non-electoral maps, unverified news/social-media claims, or accusatory adjectives in English or Malayalam (`assertFactualCopy` enforces neutral statutory wording). State measurable facts (`Sanctioned ₹X Cr on YYYY-MM-DD`, `Returned to SPV`, `DLP active until YYYY-MM-DD`) and link directly to the primary `.gov.in` record.
4. **Null Honesty Over Fabricated Zeros** — When an upstream government portal omits a figure or returns `null`, render `—` (`Data not published`) rather than coercing missing data to `₹0` or `0%`.
5. **Two-of-N Verifier Quorum for Ground Photos (`Verified Field Checks`)** — Community ground checks (`data/field-checks/`) never overwrite official portal records; they appear in a separate provenance column and require:
   - Controlled factual enum tags only (`SURFACE_DAMAGED`, `UNPAVED`, `WORK_NOT_VISIBLE_AT_GPS`, `STREETLIGHT_OUT`, `WATERLOGGING`, `IN_PROGRESS`, `VERIFIED_INTACT`) with **zero free-text commentary**.
   - A geo-tagged (`<= 50 m`), EXIF-stripped, face- and license-plate-blurred photo hosted on an allowlisted **Panoramax** instance (`api.panoramax.xyz` or `panoramax.openstreetmap.fr`).
   - Cryptographically signed approvals from **at least 2 distinct registered District Verifiers** (the submitter cannot self-approve), plus automatic 48-hour pre-poll freeze in constituencies under `RPA 1951 § 126`.
6. **Zero Secrets, Tracking Cookies, or Remote Fonts** — Never commit API keys, tokens, `.env` files, private LAN IPs, local workstation home-directory paths, third-party tracking SDKs/cookies, persistent browser identifiers, or remote third-party font CDNs (blocked by CI for GDPR compliance; all fonts must be local or system-hosted, and runtime crash/Web Vitals diagnostics must flow exclusively through the same-origin IP-stripping edge allowlist documented in [`LEGAL.md`](../LEGAL.md)). `Gitleaks` and `zizmor` scan every pull request.
7. **Pin All GitHub Actions to 40-Character Commit SHAs** — Any workflow change under `.github/workflows/` must pin every `uses:` step to an immutable 40-character commit SHA (`# vX.Y.Z` comment) with `permissions: {}` at workflow root and `persist-credentials: false` on `actions/checkout`.

Report security vulnerabilities or accidental PII exposures privately via [GitHub Private Security Advisories](https://github.com/TinkeringDao/Ashareeri/security/advisories/new) as documented in [`SECURITY.md`](https://github.com/TinkeringDao/.github/blob/main/SECURITY.md) — never in a public issue.

---

## 3. First-Time Setup for Students (Including Signed Commits)

`TinkeringDao/Ashareeri` enforces **cryptographically signed commits** (`Verified` badge on GitHub) on every pull request so the public audit trail cannot be spoofed. Setting up SSH commit signing takes under two minutes:

### Step A — Enable GitHub SSH Commit Signing (One-Time Setup)

```bash
# 1. Generate an Ed25519 SSH key if you do not already have one
ssh-keygen -t ed25519 -C "your_github_noreply_email@users.noreply.github.com"

# 2. Copy your public key and add it on GitHub -> Settings -> SSH and GPG keys -> New SSH Key
#    IMPORTANT: Add it with Key Type = "Signing Key" (and optionally a second entry as "Authentication Key")
cat ~/.ssh/id_ed25519.pub

# 3. Tell Git to sign every commit with your SSH key
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true
```

*(Tip for student privacy: in GitHub -> Settings -> Emails, enable **"Keep my email addresses private"** and set `git config --global user.email` to your `ID+username@users.noreply.github.com` address so your personal email is not exposed in public Git history.)*

### Step B — Fork, Clone & Run Verification Locally

Prerequisites: **Bun** (or Node.js 20+), **npm**, and **Python 3.10+**.

```bash
# 1. Clone your fork and create a focused branch from main
git clone https://github.com/<your-username>/Ashareeri.git
cd Ashareeri
git checkout -b feat/your-concise-topic

# 2. Sync public Kerala datasets into apps/web/public/data/ (gitignored)
python3 scripts/sync_phase1_data.py

# 3. Run the compliance guardrail test suite (18+ seam tests + ledger check)
npm --prefix packages/compliance ci
npm --prefix packages/compliance run typecheck
npm --prefix packages/compliance test
npm --prefix packages/compliance run verify-ledger

# 4. Install web dependencies, start dev server, and run web tests + production build
cd apps/web
bun install
bun run typecheck
bun run test
bun run build
```

---

## 4. Pull Request Checklist & Review Process

1. **Follow [`CODE_OF_CONDUCT.md`](https://github.com/TinkeringDao/.github/blob/main/CODE_OF_CONDUCT.md) and [`LEGAL.md`](../LEGAL.md)** across all code, comments, commit messages, and discussions.
2. **Use Conventional Commits** for commit subjects and PR titles (`feat(web): ...`, `fix(data): ...`, `docs: ...`, `test(compliance): ...`, `ci: ...`). Keep each PR focused on one clear improvement.
3. **Complete the pull request template** citing primary `.gov.in` / `.nic.in` / open-data URLs, license compatibility, and your local test output.
4. **All Required Checks Must Pass (`ci` and `security`)** — Every commit in your PR must carry a verified cryptographic signature, pass `Gitleaks`, `zizmor`, `@ashareeri/compliance`, TypeScript strict checks, Vitest unit tests, and Vite production build. Approved pull requests squash-merge cleanly onto `main`.

### Inbound Licensing

By submitting a contribution (code, documentation, translations, or curated public metadata) to Ashareeri, you confirm that the work is your original creation (or sourced exclusively from compatible open licenses documented in [`LEGAL.md`](../LEGAL.md)) and agree that your contribution is licensed under the repository's [Apache License 2.0](../LICENSE).
