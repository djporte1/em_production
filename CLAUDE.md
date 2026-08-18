# Email Production — AI assistant orientation

This is a local workbench for two related jobs:

- `email/`: produce Slate-ready Kent State HTML emails from supplied wireframes and canonical modules.
- `slate_studio/`: learn and prototype Slate portals locally, using the KSU Giving Portal as the only reference instance.

## Core rules

1. Slate is the production source of truth. Local changes do not publish anything.
2. Never invent copy, links, image names, audience rules, account details, or undocumented Slate behavior.
3. Never store recipient lists, constituent/student/donor records, gift/payment data, credentials, tokens, `.env` files, personal routing lists, or absolute user paths.
4. Email builds start from `email/modules/`; a past email does not outrank the canonical module structure.
5. Preserve Outlook VML, table structure, responsive classes, and matching URLs/labels across CTA variants.
6. Leave the hidden HTML preheader empty; set preview text in the Slate mailing envelope.
7. Do not add UTM parameters, Safe Links wrappers, Google redirect wrappers, or machine-specific shortcuts.
8. Slate Liquid is not assumed to match Shopify Liquid. Use syntax with known production precedent or require a Slate test render.
9. Portal fixtures use obviously fabricated data only. The local KSU Giving Portal search/payment experience is intentionally inert.
10. Stop before sending, scheduling, publishing, activating, or pasting into production. Deliver a reviewed artifact and a concise list of open items.

## Required reading by task

- Email: `email/docs/WORKFLOW.md` and `email/docs/QA_CHECKLIST.md`.
- Portal: `slate_studio/README.md` and `slate_studio/docs/PORTAL_MODEL.md`.
- GitHub setup or ownership: `docs/GITHUB_HANDOFF.md`.
- Data handling: `SECURITY.md`.

Before handoff, run `python3 tools/privacy_audit.py .` and the relevant QA command.
