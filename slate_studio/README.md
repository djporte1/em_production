# KSU Slate Studio

A local engine and browser editor for learning, discussing, and prototyping Slate portals without changing production.

This package contains exactly one reference instance: the public-facing KSU Giving Portal structure.

## Requirements

- Node.js 18 or newer
- A modern browser
- Internet access for the first `npm install` and for public fonts/images used by the reference portal

No Slate credentials are used or needed.

## Setup and run

```bash
npm install
npm run check
npm run studio
```

Open `http://localhost:4500`.

The Studio binds to `127.0.0.1` by default. It edits only files under the selected local portal folder. Preview-time guards block external link navigation and form submission.

## What the editor shows

| Slate object | Local location |
|---|---|
| Portal settings | `portals/<key>/portal.json` |
| Methods | `portals/<key>/methods/*.json` |
| Views | `portals/<key>/views/*.html` |
| Query fixtures | `portals/<key>/queries/*.json` |
| Custom CSS | `portals/<key>/styles/custom_css.css` |

The KSU Giving Portal demonstrates a common shell-and-fragments architecture:

- `primary` → `navigation` is the Default Branding shell.
- `causes`, `colleges`, and `search` are AJAX fragments loaded into the shell.
- The search fragment is a deliberately inert mock. No payment widget or production form action is included.

## Ask questions

Open this directory in Codex or Claude and ask, for example:

- “Trace what happens when the Colleges tab is selected.”
- “Explain which output type each method uses.”
- “Scaffold a local portal called volunteer-demo with a shell and one fragment.”
- “Compare my new method/view wiring to the Giving Portal pattern.”

Answers should be grounded in this repository. Behavior not represented here must be confirmed in the live Slate builder.

## Prototype a new portal

```bash
node engine/cli.mjs new-portal volunteer-demo --name "Volunteer Demo"
node engine/cli.mjs portals
npm run studio
```

Use fabricated query fixtures only. A local prototype does not create or update a Slate portal.

## Useful commands

```bash
node engine/cli.mjs --help
node engine/cli.mjs portals
node engine/cli.mjs check
node engine/cli.mjs build primary --portal giving-portal
```

The build output is a review artifact, not authorization to paste it into production.
