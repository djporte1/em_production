// engine/studio.mjs — Slate Studio. A tiny stdlib HTTP server that turns the
// engine into a live editor: portal input files on the left, the rendered site
// on the right, paste-ready blob preview a tab away.
//
// OWNS: the HTTP surface only. All rendering goes through the same engine
// (load.mjs / build.mjs) the CLI and Astro shell use — one renderer, no drift.
//
// Endpoints:
//   GET  /                      → the studio frontend (studio/index.html)
//   GET  /api/methods           → method names (methods/*.json)
//   GET  /api/tree              → portal files grouped by category
//   GET  /api/file?path=REL     → raw file contents (REL is under portal/)
//   POST /api/file              → { path, content } → save (under portal/ only)
//   GET  /render?method=NAME    → LIVE render (external css/js — fast dev view)
//   GET  /blob?method=NAME      → the inlined paste-ready blob (what ships)
//   GET  /styles|/scripts|/assets/* → static passthrough so the iframe resolves
//
// No build step, no framework. Run: node engine/cli.mjs studio

// === IMPORTS ===
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMethod, loadMethod, loadViewSource, PORTAL_ROOT, PORTALS_ROOT, setActivePortal, getActivePortal, listPortals } from './load.mjs';
import { buildBlob } from './build.mjs';
import { applyBranding } from './branding.mjs';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(ENGINE_DIR, '..');
const STUDIO_HTML = path.join(PROJECT_ROOT, 'studio', 'index.html');
const PUBLIC_DIR = path.join(PROJECT_ROOT, 'simulator', 'public'); // styles/scripts/assets
const BRANDING_DIR = path.join(ENGINE_DIR, 'branding'); // Default Branding framework assets, served at /shared/*

// Left tree mirrors Slate's real portal-builder sections, in builder order.
const CATEGORIES = [
  { key: 'styles', dir: 'styles', label: 'Styles', ext: ['.css'] },
  { key: 'methods', dir: 'methods', label: 'Methods', ext: ['.json'] },
  { key: 'views', dir: 'views', label: 'Views', ext: ['.liquid', '.html'] },
  { key: 'queries', dir: 'queries', label: 'Queries', ext: ['.json'] }
];

const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.pdf': 'application/pdf',
  // Hero background video (ATH-004) — without these the static passthrough serves
  // application/octet-stream and the browser refuses to play <video> inline.
  '.mp4': 'video/mp4', '.webm': 'video/webm'
};

// === HELPERS ===
function send(res, status, body, type = 'text/plain') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}
function sendJson(res, status, obj) {
  send(res, status, JSON.stringify(obj, null, 2), 'application/json');
}

/** Parse ?portal=KEY out of a Referer URL (the iframe's /render?portal=… address). */
function portalFromReferer(referer) {
  if (!referer) return null;
  try { return new URL(referer).searchParams.get('portal'); } catch { return null; }
}

/**
 * Which portal owns a portal-scoped sub-resource request (e.g. /styles/x.css)?
 * Prefer an explicit ?portal, then the requesting iframe's Referer, then the global
 * active portal — but ONLY ever a real, existing portal key (guards path traversal
 * AND the cross-portal bleed where heavy use of one instance left the global pointing
 * elsewhere). This is what keeps two portals' styles from leaking into each other.
 */
function resolveRequestPortal(url, req) {
  const valid = new Set(listPortals().map((pp) => pp.key));
  const candidates = [url.searchParams.get('portal'), portalFromReferer(req.headers.referer), getActivePortal()];
  return candidates.find((c) => c && valid.has(c)) || getActivePortal();
}

/** Resolve a portal-relative path and refuse anything that escapes portal/. */
function safePortalPath(rel) {
  const resolved = path.resolve(PORTAL_ROOT, rel);
  if (resolved !== PORTAL_ROOT && !resolved.startsWith(PORTAL_ROOT + path.sep)) {
    throw new Error('path escapes portal/');
  }
  return resolved;
}

function listMethods() {
  const dir = path.join(PORTAL_ROOT, 'methods');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
}

/**
 * The method a bare /render (no ?cmd, no ?method) should resolve to for the ACTIVE
 * portal — i.e. Slate's "Default View" method (the one with the blank action). We take
 * it from the portal's own portal.json `default_method` (surfaced by listPortals as
 * `defaultMethod`), matched case-insensitively to a real method file. Never fall to
 * alphabetical methods[0]; that may be a fragment rather than the portal shell.
 */
function defaultMethodForActivePortal() {
  const methods = listMethods();
  const want = listPortals().find((pp) => pp.key === getActivePortal())?.defaultMethod;
  if (want) {
    const hit = methods.find((m) => m.toLowerCase() === String(want).toLowerCase());
    if (hit) return hit;
  }
  return methods.includes('primary') ? 'primary' : (methods[0] || 'primary');
}

function buildTree() {
  return CATEGORIES.map((cat) => {
    const dir = path.join(PORTAL_ROOT, cat.dir);
    let files = [];
    if (fs.existsSync(dir)) {
      files = fs.readdirSync(dir)
        .filter((f) => cat.ext.some((e) => f.endsWith(e)))
        .map((f) => ({ name: f, path: `${cat.dir}/${f}` }));
    }
    return { key: cat.key, label: cat.label, files };
  });
}

// === PER-PORTAL SCOPING ===
// A "portal" in Slate is one method + the closure of everything it actually
// uses. Selecting a method in the Studio should show ONLY that portal's assets
// so two portal instances never share or overwrite each other's views, queries,
// or styles. We compute the closure from the snippet graph —
// no manifest to maintain; it follows the real `{{ "x" | snippet }}` includes.

/** The actual filename for a view name (.liquid wins, else .html). */
function viewFileName(viewName) {
  for (const ext of ['.liquid', '.html']) {
    if (fs.existsSync(path.join(PORTAL_ROOT, 'views', viewName + ext))) return viewName + ext;
  }
  return null;
}

/** Recursively collect a view + every view it pulls in via the snippet filter. */
function collectViews(viewName, seen = new Set()) {
  if (seen.has(viewName)) return seen;
  seen.add(viewName);
  let src;
  try { src = loadViewSource(viewName); } catch { return seen; }
  const re = /\{\{\s*["']([a-z0-9_\-]+)["']\s*\|\s*snippet\s*\}\}/gi;
  let m;
  while ((m = re.exec(src))) collectViews(m[1], seen);
  return seen;
}

/** Styles referenced (via /styles/NAME.css) anywhere in a set of views. */
function collectStyles(viewNames) {
  const styles = new Set();
  for (const v of viewNames) {
    let src;
    try { src = loadViewSource(v); } catch { continue; }
    const re = /\/styles\/([a-z0-9_\-]+\.css)/gi;
    let m;
    while ((m = re.exec(src))) styles.add(m[1]);
  }
  return styles;
}

/** Build the sidebar tree scoped to ONE method's portal (its dependency closure). */
function buildTreeForMethod(methodName) {
  const method = loadMethod(methodName);
  const viewNames = collectViews(method.view);
  const styleNames = collectStyles(viewNames);

  const viewFiles = [...viewNames]
    .map((v) => { const f = viewFileName(v); return f ? { name: f, path: `views/${f}` } : null; })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name));

  // Styles: STRICTLY those the portal's own views reference. A self-contained
  // portal using only inline <style> shows no stylesheet here — that is the point:
  // no cross-portal style bleed. A stylesheet wired only through Slate's STYLES
  // section, never link-referenced in markup, cannot be detected automatically.
  const allCss = fs.existsSync(path.join(PORTAL_ROOT, 'styles'))
    ? fs.readdirSync(path.join(PORTAL_ROOT, 'styles')).filter((f) => f.endsWith('.css')) : [];
  const styleFiles = [...styleNames].filter((s) => allCss.includes(s)).sort()
    .map((s) => ({ name: s, path: `styles/${s}` }));

  const queryFiles = (method.queries || [])
    .map((q) => ({ name: `${q}.json`, path: `queries/${q}.json` }))
    .filter((f) => fs.existsSync(path.join(PORTAL_ROOT, f.path)));

  const methodFiles = [{ name: `${methodName}.json`, path: `methods/${methodName}.json` }];

  // Same shape/order as buildTree(): Styles, Methods, Views, Queries.
  return [
    { key: 'styles', label: 'Styles', files: styleFiles },
    { key: 'methods', label: 'Methods', files: methodFiles },
    { key: 'views', label: 'Views', files: viewFiles },
    { key: 'queries', label: 'Queries', files: queryFiles }
  ];
}

/** Serve a static file from a whitelisted base dir (no traversal). */
function serveStatic(res, baseDir, urlPath) {
  const rel = decodeURIComponent(urlPath.replace(/^\/[^/]+\//, '')); // strip leading /styles|/scripts|/assets
  const resolved = path.resolve(baseDir, rel);
  if (!resolved.startsWith(baseDir + path.sep)) return send(res, 403, 'forbidden');
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return send(res, 404, 'not found');
  send(res, 200, fs.readFileSync(resolved), MIME[path.extname(resolved)] ?? 'application/octet-stream');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 5_000_000) reject(new Error('body too large')); });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

// === SLATE ENVIRONMENT EMULATION ===
// Slate Studio's job is to emulate Slate. In Slate, a Framework view has FW + jQuery ambient, and the
// shell composes child methods at runtime via FW.Lazy.Fetch("?cmd=<action>"). Locally those do not exist,
// so we inject a minimal emulation into the SHELL render only (never into fragment fetches, never into the
// shipped artifact): a tiny jQuery ($) + FW.Lazy.Fetch that resolves ?cmd=<action> to the matching method
// and fetches /render?cmd=… — exactly the Slate stitch. This is preview-only and is never written to disk.

/** Resolve a Slate action string to its method NAME (methods/<name>.json with that action). */
function methodByAction(action) {
  const dir = path.join(PORTAL_ROOT, 'methods');
  if (!fs.existsSync(dir)) return null;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8'));
      if ((m.action || '') === action) return f.replace(/\.json$/, '');
    } catch { /* skip */ }
  }
  return null;
}

const SLATE_EMULATION = (portal) => `<script>
/* Slate Studio — Slate-environment emulation (PREVIEW ONLY, never ships). */
(function(){
  if (window.__slateEmu) return; window.__slateEmu = true;
  var PORTAL = ${JSON.stringify(portal)};
  function Q(sel){ var els = document.querySelectorAll(sel); var o = { length: els.length }; for (var i=0;i<els.length;i++) o[i]=els[i]; return o; }
  if (!window.$) window.$ = function(x){ if (typeof x === 'string') return Q(x); return { length: 1, 0: x }; };
  window.FW = window.FW || {};
  window.FW.Progress = window.FW.Progress || { Load:function(){}, Unload:function(){} };
  window.FW.decodeFormValues = window.FW.decodeFormValues || function(s){ var o={}; (s||'').split('&').forEach(function(p){ if(!p)return; var kv=p.split('='); o[decodeURIComponent(kv[0])]=decodeURIComponent(kv[1]||''); }); return o; };
  window.FW.encodeFormValues = window.FW.encodeFormValues || function(o){ return Object.keys(o).map(function(k){ return encodeURIComponent(k)+'='+encodeURIComponent(o[k]); }).join('&'); };
  window.FW.Lazy = window.FW.Lazy || {};
  window.FW.Lazy.Fetch = function(urlOrEl, target, opts){
    var url, container;
    if (typeof urlOrEl === 'string'){ url = urlOrEl; container = (target && target[0]) || target; }
    else { container = (urlOrEl && urlOrEl[0]) || urlOrEl; url = container && container.getAttribute && container.getAttribute('data-href'); opts = target; }
    if (!container || !url){ if (opts && opts.callback) opts.callback(); return; }
    var cmd = (url.match(/[?&]cmd=([^&]+)/) || [])[1] || '';
    fetch('/render?cmd=' + encodeURIComponent(cmd) + '&portal=' + encodeURIComponent(PORTAL))
      .then(function(r){ return r.text(); })
      .then(function(html){ container.innerHTML = html; if (opts && opts.callback) opts.callback(); })
      .catch(function(){ if (opts && opts.callback) opts.callback(); });
  };
  document.addEventListener('click', function(event){
    var anchor = event.target && event.target.closest ? event.target.closest('a') : null;
    if (!anchor) return;
    var href = anchor.getAttribute('href') || '';
    if (/^https?:/i.test(href) || /^\/\//.test(href)) {
      event.preventDefault();
      console.info('[Slate Studio] External navigation blocked in local preview:', href);
    }
  }, true);
  document.addEventListener('submit', function(event){
    event.preventDefault();
    console.info('[Slate Studio] Form submission blocked in local preview.');
  }, true);
})();
</script>`;

/** Prepend the emulation right after <head> so FW + $ exist before the shell's body scripts run. */
function injectSlateEmulation(html) {
  const emu = SLATE_EMULATION(getActivePortal());
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + '\n' + emu);
  return emu + html;
}

// === REQUEST HANDLER ===
async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  try {
    // Active portal: every request carrying ?portal=KEY repoints the engine at that
    // instance. Requests without it (e.g. the rendered view's /styles/<file> link)
    // inherit the last-set portal — fine for a single-user local studio.
    const portalParam = url.searchParams.get('portal');
    if (portalParam) {
      try { setActivePortal(portalParam); } catch { /* unknown key → keep current */ }
    }

    // --- portal instances ---
    if (p === '/api/portals') return sendJson(res, 200, { portals: listPortals(), active: getActivePortal() });

    // --- frontend ---
    if (p === '/' || p === '/index.html') {
      if (!fs.existsSync(STUDIO_HTML)) return send(res, 500, 'studio/index.html missing');
      return send(res, 200, fs.readFileSync(STUDIO_HTML), 'text/html');
    }

    // --- static passthrough (so iframe css/js/assets resolve) ---
    // Styles now live in the portal (a Slate STYLES section); js/assets still
    // come from the dev shell's public dir.
    // /styles is PORTAL-SCOPED: resolve to the requesting portal (?portal / Referer /
    // active), never blindly the global active — that bleed is what broke sibling
    // portals when one instance was heavily rendered.
    if (p.startsWith('/styles/')) return serveStatic(res, path.join(PORTALS_ROOT, resolveRequestPortal(url, req), 'styles'), p);
    if (p.startsWith('/scripts/')) return serveStatic(res, path.join(PUBLIC_DIR, 'scripts'), p);
    if (p.startsWith('/assets/')) return serveStatic(res, path.join(PUBLIC_DIR, 'assets'), p);
    // Default Branding framework assets (build.css / build-fonts.css / fonts) — only
    // referenced by the branded wrapper; other portals never link /shared/.
    if (p.startsWith('/shared/')) return serveStatic(res, BRANDING_DIR, p);

    // --- api ---
    if (p === '/api/methods') return sendJson(res, 200, listMethods());
    if (p === '/api/tree') {
      // ?method=NAME scopes the tree to that portal's dependency closure.
      const method = url.searchParams.get('method');
      try {
        return sendJson(res, 200, method ? buildTreeForMethod(method) : buildTree());
      } catch {
        return sendJson(res, 200, buildTree()); // unknown method → full tree
      }
    }

    if (p === '/api/file' && req.method === 'GET') {
      const rel = url.searchParams.get('path');
      if (!rel) return send(res, 400, 'missing path');
      const file = safePortalPath(rel);
      if (!fs.existsSync(file)) return send(res, 404, 'not found');
      return send(res, 200, fs.readFileSync(file, 'utf-8'), 'text/plain');
    }

    if (p === '/api/file' && req.method === 'POST') {
      // CSRF guard: a cross-origin page (e.g. a malicious site you visit) can
      // POST here, but its Origin host won't match our Host. Same-origin Studio
      // fetches always match. Reject any cross-origin write.
      const origin = req.headers.origin;
      if (origin) {
        let originHost;
        try { originHost = new URL(origin).host; } catch { originHost = null; }
        if (originHost && originHost !== req.headers.host) {
          return send(res, 403, 'cross-origin write refused');
        }
      }
      const body = JSON.parse(await readBody(req));
      if (!body.path || typeof body.content !== 'string') return send(res, 400, 'need {path, content}');
      const file = safePortalPath(body.path);
      fs.writeFileSync(file, body.content, 'utf-8');
      return sendJson(res, 200, { ok: true, path: body.path });
    }

    // --- live render. ?cmd=<action> resolves like Slate (fragment fetch); ?method=<name> is explicit. ---
    if (p === '/render') {
      const cmd = url.searchParams.get('cmd');
      let method = url.searchParams.get('method');
      if (!method && cmd) method = methodByAction(cmd);
      method = method || defaultMethodForActivePortal();
      let { html, method: methodCfg } = await renderMethod(method);
      // Default Branding: wrap the shell in the KSU framework chrome when the method
      // opts in (output_type === "Default Branding"). Top-level only (never ?cmd=
      // fragments) and preview-only — the shipped /blob artifact stays unwrapped, since
      // Slate applies the real chrome live. No-op for every other output_type.
      if (!cmd) html = applyBranding(html, methodCfg.output_type);
      // Inject the Slate emulation only into the TOP-LEVEL shell (not into ?cmd= fragment fetches).
      if (!cmd) html = injectSlateEmulation(html);
      return send(res, 200, html, 'text/html');
    }

    // --- shipped blob (inlined; the actual paste artifact, asset URLs kept so
    //     the studio's own /assets passthrough renders it visually) ---
    if (p === '/blob') {
      const method = url.searchParams.get('method') || defaultMethodForActivePortal();
      const { html } = await buildBlob(method); // no assetBase → /assets/ intact → served locally
      return send(res, 200, html, 'text/html');
    }

    return send(res, 404, 'not found');
  } catch (e) {
    // Render errors surface in the iframe as a readable page, not a blank frame.
    const msg = e?.stack ?? String(e);
    if (p === '/render' || p === '/blob') {
      return send(res, 200,
        `<!doctype html><body style="font:14px ui-monospace,monospace;background:#18181b;color:#fafafa;padding:24px">
         <h2 style="color:#f87171">render error</h2><pre style="white-space:pre-wrap">${msg.replace(/</g, '&lt;')}</pre></body>`,
        'text/html');
    }
    return send(res, 500, msg);
  }
}

// === SERVER ===
// Bind 0.0.0.0 so the Studio is reachable from phones/tablets on the LAN for
// cross-device responsive QA. LAN-only — never a public tunnel. The portal/
// tree holds no credentials (mock data + templates only), so this is safe.
function lanAddress() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const i of ifaces ?? []) {
      if (i.family === 'IPv4' && !i.internal) return i.address;
    }
  }
  return null;
}

export function startStudio(port = 4500, opts = {}) {
  // Localhost-only by default. The Studio has an unauthenticated file-write API,
  // so binding all interfaces is opt-in via --lan (for phone/tablet QA on a
  // trusted network only). Cross-origin writes are refused regardless.
  const host = opts.lan ? '0.0.0.0' : '127.0.0.1';
  const server = http.createServer((req, res) => { handle(req, res); });
  server.listen(port, host, () => {
    console.log(`[slate studio] local: http://localhost:${port}`);
    if (opts.lan) {
      const lan = lanAddress();
      if (lan) console.log(`[slate studio] LAN:   http://${lan}:${port}   ← phone/tablet (LAN mode, trusted networks only)`);
    } else {
      console.log(`[slate studio] localhost-only. Pass --lan to expose on the LAN for device testing.`);
    }
    const portals = listPortals().map((p) => p.key).join(', ') || '(none)';
    console.log(`[slate studio] portals: ${portals} · scoped one instance at a time · Ctrl+C to stop`);
  });
  return server;
}
