// engine/branding.mjs — Slate "Default Branding" framework wrapper.
//
// OWNS: wrapping a rendered portal view in the KSU Alumni & Friends site chrome
// (header + container + footer + framework CSS), exactly when a method opts in via
// output_type. This is the local emulation of Slate applying build.xslt around a
// "Default Branding" portal.
//
// OPT-IN + ISOLATED: wrapping happens only when output_type maps to a known branding
// template. Other output types pass through untouched.
//
// PREVIEW-ONLY: applied by the Studio /render preview, never to the shipped /blob
// artifact (Slate adds the real chrome live) — same model as the Slate-environment
// emulation in studio.mjs.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));
const BRANDING_DIR = path.join(ENGINE_DIR, 'branding');

// output_type values that trigger framework wrapping, keyed by a NORMALIZED value so a
// Slate display string ("Default Branding") and the snake_case form ("default_branding")
// both match. Maps the normalized key → the wrapper template.
const BRANDING_TEMPLATES = new Map([
  ['default_branding', 'default_branding.html'],
]);

/** Normalize an output_type for matching: lowercase, spaces/hyphens → underscore. */
function normType(t) { return String(t || '').trim().toLowerCase().replace(/[\s-]+/g, '_'); }

/** True if this output_type opts into a framework wrapper. */
export function isBranded(outputType) {
  return BRANDING_TEMPLATES.has(normType(outputType));
}

/** Concatenate the inner HTML of EVERY <head>…</head> — a Slate view can be more than
 *  one html block (e.g. an injector + the shell). Empty string if none. */
function headInner(html) {
  let out = '', m; const re = /<head[^>]*>([\s\S]*?)<\/head>/gi;
  while ((m = re.exec(html))) out += m[1];
  return out;
}

/** Concatenate the inner HTML of EVERY <body…>…</body>; if the view is a bare fragment
 *  (no <body>), the whole thing is the content. */
function bodyInner(html) {
  let out = '', m, any = false; const re = /<body[^>]*>([\s\S]*?)<\/body>/gi;
  while ((m = re.exec(html))) { out += m[1]; any = true; }
  return any ? out : html;
}

/**
 * Wrap a fully-rendered view in the framework chrome for the given output_type.
 * Returns the html unchanged when the output_type does not opt in.
 * @param {string} viewHtml  the rendered view (a full <html> doc or a fragment)
 * @param {string} outputType  the method's output_type
 */
export function applyBranding(viewHtml, outputType) {
  const templateName = BRANDING_TEMPLATES.get(normType(outputType));
  if (!templateName) return viewHtml; // not a branded output type → passthrough

  const templatePath = path.join(BRANDING_DIR, templateName);
  if (!fs.existsSync(templatePath)) return viewHtml; // wrapper missing → fail open, never blank
  const wrapper = fs.readFileSync(templatePath, 'utf-8');

  // Splice the view's <head> and <body> into the wrapper's injection markers.
  // String replace (not regex) on the marker so '$' in the view html is literal.
  return wrapper
    .replace('<!--FW_HEAD-->', () => headInner(viewHtml))
    .replace('<!--FW_CONTENT-->', () => bodyInner(viewHtml));
}
