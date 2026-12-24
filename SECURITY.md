# Security Policy

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report potential issues privately through GitHub Security Advisories on this repository or by contacting the maintainer directly (`vishnukothakapu`).

Please include:

- A concise description of the issue and its potential impact.
- Reproduction steps or a minimal proof of concept.
- Affected version or commit hash.

## Security Guarantees

Merge Café is designed with defense-in-depth for untrusted GitHub profile inputs:

- **Zero JavaScript** inside generated SVGs (pure SVG paths + CSS `@keyframes`).
- **No external requests, fonts, images, or `<foreignObject>`** inside generated SVGs.
- **Strict XML escaping, length bounds, hex color validation, and character allow-lists** for all GitHub-provided strings (usernames, labels, café titles).
- **Safe repository-relative paths** enforced by the GitHub Action runner.
- **No private repository fetching or rendering** by default.
- **Secret redaction** on API error messages and logs.
- **Zero third-party telemetry or central databases.**
