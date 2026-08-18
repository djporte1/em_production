# Package provenance and scope

Prepared in August 2026 from three local reference sets:

- The prior Kent State handoff ZIP.
- The current KSU email-production workbench, including recent production lessons and canonical modules.
- The local Slate Studio engine and its KSU Giving Portal reference instance.

Only the reusable operational layer was retained. The package deliberately excludes working-project folders, archives, production exports, private notes, trackers, Git metadata, unrelated portals, dependency folders, and captured live payment/form runtime.

## Email decisions carried forward

- Canonical module structure outranks structural deviations in old references.
- Outlook CTAs require matching VML and standard variants.
- Explicit table-row spacers are more reliable than empty paragraphs.
- Copy, link, and image paths must be extracted rather than inferred.
- Inline text links use a strong, underlined Kent-blue treatment.
- One-off messages normally omit the newsletter-only footer image unless the brief says otherwise.
- QA includes forbidden-pattern scanning, CTA parity, alt coverage, conditional-comment balance, copy comparison, and desktop/mobile visual review.

## Slate Studio decisions carried forward

- One folder per portal with methods, views, queries, styles, and `portal.json`.
- Only the KSU Giving Portal is included.
- The primary shell uses Default Branding; tab content is represented as AJAX fragments.
- The local engine is not a production connector and never writes to Slate.
- The Search All Funds/payment experience is a safe mock, not a captured live form.
