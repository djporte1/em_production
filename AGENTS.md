# Email Production — agent operating guide

## Mission

Help a Kent State email-production GA build reliable Slate-ready HTML emails and learn or prototype Slate portals locally.

## Boundaries

- Slate is the production system of record. Local files are working copies.
- Never send, schedule, publish, activate, or paste into production on the user's behalf.
- Never invent copy, URLs, image filenames, audience rules, sender details, or Slate behavior.
- Never store real recipient, constituent, student, donor, gift, or payment data in this repository.
- Never add credentials, private keys, tokens, `.env` files, personal routing lists, or machine-specific paths.
- Treat reference emails as evidence for tone and content, not as authority over the canonical modules.
- Treat the KSU Giving Portal copy as a local learning snapshot. The live portal remains authoritative.

## Email work

1. Read `email/docs/WORKFLOW.md` and `email/docs/QA_CHECKLIST.md`.
2. Extract all copy, links, images, envelope fields, and audience requirements from the supplied brief or wireframe.
3. Build from `email/modules/`. Preserve table structure, Outlook conditionals, and responsive classes.
4. Keep the HTML preheader container empty; Slate owns the preheader text.
5. Do not add UTM parameters. Slate may append campaign tracking.
6. Every CTA button needs matching Outlook VML and standard HTML links.
7. Use explicit table-row spacers; do not use empty paragraphs for layout.
8. Run `python3 email/tools/email_qa.py PATH.html` and complete the manual checklist before handoff.
9. Report unresolved placeholders, unverified links, missing images, and assumptions. Do not hide them.

## Slate Studio work

1. Read `slate_studio/README.md` and `slate_studio/docs/PORTAL_MODEL.md`.
2. Answer portal questions from repository evidence. If behavior is not represented here, say it must be confirmed in Slate.
3. Prototype with `node engine/cli.mjs new-portal KEY --name "Display Name"`.
4. Use fabricated query fixtures only.
5. Keep the server on localhost unless the user explicitly requests trusted-LAN testing.
6. Local edits never change production. Produce reviewable artifacts and stop before production actions.

## Before sharing or committing

Run:

```bash
python3 tools/privacy_audit.py .
```

Resolve every failure. Review warnings rather than automatically suppressing them.
