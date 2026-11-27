# Security Policy

## Supported Versions

Security updates are applied to the latest state of the default branch (`main`) of `Ashareeri`.

| Branch / Version | Supported |
| :--- | :--- |
| `main` (HEAD) | Yes |
| Historical tags / feature branches | No |

## Reporting a Vulnerability or PII Exposure

Do **not** open a public GitHub issue for suspected security vulnerabilities, credential leaks, SSRF/proxy abuse, or accidental personal data (PII) exposure from an upstream public dataset.

1. **GitHub Security Advisories (Preferred):** Submit a report directly via the repository's **Security -> Report a vulnerability** tab.
2. **Maintainer Contact:** Reports are reviewed by `@TinkeringDao` via GitHub Security Advisories.

### Required Report Details

- Affected component, commit SHA, and connector or endpoint path.
- Minimal deterministic reproduction steps or affected upstream record reference (with any citizen PII redacted).
- Assessment of impact, privilege boundary crossed, and blast radius.

## Legal & Safe-Harbor Boundaries

All security testing and connector development must comply with [`LEGAL.md`](./LEGAL.md):

- **Passive Public Endpoints Only:** Never bypass authentication, CAPTCHAs, or rate limits on any government or third-party portal (`18 U.S.C. § 1030 (CFAA)`, India `IT Act, 2000 §§ 43, 66`).
- **Zero Citizen PII:** Never include private individual details, phone numbers, Aadhaar numbers, or private IP cameras in issues, fixtures, or pull requests.

## Disclosure & Notice-and-Action SLA

Reports are triaged upon receipt. Substantiated personal-data (PII) redaction requests and statutory **EU Digital Services Act (Art. 16)** notices receive provisional masking or correction within **72 hours**. Once a security fix or redaction is verified and merged to `main`, coordinated disclosure is published via a GitHub Security Advisory.
