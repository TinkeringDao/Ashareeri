## Summary

<!-- Concise technical description of the problem, primary data sources, and change. -->

## Verification

- [ ] Build, linter, and unit tests pass locally (including `packages/compliance`)
- [ ] Commits are cryptographically signed
- [ ] All data connectors access only passive public endpoints with zero citizen PII (`@ashareeri/compliance` allowlist scrubber)
- [ ] Zero remote Google Fonts, tracking cookies/SDKs, local machine paths, or hijacked domains introduced (same-origin IP-stripped diagnostics comply with `LEGAL.md` § 7)
- [ ] UI copy (English & Malayalam) passes `assertFactualCopy` neutrality checks and external links include `rel="noopener noreferrer"`
- [ ] Contribution complies with [`CODE_OF_CONDUCT.md`](../CODE_OF_CONDUCT.md) and [`LEGAL.md`](../LEGAL.md)
