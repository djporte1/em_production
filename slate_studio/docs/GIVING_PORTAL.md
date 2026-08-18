# KSU Giving Portal reference

The included portal is a local structural reference for `https://connect.kent.edu/portal/giving-portal`.

## Graph

| Method | Output | View | Purpose |
|---|---|---|---|
| `primary` | Default Branding | `navigation` | Header, tab controls, fragment target |
| `causes` | AJAX Popup | `causes` | Cause tile grid |
| `colleges` | AJAX Popup | `colleges` | College/program tile grid |
| `search` | AJAX Popup | `search` | Safe local search-form mock |

There are no local query fixtures in this reference instance.

## Local transformations

- The navigation view links the local stylesheet explicitly. Slate applies portal Custom CSS through its own configuration.
- Slate's framework methods are emulated in preview so `FW.Lazy.Fetch("?cmd=...")` can load local fragments.
- External navigation and form submission are blocked in preview.
- Search/payment runtime is not mirrored. The local `search.html` teaches layout and interaction boundaries with fabricated rows only.

## Sync discipline

The live Slate portal remains authoritative. If the team deliberately re-syncs public source:

1. Copy only portal configuration, methods, views, and CSS needed for understanding or development.
2. Do not save rendered payment widgets, session markup, live form posts, runtime keys, or private records.
3. Replace query output with fabricated fixtures.
4. Record every local-only transformation in the portal README.
5. Run the package privacy audit before committing.
