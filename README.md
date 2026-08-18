# Email Production

A clean, local-first workbench for Kent State HTML email production and Slate portal prototyping.

## Start here

1. Open this folder in Codex or Claude.
2. Read `AGENTS.md` (Codex) or `CLAUDE.md` (Claude). Both carry the same operating rules.
3. For an email, work in `email/` and follow `email/docs/WORKFLOW.md`.
4. For a portal question or prototype, work in `slate_studio/` and follow `slate_studio/README.md`.

## What is included

```text
email_production/
├── email/                 Email modules, synthetic examples, workflow, and QA tools
├── slate_studio/          Local Slate portal engine and browser editor
│   └── portals/
│       └── giving-portal/ KSU Giving Portal reference instance only
├── docs/                  GitHub ownership and package provenance notes
├── tools/                 Whole-package privacy and secret audit
├── AGENTS.md              Codex instructions
├── CLAUDE.md              Claude instructions
└── SECURITY.md            Data-handling boundary
```

## First verification

From this directory:

```bash
python3 tools/privacy_audit.py .
python3 email/tools/email_qa.py email/examples/*.html
cd slate_studio
npm install
npm run check
npm run studio
```

Open `http://localhost:4500` for Slate Studio. It binds to localhost by default.

## Working boundary

- Slate remains the production system of record.
- Local email and portal files are drafts until reviewed and deliberately pasted into Slate.
- The package never connects to Slate APIs and contains no credentials.
- Use fabricated data in every local portal query fixture.
- Do not add real recipient lists, exports, screenshots containing records, or private staff routing lists.
