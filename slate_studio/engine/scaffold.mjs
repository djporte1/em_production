// engine/scaffold.mjs — create + list portal instances.
//
// OWNS: the "new-portal" motion. A portal is a self-contained instance under
// portals/<key>/ (portal.json + methods/ + queries/ + views/ + styles/ + README).
// This makes onboarding a Slate portal into the repo a single, repeatable command
// so the corpus stays consistent — the whole point of the institutional repo.
//
// No deps. Used by cli.mjs (`slate new-portal <key>`, `slate portals`).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));
export const PORTALS_DIR = path.resolve(ENGINE_DIR, '..', 'portals');

const KEY_RE = /^[a-z0-9][a-z0-9-]*$/; // slug: lowercase, digits, hyphens

/** All portal instances with their portal.json meta + README last-synced date. */
export function listPortalInstances() {
  if (!fs.existsSync(PORTALS_DIR)) return [];
  return fs.readdirSync(PORTALS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'))
    .map((d) => {
      const dir = path.join(PORTALS_DIR, d.name);
      let meta = {};
      const pj = path.join(dir, 'portal.json');
      if (fs.existsSync(pj)) { try { meta = JSON.parse(fs.readFileSync(pj, 'utf-8')); } catch { /* ignore */ } }
      let synced = '';
      const rm = path.join(dir, 'README.md');
      if (fs.existsSync(rm)) {
        const m = /last[ _-]?synced[^\n]*?([0-9]{4}-[0-9]{2}-[0-9]{2})/i.exec(fs.readFileSync(rm, 'utf-8'));
        if (m) synced = m[1];
      }
      return { key: d.name, name: meta.name || d.name, url: meta.url || '', defaultMethod: meta.default_method || '', synced };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
}

const README_TEMPLATE = (key, name, dateISO) => `# ${name} — Slate portal

**Key:** \`${key}\`
**Live URL:** TODO (https://connect.kent.edu/portal/${key})
**Owner:** TODO
**Last synced from Slate:** ${dateISO}   <!-- bump this whenever you re-pull from Slate -->

> Slate is the source of truth; this folder is a snapshot for local render + edit.
> Keep the "Last synced" date honest so staleness is visible.

## What it is
TODO — one-paragraph purpose.

## Slate object IDs (for re-sync)
- Method(s): TODO (GUID per method)
- Query/queries: TODO (Configurable Joins base / query name)

## Structure
- \`portal.json\` — instance config (default method/view, scope, security, output_type, custom_css)
- \`methods/\` — Slate Portal Methods (GET/POST, view, queries[])
- \`queries/\` — query exports as **representative/mock data** (see DATA below)
- \`views/\` — the Liquid views (the paste artifact lives here)
- \`styles/\` — portal Custom CSS (Slate's Custom CSS field)

## DATA — PII discipline
Query JSON in this folder must hold **mock or already-public** data only — never a raw
Slate export of real constituents (no emails, Banner IDs, gift data). This repo is shared
institutional knowledge. Use fixtures (e.g. "Flash" the mock donor) for anything sensitive.

## Gotchas
TODO — anything hard-won (Outlook quirks, framework overrides, output_type, etc.)
`;

/**
 * Create a new portal instance skeleton under portals/<key>/.
 * Returns { dir, created } or throws on bad key / existing instance.
 */
export function scaffoldPortal(key, opts = {}) {
  if (!KEY_RE.test(key)) throw new Error(`bad portal key "${key}" — use lowercase letters, digits, hyphens (e.g. my-portal)`);
  const dir = path.join(PORTALS_DIR, key);
  if (fs.existsSync(dir)) throw new Error(`portal "${key}" already exists at ${dir}`);

  const name = opts.name || key.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const dateISO = opts.date || 'TODO';   // caller passes a real date (engine can't call Date.now in some contexts)

  for (const sub of ['methods', 'queries', 'views', 'styles']) fs.mkdirSync(path.join(dir, sub), { recursive: true });

  fs.writeFileSync(path.join(dir, 'portal.json'), JSON.stringify({
    key, name,
    default_method: 'Default',
    default_view: 'Default',
    scope: 'Anonymous/Guest',
    security_type: 'Anonymous/Guest',
    output_type: 'default_branding',
    url: `https://connect.kent.edu/portal/${key}`,
    custom_css: 'styles/custom_css.css',
    _comment: `${name} — self-contained Slate portal instance. Its own instance; never mixed into another portal.`
  }, null, 2) + '\n');

  fs.writeFileSync(path.join(dir, 'methods', 'Default.json'), JSON.stringify({
    status: 'Active', name: 'Default', type: 'GET',
    output_type: 'default_branding', page_title: name,
    action: key, view: 'Default', queries: ['main'],
    _comment: 'Default GET method. Replace queries[]/view with the real Slate method.'
  }, null, 2) + '\n');

  fs.writeFileSync(path.join(dir, 'queries', 'main.json'),
    JSON.stringify({ _comment: 'Representative/mock query output — NOT a raw export. Replace with render-shaped data.', main: [] }, null, 2) + '\n');

  fs.writeFileSync(path.join(dir, 'styles', 'custom_css.css'),
    `/* ${name} — portal Custom CSS (Slate's Custom CSS field). The view links this via /styles/custom_css.css. */\n`);

  fs.writeFileSync(path.join(dir, 'views', 'Default.html'),
    `<html xmlns="http://www.w3.org/1999/xhtml">\n  <head>\n    <title>${name}</title>\n` +
    `    <link rel="stylesheet" href="/styles/custom_css.css" />\n  </head>\n  <body>\n` +
    `    <h1>${name}</h1>\n    <p>Scaffolded portal — replace this view with the real Slate view.</p>\n  </body>\n</html>\n`);

  fs.writeFileSync(path.join(dir, 'README.md'), README_TEMPLATE(key, name, dateISO));

  return { dir, created: ['portal.json', 'methods/Default.json', 'queries/main.json', 'styles/custom_css.css', 'views/Default.html', 'README.md'] };
}
