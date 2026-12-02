# Security Policy

## Reporting a Vulnerability

**Do not open a public issue for security or privacy reports.**

Report vulnerabilities or accidental PII exposures privately through GitHub Security Advisories:

- Open a private security advisory at https://github.com/pepijnfrenken/aerarium/security/advisories/new

### What to include

1. Affected file, script, or commit SHA
2. Class of issue (e.g., XSS in the static site, injection/parsing bug in ingestion scripts, or accidental exposure of donor street addresses/postcodes in published artifacts)
3. Minimal reproduction steps or proof of concept
4. Potential impact

## Scope

### In scope

- The `aerarium` Python package (`src/aerarium/`) and build/ingest scripts (`scripts/`)
- The published static pages and data payloads (`out/`)
- Privacy and redaction guarantees for donor records (e.g., preventing home addresses or postcodes from appearing in public outputs)

### Out of scope

- Upstream government portals, registers, or data feeds (`rijksfinancien.nl`, `partijfinanciering.nl`, `rekenkamer.nl`, `rijksoverheid.nl`, `opendata.cbs.nl`)
- Vulnerabilities solely in third-party dependencies (report upstream to the dependency maintainer)

## Supported Versions

Only the latest `main` branch (`0.1.x`) is actively maintained.

## Disclosure Timeline

- **Acknowledgment:** within 72 hours (best-effort)
- **Coordinated disclosure:** default 90-day embargo from initial report, or earlier once a fix is published

We do not currently offer a monetary bug bounty program.
