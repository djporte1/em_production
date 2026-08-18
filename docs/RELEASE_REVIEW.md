# Release review

**Review date:** 2026-08-18

**Intended audience:** Kent State email-production GA/worker using Codex or Claude

## Scope review

Included only:

- Current reusable email modules.
- A concise current workflow and QA checklist.
- Two synthetic email examples.
- A standard-library email QA tool and project scaffold.
- A local Slate Studio engine.
- One sanitized portal reference: KSU Giving Portal.
- Identity-neutral GitHub setup and ownership guidance.

Excluded:

- Prior ZIP metadata and nested Git history.
- Personal account names, machine paths, internal routing lists, diaries, and private notes.
- Working-project folders, archives, trackers, production exports, and unrelated repositories.
- Real recipient, constituent, donor, student, gift, or payment data.
- Credentials, deploy keys, environment files, tokens, and live payment/form runtime.
- Every Slate portal except the KSU Giving Portal.
- `node_modules` and generated build output.

## Verification completed

- Whole-package privacy audit: PASS, zero warnings.
- Synthetic email static QA: PASS for both examples.
- Python tools compile and scaffold valid project IDs; invalid IDs fail closed.
- `npm install --package-lock-only`: zero vulnerabilities reported.
- Slate Studio engine parity and Giving Portal smoke checks: PASS.
- Local HTTP smoke test on an alternate localhost port: PASS for the editor, portal list, branded shell, and search fragment.
- Search fragment contains no form action, payment widget, production key, or payment runtime.
- Package tree contains no `.git`, `node_modules`, `__MACOSX`, `.DS_Store`, `.env`, key file, nested archive, or Python cache directory.

## Remote repository state

This package is deliberately unattached to GitHub so no personal account or deploy-key configuration crosses into the handoff. See `GITHUB_HANDOFF.md` for the clean institutional setup path.
