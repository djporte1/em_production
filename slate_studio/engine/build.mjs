// engine/build.mjs — THE SHIPPER. Render a method, then collapse it into a
// single self-contained HTML/Liquid blob ready to paste into Slate's portal
// view editor.
//
// WHY THIS EXISTS (the whole point of the engine):
// A Slate view is ONE html/liquid blob with INLINE <style> and <script>. The
// local dev shape links external /styles/program.css + /scripts/program.js so
// we can author at modern-web speed with hot reload. Those external links do
// not exist in Slate — paste the dev view as-is and you get an unstyled, dead
// page. This module is the bridge: it inlines the CSS and JS and reports every
// asset URL that still needs a real Slate-hosted home, producing the exact
// artifact that drops into Slate and reproduces what you see locally.
//
// NOTE ON SNIPPETS: the `| snippet` filter already inlines header/nav/sport
// sections at render time, so the rendered HTML has no snippet indirection
// left — only the <link>/<script>/asset references remain to resolve.

// === IMPORTS ===
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMethod, loadMethod, loadViewSource, PORTAL_ROOT } from './load.mjs';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(ENGINE_DIR, '..');

// CSS is PER-PORTAL: the active instance's styles/custom_css_rules.css (resolved at
// call time off the live PORTAL_ROOT). JS still lives in the shared dev shell for now.
const cssPath = () => path.join(PORTAL_ROOT, 'styles', 'custom_css_rules.css');
const JS_PATH = path.join(PROJECT_ROOT, 'simulator', 'public', 'scripts', 'program.js');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');

// === HELPERS ===

/**
 * Strip HTML comments from the shipped blob. Slate evaluates Liquid INSIDE
 * comments, so a comment containing `{{ }}` / `{% %}` can execute (or recurse)
 * in production. Doc comments also have no business in the paste artifact.
 * IE conditional comments (`<!--[if ...]>`) are preserved.
 */
function stripHtmlComments(html) {
  return html.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
}

/** Replace `<link rel="stylesheet" href="...<basename>">` with an inline <style>. */
function inlineStylesheet(html, basename, css) {
  const linkRe = new RegExp(
    `<link\\b[^>]*href=["'][^"']*${basename.replace('.', '\\.')}["'][^>]*>`,
    'i'
  );
  // Escape `</style` so a stray sequence in the CSS can't close the block early.
  const styleBlock = `<style>\n${css.trim().replace(/<\/style/gi, '<\\/style')}\n</style>`;
  if (!linkRe.test(html)) return { html, replaced: false };
  return { html: html.replace(linkRe, styleBlock), replaced: true };
}

/** Replace `<script src="...<basename>"...></script>` with an inline <script>. */
function inlineScript(html, basename, js) {
  const scriptRe = new RegExp(
    `<script\\b[^>]*src=["'][^"']*${basename.replace('.', '\\.')}["'][^>]*>\\s*</script>`,
    'i'
  );
  // Escape `</script` so a string/comment in the JS can't terminate the block.
  const scriptBlock = `<script>\n${js.trim().replace(/<\/script/gi, '<\\/script')}\n</script>`;
  if (!scriptRe.test(html)) return { html, replaced: false };
  return { html: html.replace(scriptRe, scriptBlock), replaced: true };
}

/** Collect every distinct /assets/... URL referenced in the blob. */
function collectAssetUrls(html) {
  const urls = new Set();
  for (const m of html.matchAll(/\/assets\/[^"')\s]+/g)) urls.add(m[0]);
  return [...urls].sort();
}

/** Rewrite the /assets prefix to a hosted base, if one was provided. */
function rewriteAssetBase(html, assetBase) {
  if (!assetBase) return html;
  const base = assetBase.replace(/\/$/, '');
  return html.replaceAll('/assets/', `${base}/`);
}

// === BUILD ===

/**
 * Render + inline a method into a single self-contained blob, IN MEMORY.
 * This is the pure core — no disk write. `build()` wraps it to ship a file;
 * the Studio calls it directly to preview the exact paste artifact live.
 * @param {string} methodName
 * @param {{ assetBase?: string }} opts
 * @returns {Promise<{ html: string, warnings: string[], assets: string[], outputType: string }>}
 */
export async function buildBlob(methodName, opts = {}) {
  const warnings = [];
  const { html: rendered, method } = await renderMethod(methodName);

  // Strip HTML comments first — they must never reach the Slate paste artifact.
  let html = stripHtmlComments(rendered);

  // Inline CSS (active portal's stylesheet).
  const cp = cssPath();
  const css = fs.existsSync(cp) ? fs.readFileSync(cp, 'utf-8') : '';
  if (!css) warnings.push(`CSS not found at ${cp} — output has no styles`);
  const cssStep = inlineStylesheet(html, 'custom_css_rules.css', css);
  html = cssStep.html;
  if (css && !cssStep.replaced) {
    warnings.push('No <link ...program.css> found in view — CSS was not inlined');
  }

  // Inline JS.
  const js = fs.existsSync(JS_PATH) ? fs.readFileSync(JS_PATH, 'utf-8') : '';
  if (!js) warnings.push(`JS not found at ${JS_PATH} — output has no interactivity`);
  const jsStep = inlineScript(html, 'program.js', js);
  html = jsStep.html;
  if (js && !jsStep.replaced) {
    warnings.push('No <script src=...program.js> found in view — JS was not inlined');
  }

  // Assets: report before rewrite so the list reflects the authored paths.
  const assets = collectAssetUrls(html);
  html = rewriteAssetBase(html, opts.assetBase);
  if (!opts.assetBase && assets.length) {
    warnings.push(
      `${assets.length} asset URL(s) still point at /assets/ — pass --asset-base <url> to rewrite them to a Slate-hosted location before paste`
    );
  }

  return { html, warnings, assets, outputType: method.output_type };
}

/**
 * Build a method to a paste-ready file on disk. Wraps buildBlob().
 * @param {string} methodName
 * @param {{ assetBase?: string, outFile?: string }} opts
 * @returns {Promise<{ outFile: string, bytes: number, warnings: string[], assets: string[], outputType: string }>}
 */
export async function build(methodName, opts = {}) {
  const { html, warnings, assets, outputType } = await buildBlob(methodName, opts);
  const outFile = opts.outFile ?? path.join(DIST_DIR, `${methodName}-view.html`);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, 'utf-8');
  return { outFile, bytes: Buffer.byteLength(html, 'utf-8'), warnings, assets, outputType };
}

// === SLATE-READY VIEW (partial render — personalization preserved) =========
// The buildBlob() path renders EVERYTHING, which bakes the donor personalization
// (Hey Daniel, the giving-existence branch) into static text — wrong for Slate.
// This path is for the actual Slate paste: it inlines STRUCTURE (snippet
// includes as raw text, CSS, JS) and bakes static config (page_title), but
// leaves identity-driven Liquid LIVE so Slate personalizes per donor at render.
//
// This is clean only because the sport menu is hardcoded — there are no
// structural Liquid loops left to evaluate. The only Liquid in the assembled
// view is: {{ page_title }} (static → baked), {{ preferred }} + the
// {% if giving-existence %} greeting (identity → kept live, verbatim/hyphenated).

/** Identity Liquid that must stay LIVE in the Slate paste (never evaluated locally).
 *  Matches bare {{ preferred }} AND filtered forms like {{ preferred | default: "Flash" | escape }}. */
const LIVE_IDENTITY = /\{\{[^}]*\bpreferred\b[^}]*\}\}|\{%[^%]*\bis_donor\b[^%]*%\}/;

export async function buildSlateView(methodName, opts = {}) {
  const warnings = [];
  const method = loadMethod(methodName);
  let html = loadViewSource(method.view);

  // 1. Inline snippet includes as RAW view text (no Liquid evaluation), so the
  //    identity Liquid inside them survives untouched. One level deep — our leaf
  //    views don't nest further includes.
  html = html.replace(/\{\{\s*"([\w-]+)"\s*\|\s*snippet\s*\}\}/g, (_m, name) => {
    try { return stripHtmlComments(loadViewSource(name)); }
    catch { warnings.push(`snippet "${name}" not found while inlining`); return ''; }
  });

  // 2. Bake static method config (page_title) into the document.
  html = html.replace(/\{\{\s*page_title\s*\}\}/g, method.page_title ?? '');

  const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch) html = bodyMatch[1].trim();
  else warnings.push('No <body> found — a Slate view must be a body fragment, not a full document.');

  const cp = cssPath();
  const css = fs.existsSync(cp) ? fs.readFileSync(cp, 'utf-8') : '';
  if (!css) warnings.push(`CSS not found at ${cp} — output has no styles`);
  else html = `<style>\n${css.trim().replace(/<\/style/gi, '<\\/style')}\n</style>\n` + html;

  const js = fs.existsSync(JS_PATH) ? fs.readFileSync(JS_PATH, 'utf-8') : '';
  html = inlineScript(html, 'program.js', js).html;

  html = stripHtmlComments(html);

  const assets = collectAssetUrls(html);
  html = rewriteAssetBase(html, opts.assetBase);
  if (!opts.assetBase && assets.length) {
    warnings.push(`${assets.length} /assets/ URL(s) — pass --asset-base <KSU-hosted-url> before paste`);
  }

  if (!LIVE_IDENTITY.test(html)) {
    warnings.push('NO live identity Liquid found — personalization may have been baked. Investigate before paste.');
  }
  if (/<script\b[^>]*\bsrc=/i.test(html)) {
    warnings.push('External <script src> remains — the view must be self-contained.');
  }
  if (/\|\s*snippet\b/.test(html)) {
    warnings.push('UNRESOLVED "| snippet" include remains after inlining.');
  }

  const liveTags = (html.match(/\{[%{][^%}]*[%}]\}/g) || []);
  const outFile = opts.outFile ?? path.join(DIST_DIR, `${methodName}-view.slate.html`);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, 'utf-8');
  return { outFile, bytes: Buffer.byteLength(html, 'utf-8'), warnings, assets, liveTags };
}
