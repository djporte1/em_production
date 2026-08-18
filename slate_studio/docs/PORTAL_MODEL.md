# Slate portal model

## Objects and wiring

A portal is a small graph:

```text
request ?cmd=<action>
        ↓
method JSON ── selects ──> view HTML/Liquid
     │
     └── attaches query output exposed as merge fields

portal.json supplies instance defaults; custom_css.css supplies portal-level styles.
```

Every reachable view needs method wiring. The method's `action` is the value requested by `?cmd=...`; its `view` names the template rendered; its `queries` list describes local mock data inputs.

## Output types represented here

- `default_branding` — top-level view wrapped by the Kent State framework in local preview.
- `framework_no_branding` — framework behavior without the default visual branding.
- `ajax_popup` — fragment output used for lazy-loaded sections and overlays.
- `no_branding` — bare output.

The Giving Portal uses `default_branding` for the shell and `ajax_popup` for tab fragments.

## Local engine behavior

- `engine/load.mjs` resolves a portal, method, view, and fixtures.
- `engine/render.mjs` renders the Slate-like Liquid dialect supported locally.
- `engine/branding.mjs` applies the local Default Branding wrapper.
- `engine/studio.mjs` serves the editor and preview.
- `engine/scaffold.mjs` creates a new portal folder.
- `engine/build.mjs` creates a reviewable, inlined artifact.

Local emulation covers only patterns represented in this project. It is not a complete Slate runtime.

## Safe learning loop

1. Trace the reference portal's method/view graph.
2. Scaffold a separate portal.
3. Copy an established pattern.
4. Add fabricated fixtures.
5. Preview desktop and mobile.
6. Run `npm run check`.
7. Document anything that must be confirmed in Slate.
8. Stop before production entry or activation.
