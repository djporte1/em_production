// engine/render.mjs — Slate-dialect Liquid renderer (the engine core).
//
// OWNS: turning a Slate-flavored Liquid string + a context object into HTML.
// This is the single source of truth for rendering. The Astro dev shell and
// the headless `slate build` CLI both import THIS module — there is no second
// renderer to drift out of sync.
//
// Slate's portal templating is Liquid with a small set of divergences from
// canonical (Shopify) Liquid. The dominant one, confirmed against KSU
// production eFlash + crowdfunding-portal views:
//
//   Slate allows interpolation INSIDE a tag:   {% if {{major}} == 'X' %}
//   Canonical Liquid requires the bare name:   {% if major == 'X' %}
//
// Strategy: a small preprocessor lifts the double-brace interpolation out of
// {% ... %} tags, then liquidjs (battle-tested, Shopify-compatible) renders
// the rest. Two extra filters match Slate: `| snippet: "Name"` and `| rawhtml`.
//
// Ported from simulator/src/lib/slateLiquid.ts (2026-06-08) as plain ESM so the
// engine no longer depends on Astro's TS pipeline.

// === IMPORTS ===
import { Liquid } from 'liquidjs';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));
// Every HTML fragment the primary view pulls in is a "view" (Slate's model).
// The | snippet filter resolves names against portal/views/.
const DEFAULT_SNIPPETS_DIR = path.resolve(ENGINE_DIR, '..', 'portal', 'views');

// === DIALECT BRIDGE ===

/**
 * Bridge Slate's HYPHENATED export names (e.g. `giving-existence`, the real
 * identity export used in production) into valid canonical-Liquid identifiers.
 * Canonical Liquid reads `giving-existence` as subtraction; Slate treats it as
 * one name. We convert hyphenated identifiers to underscore form INSIDE Liquid
 * delimiters only — quoted strings are left alone (so `"sport-" | append` is
 * safe) and spaced arithmetic (`x - y`) never matches. The loader exposes the
 * same underscore alias on the context so the rename resolves.
 */
function bridgeHyphenIdentifiers(region) {
  return region.replace(/'[^']*'|"[^"]*"|[A-Za-z_]\w*(?:-\w+)+/g, (m) => {
    if (m[0] === "'" || m[0] === '"') return m; // quoted literal — untouched
    return m.replace(/-/g, '_');
  });
}

/**
 * Preprocess Slate-dialect Liquid into canonical Liquid. Two passes:
 *   1) {% tags %}: collapse `{% if {{x}} %}` → `{% if x %}`, then bridge hyphens.
 *   2) {{ objects }}: bridge hyphenated identifiers.
 * Never touches literal HTML outside Liquid delimiters.
 */
export function preprocessSlateDialect(source) {
  source = source.replace(/\{%([^%]*)%\}/g, (_full, body) => {
    // Unwrap ANY `{{ expr }}` inside the tag to its inner expression — not just
    // bare identifiers. This handles Slate's interpolation-in-tag on hyphenated
    // exports (`{% if {{ giving-existence }} == '1' %}`) and filtered values,
    // which the old bare-identifier-only collapse left wrapped (and liquidjs
    // then rejected). bridgeHyphenIdentifiers runs after, so giving-existence
    // becomes giving_existence and resolves against the aliased context.
    const collapsed = body.replace(/\{\{\s*([^}]+?)\s*\}\}/g, '$1');
    return `{%${bridgeHyphenIdentifiers(collapsed)}%}`;
  });
  source = source.replace(/\{\{([^}]*)\}\}/g, (_full, body) => `{{${bridgeHyphenIdentifiers(body)}}}`);
  return source;
}

// === ENGINE FACTORY ===

/**
 * Build a Liquid engine configured for Slate-dialect rendering.
 * @param {{ snippetsDir?: string }} opts
 */
export function createSlateLiquid(opts = {}) {
  const engine = new Liquid({
    strictFilters: false,
    strictVariables: false,
    cache: false // dev + build: always re-read templates
  });

  const snippetsDir = opts.snippetsDir ?? DEFAULT_SNIPPETS_DIR;

  // Depth guard. Liquid evaluates inside HTML comments too (so does Slate), so
  // a stray `{{ "self" | snippet }}` in a doc comment would recurse forever and
  // OOM. This turns runaway recursion into a clear, bounded error instead.
  const MAX_SNIPPET_DEPTH = 20;
  let depth = 0;

  // | snippet: "Name" — load + render a named snippet from disk. Mirrors
  // Slate: the name is a lookup key, the contents render through the same
  // engine against the parent context (snippets may contain Liquid).
  engine.registerFilter('snippet', async function (name) {
    if (depth >= MAX_SNIPPET_DEPTH) {
      return `<!-- snippet "${name}" exceeded max include depth (${MAX_SNIPPET_DEPTH}) — likely recursion -->`;
    }
    // Allowlist the name: snippets are flat files in one dir, never paths.
    // Without this, `{{ "../../secret" | snippet }}` could read any .html on disk.
    if (!/^[A-Za-z0-9_-]+$/.test(String(name))) {
      return `<!-- snippet "${name}" rejected: invalid name -->`;
    }
    const file = path.join(snippetsDir, `${name}.html`);
    if (!fs.existsSync(file)) {
      return `<!-- snippet "${name}" not found -->`;
    }
    const src = await fs.promises.readFile(file, 'utf-8');
    const processed = preprocessSlateDialect(src);
    depth++;
    try {
      return await engine.parseAndRender(processed, this.context.getAll());
    } finally {
      depth--;
    }
  });

  // | rawhtml — explicit pass-through. liquidjs already returns raw HTML for
  // {{ }} (no auto-escape); the filter exists so views that opt into it read
  // correctly when pasted into Slate.
  engine.registerFilter('rawhtml', (v) => v);

  return engine;
}

// === CONVENIENCE WRAPPER ===

/**
 * Render a Slate-dialect Liquid string with a context object.
 * @param {string} source
 * @param {Record<string, any>} context
 * @param {import('liquidjs').Liquid} [engine]
 */
export async function renderSlate(source, context, engine) {
  const liquid = engine ?? createSlateLiquid();
  const processed = preprocessSlateDialect(source);
  return liquid.parseAndRender(processed, context);
}
