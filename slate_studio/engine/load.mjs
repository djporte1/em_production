// engine/load.mjs — view + mock-data loader (mirrors Slate's render flow).
//
// OWNS: resolving a method into its view + query exports + identity, merged
// into one render context, exactly the way Slate does at render time:
//
//   portal/methods/<name>.json   { view, queries[], output_type }
//   portal/queries/<name>.json   mock query OUTPUT (already render-shaped)
//   portal/content_blocks/*.html named content blocks (export-key = filename)
//   portal/views/<name>.liquid   the Slate Liquid template
//   portal/mock_data/identity.json   fixture for @identity
//
// Paths resolve relative to THIS module, not process.cwd(), so the CLI works
// from any directory. Ported from simulator/src/lib/viewLoader.ts (2026-06-08).

// === IMPORTS ===
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSlateLiquid, renderSlate } from './render.mjs';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));

// === PORTAL INSTANCES ===
// Each portal is a self-contained instance under portals/<key>/ (methods, views,
// queries, styles, portal.json) — mirroring Slate's object model. PORTAL_ROOT is a
// LIVE binding pointing at the ACTIVE instance; setActivePortal() repoints it so the
// CLI, build, and Studio all operate on exactly one portal at a time (no cross-portal
// bleed — that is the whole point of the instance split).
export const PORTALS_ROOT = path.resolve(ENGINE_DIR, '..', 'portals');
let activePortal = 'giving-portal';
export let PORTAL_ROOT = path.join(PORTALS_ROOT, activePortal);

/** Repoint PORTAL_ROOT at portals/<key>/. Throws if the instance does not exist. */
export function setActivePortal(key) {
  const root = path.join(PORTALS_ROOT, key);
  if (!fs.existsSync(root)) throw new Error(`Portal instance "${key}" not found at ${root}`);
  activePortal = key;
  PORTAL_ROOT = root;
  return PORTAL_ROOT;
}
export function getActivePortal() { return activePortal; }

/** List portal instances (folder names under portals/), with display name + default method from portal.json. */
export function listPortals() {
  if (!fs.existsSync(PORTALS_ROOT)) return [];
  return fs.readdirSync(PORTALS_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'))
    .map((d) => {
      let meta = {};
      const pj = path.join(PORTALS_ROOT, d.name, 'portal.json');
      if (fs.existsSync(pj)) { try { meta = JSON.parse(fs.readFileSync(pj, 'utf-8')); } catch { /* ignore */ } }
      return { key: d.name, name: meta.name || d.name, defaultMethod: meta.default_method || null };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
}

// === LOADERS ===

/** Load a method config. methods/<name>.json → { view, queries[], output_type }. */
export function loadMethod(methodName) {
  const file = path.join(PORTAL_ROOT, 'methods', `${methodName}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Method "${methodName}" not found at ${file}`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

/**
 * Add underscore aliases for any hyphenated Slate export name, so templates
 * authored with Slate's real names (`giving-existence`) resolve after the
 * dialect bridge rewrites them to `giving_existence`. Recurses into nested
 * objects and arrays so looped output nodes (`{{ row.giving-existence }}`)
 * alias too, not just top-level scalars. Mutates + returns the value.
 */
function withHyphenAliases(value) {
  if (Array.isArray(value)) {
    value.forEach(withHyphenAliases);
    return value;
  }
  if (value && typeof value === 'object') {
    for (const k of Object.keys(value)) {
      withHyphenAliases(value[k]);
      if (k.includes('-')) value[k.replace(/-/g, '_')] = value[k];
    }
  }
  return value;
}

/**
 * Load a query's mock result. queries/<name>.json holds output already shaped
 * like Slate's render-time exports (scalars as bare fields, looped output
 * nodes as keyed arrays). The `_comment` annotation is stripped.
 */
export function loadQuery(queryName) {
  const jsonFile = path.join(PORTAL_ROOT, 'queries', `${queryName}.json`);
  if (!fs.existsSync(jsonFile)) {
    throw new Error(`Query "${queryName}" not found at ${jsonFile}`);
  }
  const parsed = JSON.parse(fs.readFileSync(jsonFile, 'utf-8'));
  delete parsed._comment;
  return withHyphenAliases(parsed);
}

/** Read a view template's source. views/<name>.{liquid,html}. */
export function loadViewSource(viewName) {
  const candidates = [
    path.join(PORTAL_ROOT, 'views', `${viewName}.liquid`),
    path.join(PORTAL_ROOT, 'views', `${viewName}.html`)
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf-8');
  }
  throw new Error(`View "${viewName}" not found (tried .liquid + .html in ${path.join(PORTAL_ROOT, 'views')})`);
}

// === END-TO-END RENDER ===

/**
 * Render a portal method end-to-end. Mirrors Slate: resolve method → load
 * view + queries → merge query exports + identity into one flat context →
 * render through the Slate-dialect engine.
 * @returns {Promise<{ html: string, method: object }>}
 */
export async function renderMethod(methodName) {
  const method = loadMethod(methodName);
  const context = {};

  // Flat namespace, exactly like Slate at render time: identity exports
  // (preferred, sport, giving-existence, guid) and output nodes (ticketed_
  // sports[]) all live at the top level. method.queries lists which to pull.
  for (const queryName of method.queries) {
    Object.assign(context, loadQuery(queryName));
  }
  // Method config the view may reference (e.g. {{ page_title }}).
  context.page_title = method.page_title ?? '';

  const source = loadViewSource(method.view);
  // Resolve {{ "x" | snippet }} against the ACTIVE portal's views (not a hardcoded dir),
  // so each instance composes from its OWN copy/section views.
  const engine = createSlateLiquid({ snippetsDir: path.join(PORTAL_ROOT, 'views') });
  const html = await renderSlate(source, context, engine);
  return { html, method };
}
