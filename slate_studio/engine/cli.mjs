#!/usr/bin/env node
// engine/cli.mjs — the `slate` CLI. Headless entry point for the engine.
//
// VERBS:
//   slate build <method> [--asset-base <url>] [--out <file>]
//       Render the method and ship a single paste-ready blob to dist/.
//   slate check
//       Parity gate: assert the Slate-dialect bridge handles the documented
//       idioms, and smoke-render the real method. Exits non-zero on failure.
//
// Run: node engine/cli.mjs <verb> ...   (or `npm run build` / `npm run check`)

// === IMPORTS ===
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, buildSlateView } from './build.mjs';
import { renderMethod, setActivePortal } from './load.mjs';
import { preprocessSlateDialect, renderSlate } from './render.mjs';
import { startStudio } from './studio.mjs';
import { scaffoldPortal, listPortalInstances } from './scaffold.mjs';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(ENGINE_DIR, '..');

// === ARG PARSING (tiny, no deps) ===
function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) flags[a.slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i];
    else positional.push(a);
  }
  return { positional, flags };
}

// === VERB: build ===
async function cmdBuild(positional, flags) {
  const method = positional[0] ?? 'primary';
  const res = await build(method, {
    assetBase: typeof flags['asset-base'] === 'string' ? flags['asset-base'] : undefined,
    outFile: typeof flags.out === 'string' ? flags.out : undefined
  });
  console.log(`✓ built ${method} → ${path.relative(PROJECT_ROOT, res.outFile)}`);
  console.log(`  ${res.bytes.toLocaleString()} bytes · output_type: ${res.outputType}`);
  if (res.assets.length) {
    console.log(`  ${res.assets.length} asset URL(s) referenced:`);
    for (const a of res.assets) console.log(`    ${a}`);
  }
  for (const w of res.warnings) console.log(`  ⚠ ${w}`);
  if (!res.warnings.length) console.log('  no warnings — paste-ready');
}

// === VERB: check (parity gate) ===
// Seed of the parity-fixture suite. Each case asserts the dialect preprocessor
// turns a Slate idiom into renderable canonical Liquid with the expected output.
const PARITY_FIXTURES = [
  {
    name: 'interpolation inside if-tag',
    template: `{% if {{major}} == 'Philosophy' %}phil{% else %}other{% endif %}`,
    context: { major: 'Philosophy' },
    expect: 'phil'
  },
  {
    name: 'contains gate (eFlash personalization)',
    template: `{% if interests contains 'football' %}go{% endif %}`,
    context: { interests: 'football,baseball' },
    expect: 'go'
  },
  {
    name: 'chained or',
    template: `{% if a or b or c %}y{% endif %}`,
    context: { a: false, b: true, c: false },
    expect: 'y'
  },
  {
    name: 'for over node with forloop.first',
    template: `{% for s in sports %}{% if forloop.first %}*{% endif %}{{ s }} {% endfor %}`,
    context: { sports: ['fb', 'vb'] },
    expect: '*fb vb' // output is "*fb vb " — the runner .trim()s before comparing
  },
  {
    name: 'empty-field idiom',
    template: `{% if {{note}} == '' %}empty{% else %}set{% endif %}`,
    context: { note: '' },
    expect: 'empty'
  },
  {
    name: 'hyphenated identity export (giving-existence)',
    template: `{% if giving-existence == '1' %}renew{% else %}new{% endif %}`,
    context: { 'giving-existence': '1', giving_existence: '1' },
    expect: 'renew'
  },
  {
    name: 'hyphen bridge leaves quoted hyphens alone',
    template: `{% assign v = "sport-" | append: slug %}{{ v }}`,
    context: { slug: 'football' },
    expect: 'sport-football'
  },
  {
    // The combined case Codex found: interpolation-in-tag ON a hyphenated export.
    // Slate accepts this; the old collapse left the {{ }} wrapped and liquidjs threw.
    name: 'interpolation-in-tag on a hyphenated export',
    template: `{% if {{ giving-existence }} == '1' %}donor{% else %}other{% endif %}`,
    context: { 'giving-existence': '1', giving_existence: '1' },
    expect: 'donor'
  },
  {
    name: 'nested hyphenated field aliases (row.giving-existence)',
    template: `{% for r in rows %}{{ r.giving-existence }}{% endfor %}`,
    context: { rows: [{ 'giving-existence': '1', giving_existence: '1' }] },
    expect: '1'
  }
];

async function cmdCheck() {
  let failed = 0;

  // 1) Dialect preprocessor must not mangle object blocks.
  const objSafe = preprocessSlateDialect(`{{ identity.firstName }}`);
  if (objSafe !== `{{ identity.firstName }}`) {
    console.log(`✗ preprocessor mangled an object block: ${objSafe}`);
    failed++;
  } else {
    console.log('✓ preprocessor leaves {{ }} object blocks untouched');
  }

  // 2) Parity fixtures: each Slate idiom renders to the expected output.
  for (const fx of PARITY_FIXTURES) {
    try {
      const out = (await renderSlate(fx.template, fx.context)).trim();
      if (out === fx.expect) {
        console.log(`✓ ${fx.name}`);
      } else {
        console.log(`✗ ${fx.name} — got "${out}", expected "${fx.expect}"`);
        failed++;
      }
    } catch (e) {
      console.log(`✗ ${fx.name} — threw: ${e?.message ?? e}`);
      failed++;
    }
  }

  // 3) Smoke: the giving-portal primary shell renders with its nav + AJAX content body.
  try {
    const { html } = await renderMethod('primary');
    if (html.length > 2000 && html.includes('content_body') && html.includes('Cause an Effect')) {
      console.log(`✓ Giving Portal shell smoke-renders (${html.length.toLocaleString()} chars)`);
    } else {
      console.log(`✗ Primary rendered but looks wrong (${html.length} chars)`);
      failed++;
    }
  } catch (e) {
    console.log(`✗ Primary failed to render: ${e?.message ?? e}`);
    failed++;
  }

  if (failed) {
    console.log(`\n${failed} check(s) failed.`);
    process.exit(1);
  }
  console.log('\nall checks passed.');
}

// === DISPATCH ===
const { positional, flags } = parseArgs(process.argv.slice(2));
const verb = positional.shift();

// Portal-aware: --portal <key> selects the instance (default: giving-portal). The studio
// verb manages the active portal per-request in-UI, so it does not need this.
if (typeof flags.portal === 'string') {
  try { setActivePortal(flags.portal); }
  catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }
}

switch (verb) {
  case 'build':
    await cmdBuild(positional, flags);
    break;
  case 'studio':
    startStudio(Number(flags.port) || 4500, { lan: !!flags.lan });
    break;
  case 'slate-view': {
    const method = positional[0] ?? 'primary';
    const res = await buildSlateView(method, {
      assetBase: typeof flags['asset-base'] === 'string' ? flags['asset-base'] : undefined,
      outFile: typeof flags.out === 'string' ? flags.out : undefined
    });
    console.log(`✓ Slate-ready view → ${path.relative(PROJECT_ROOT, res.outFile)}`);
    console.log(`  ${res.bytes.toLocaleString()} bytes`);
    console.log(`  LIVE Liquid preserved for Slate: ${res.liveTags.length} tag(s)`);
    for (const t of res.liveTags.slice(0, 8)) console.log(`    ${t}`);
    if (res.assets.length) console.log(`  ${res.assets.length} asset URL(s) need hosting (use --asset-base)`);
    for (const w of res.warnings) console.log(`  ⚠ ${w}`);
    break;
  }
  case 'check':
    await cmdCheck();
    break;
  case 'portals': {
    const rows = listPortalInstances();
    if (!rows.length) { console.log('no portals under portals/'); break; }
    console.log(`${rows.length} portal instance(s):\n`);
    for (const r of rows) {
      console.log(`  ${r.key.padEnd(20)} ${r.name}`);
      console.log(`  ${''.padEnd(20)} ${(r.url || '(no url)')}  · default: ${r.defaultMethod || '?'}  · synced: ${r.synced || 'unknown'}`);
    }
    break;
  }
  case 'new-portal': {
    const key = positional[0];
    if (!key) { console.error('usage: slate new-portal <key> [--name "Display Name"]'); process.exit(1); }
    try {
      const date = new Date().toISOString().slice(0, 10);
      const res = scaffoldPortal(key, { name: typeof flags.name === 'string' ? flags.name : undefined, date });
      console.log(`✓ scaffolded portal "${key}" → ${path.relative(PROJECT_ROOT, res.dir)}/`);
      for (const f of res.created) console.log(`    ${f}`);
      console.log(`\n  next: fill in README.md (purpose, live URL, Slate object IDs, last-synced),`);
      console.log(`        drop the real view/CSS/methods/queries in, then  node engine/cli.mjs studio`);
    } catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }
    break;
  }
  default:
    console.log(`slate — local Slate portal engine + institutional portal repository

usage:
  slate build <method> [--asset-base <url>] [--out <file>]   ship a paste-ready blob
  slate studio [--port N] [--lan]                            live editor + render (:4500)
  slate check                                                parity + smoke gate
  slate portals                                              list portal instances + sync dates
  slate new-portal <key> [--name "Name"]                     scaffold a new portal instance

portals live in portals/<key>/. See README.md and docs/PORTAL_MODEL.md.`);
    if (verb) process.exit(1);
}
