# Contributing

Contributions that expand verified Kerala and India public-data connectors, improve Malayalam/English layman UX, strengthen geospatial accuracy, or increase test coverage are welcome.

## Ground Rules

- Read and follow [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) in all issues, pull requests, commit messages, and discussions.
- Review [`LEGAL.md`](LEGAL.md) before submitting any data connector or map layer. Every data source must be publicly accessible without authentication bypass or CAPTCHA circumvention, and must cite its authoritative primary URL and license.
- **Strict Non-Partisanship:** Never inject editorial commentary, unverified news articles, or political framing into code, schemas, or UI copy. Let primary government records and verifiable timestamps speak for themselves.
- **Zero Citizen PII & Zero Client Secrets:** Never commit or ingest private citizen names, phone numbers, Aadhaar numbers, individual PANs, residential addresses, private API credentials (`DATA_GOV_IN_API_KEY`, `VITE_*TOKEN*`), or private network addresses in code, fixtures, or logs. All text and upstream records must pass `@ashareeri/compliance`.
- **Verified Field Checks & Corrections:** Submit ground-truth asset observations strictly via the **Verified Field Check** Issue/PR template using auto-blurred **Panoramax** UUIDs and controlled factual enums (zero free-text commentary; requires a signed **2-of-N District Verifier Quorum**). Submit repair updates or statutory disputes via the **Record Correction / DSA Art. 16** template.
- Report security vulnerabilities or accidental PII exposures privately via [`SECURITY.md`](SECURITY.md).

## Pull Request Workflow

1. Create a focused topic branch from `main` (`feat/...`, `fix/...`, `docs/...`, `chore/...`, `ci/...`).
2. Keep commits atomic, use Conventional Commit headers (`feat:`, `fix:`, `docs:`, `ci:`, `refactor:`, `test:`), and sign all commits (`git config commit.gpgsign true`).
3. Run the repository's local build, linter, and unit-test suite before opening a pull request.
4. Open a pull request against `main` summarizing the problem, primary-source evidence, and verification output. All pull requests squash-merge onto `main` once `ci` and `security` checks pass.
