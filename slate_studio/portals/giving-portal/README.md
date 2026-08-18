# Cause an Effect — KSU Giving Portal reference

**Key:** `giving-portal`

**Public URL:** `https://connect.kent.edu/portal/giving-portal`

**Reference reviewed:** 2026-08-18

This folder is a local learning and prototyping snapshot. Slate remains the source of truth.

## Structure

- `primary` → `navigation`: Default Branding shell.
- `causes` → `causes`: AJAX cause grid.
- `colleges` → `colleges`: AJAX college/program grid.
- `search` → `search`: inert local mock of the search experience.
- `styles/custom_css.css`: portal-level visual rules.

## Deliberate safety transformation

The live Search All Funds experience is form- and payment-backed. Its rendered runtime is not included. The local search view contains fabricated results, has no form action, and cannot submit or process gifts.

The Studio also blocks external navigation and form submission in preview. Public links and image URLs remain visible in source for architectural study.

## Round-trip caution

Do not paste the local search mock into Slate. If production work is requested, re-open the live builder, confirm the current source, obtain review, and treat entry into Slate as a separate production action.
