# Slate Studio security posture

## Local-only by default

The Studio binds to localhost and has no authentication because it is intended for one local user. Do not expose it through a public tunnel. Trusted-LAN mode is opt-in and should be used only when the repository contains fabricated data.

## No production connector

The engine reads and writes local files only. It does not authenticate to Slate, call Slate APIs, or publish changes. Public image/font URLs in the reference portal may load in the browser.

## Preview safety

The preview emulation blocks:

- External-link navigation from rendered portal content.
- Form submission.

The KSU Giving Portal's Search All Funds tab is an inert local mock. Captured production form actions, payment widgets, client keys, and runtime identifiers are deliberately excluded.

## File boundary

Read/write requests are resolved inside the active `portals/<key>/` directory. Path traversal is refused. Cross-origin write requests are refused.

## Data boundary

Use invented rows only in `queries/*.json`. Never add names, emails, Banner IDs, gifts, addresses, recipient lists, session URLs, payment details, or exported records.
