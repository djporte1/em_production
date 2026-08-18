# Security and privacy boundary

This package is safe to share because it is intentionally data-light.

## Included

- Email HTML modules and synthetic examples.
- Public Kent State URLs, branding references, and institutional unit contact details used in templates.
- A local portal renderer and a public-facing KSU Giving Portal structure.
- Fabricated or empty local fixtures.

## Excluded

- Git history and personal GitHub account configuration.
- SSH keys, deploy keys, passwords, API tokens, cookies, `.env` files, and credentials.
- Recipient, constituent, donor, student, gift, payment, or targeting exports.
- Internal test-recipient lists and private staff routing lists.
- Diaries, personal notes, machine paths, and unrelated projects.
- Live payment widgets, production form posts, and captured payment-runtime HTML.

## Daily handling

- Use invented names such as `Alex Example` and clearly fake identifiers in fixtures.
- Do not paste real exports into an AI conversation or repository. Reduce the shape to fabricated rows first.
- Do not commit `email/work/`, downloaded wireframes, raw references, screenshots, or exports.
- Review anything pasted from a browser for query strings, secure links, GUIDs, session values, and tracking wrappers.
- Keep Slate Studio bound to localhost. Trusted-LAN mode is opt-in and still must not contain real data.

## If sensitive data is found

Stop using the affected copy, remove it from the working tree, rotate any exposed credential first, and tell the repository owner. If it was committed, coordinate history cleanup rather than relying on a normal deletion commit.
