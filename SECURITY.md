# Security policy

## Reporting a vulnerability

Please report security issues **privately** through [GitHub security advisories](https://github.com/wunianze666-netizen/parachute/security/advisories/new). Do not open a public issue.

Examples of what counts:

- Any way the website, the installed app, the extension, the CLI or the MCP server sends user text, images or placeholder mappings anywhere.
- A pasted page or image that runs script or makes network requests (the Scanner renders pasted pages in a sandboxed iframe with a blocking CSP).
- The extension reading pages it should not, or leaking data between tabs.
- `parachute setup` writing outside the client config files it lists, or corrupting them.

We aim to reply within 7 days and to fix confirmed issues within 30 days. We will credit you in the release notes unless you ask us not to.

## Not a vulnerability

A **miss** (private data or a hidden instruction that Parachute does not catch) is expected sometimes and is not a security vulnerability. Please report it publicly with the [bypass template](https://github.com/wunianze666-netizen/parachute/issues/new?template=bypass.yml), using fake data. See the limits in the README.

## Supported versions

Only the latest release gets fixes.
