// Shared by test3540-test3544 (kit polish): finds content that sits under the floating parts of a screen (+ Log, the tab
// bar, the toast) in Siphon, Corkbark and Leaflitter, booted with test/kit-rig.js. Not a test itself.
//   const O = require("./overlap-rig"); const bad = await O.under(h); // [] when nothing sits under them
// under(h, { end }): with end: false, the page as it rests (scrolled to the top). Every visible leaf of the screen's content (text, buttons, fields, pictures) on the page in front
// (the open detail page, else the tab's page), clipped by its scroll boxes; with end (the default) every scroll box is
// first scrolled to its end, where the page's bottom padding must clear + Log and the tab bar.
const ROOTS = {
  // the page in front: a detail page (an overlay) first, else the tab's own page
  siphon: ["#ov > .tpage", "#ov > .modal", "ha-card.app", "#dataview"],
  corkbark: [".apage > main", "main"],
  leaflitter: ["#ov.k-dpage > .modal", ".iso-wrap"],
};
async function under(h, { end = true, toast = false } = {}) {
  return h.page.evaluate(([roots, end, toast]) => {
    const vis = window.__vis, deep = window.__deep;
    const front = roots.map((s) => deep(s).filter(vis).pop()).find(Boolean);
    if (!front) return ["no page found"];
    if (end) {
      window.scrollTo(0, 1e7);
      const boxes = [front, ...front.querySelectorAll("*")]; let p = front; while (p) { boxes.push(p); p = p.parentElement || (p.getRootNode && p.getRootNode().host) || null; }
      boxes.forEach((e) => { if (e.scrollHeight > e.clientHeight + 1) { const o = getComputedStyle(e).overflowY; if (o === "auto" || o === "scroll") e.scrollTop = 1e7; } });
    }
    const floats = [];
    const fab = deep(".k-fab").filter(vis).filter((e) => !e.closest("[inert]") || e.id === "appfab" && false).pop();
    if (fab) floats.push(["+ Log", fab]);
    // (at rest the page runs on behind the opaque tab bar as any list does; at its end it must clear it)
    const nav = deep(".k-nav").filter(vis).pop(); if (end && nav && getComputedStyle(nav).visibility !== "hidden") floats.push(["tab bar", nav]);
    if (toast) { const t = deep(".k-toast").filter(vis).pop(); if (t) floats.push(["toast", t]); }
    const R = (e) => e.getBoundingClientRect();
    // + Log's band (APPKIT.fabband): opaque and on top of the page, so what's behind it can't be seen (checked at its left
    // edge, where + Log isn't)
    const deepAt = (x, y) => { let el = document.elementFromPoint(x, y); while (el && el.shadowRoot) { const n = el.shadowRoot.elementFromPoint(x, y); if (!n || n === el) break; el = n; } return el; };
    const band = deep(".k-fabband").filter(vis).filter((e) => { const r = R(e); const t = deepAt(r.left + 4, r.top + r.height / 2); return t === e; }).map(R).pop() || null;
    // (R11: only at rest: at the end of the page nothing may hide behind the band, the end padding must clear it, as test3541
    // missed when Leaflitter's Today, Log and Money kept a shorter one)
    const behindBand = (x0, y0, x1, y1) => !end && band && x0 >= band.left - 1 && x1 <= band.right + 1 && y0 >= band.top - 1 && y1 <= band.bottom + 1;
    const clip = (e) => { let r = R(e), x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom; let p = e.parentElement || (e.getRootNode().host);
      while (p && p !== document.documentElement) { const c = getComputedStyle(p); if (c.overflowX !== "visible" || c.overflowY !== "visible") { const q = R(p); x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom); } if (c.position === "fixed") break; p = p.parentElement || (p.getRootNode && p.getRootNode().host) || null; }
      return { x0, y0, x1: Math.min(x1, innerWidth), y1: Math.min(y1, innerHeight) }; };
    const leafy = (e) => e.matches("button, input, select, textarea, img, svg, canvas, .k-pill, .k-chip") || ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !e.closest("button, svg"));
    const out = [];
    for (const e of front.querySelectorAll("*")) {
      if (!vis(e) || !leafy(e) || e.closest("svg") && e.tagName.toLowerCase() !== "svg" || e.closest(".k-fab, .k-nav, .k-toast, .k-bar, .tpbar, .k-dhead, [inert], [hidden], [aria-hidden=true] svg")) continue;
      if (e.tagName.toLowerCase() === "svg" && e.closest("button")) continue;
      const c = clip(e); if (c.x1 - c.x0 < 2 || c.y1 - c.y0 < 2) continue;
      for (const [name, f] of floats) { if (f.contains(e)) continue; const q = R(f); const ix = Math.min(c.x1, q.right) - Math.max(c.x0, q.left), iy = Math.min(c.y1, q.bottom) - Math.max(c.y0, q.top);
        if (ix > 1 && iy > 1 && !behindBand(Math.max(c.x0, q.left), Math.max(c.y0, q.top), Math.min(c.x1, q.right), Math.min(c.y1, q.bottom))) out.push(`${(e.textContent || e.getAttribute("aria-label") || e.tagName).trim().replace(/\s+/g, " ").slice(0, 40) || e.tagName} (${e.tagName.toLowerCase()}.${String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).slice(0, 30)}) under ${name}`); }
    }
    return [...new Set(out)];
  }, [ROOTS[h.app], end, toast]);
}
// the floating parts themselves never cover each other: the toast clears + Log and the tab bar, + Log clears the tab bar
async function stack(h) {
  return h.page.evaluate(() => {
    const vis = window.__vis, deep = window.__deep, R = (e) => e && e.getBoundingClientRect();
    const fab = deep(".k-fab").filter(vis).pop(), nav = deep(".k-nav").filter(vis).pop(), t = deep(".k-toast").filter(vis).pop();
    const hit = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    const out = [];
    if (hit(R(t), R(fab))) out.push("the toast covers + Log");
    if (hit(R(t), R(nav))) out.push("the toast covers the tab bar");
    if (hit(R(fab), R(nav))) out.push("+ Log covers the tab bar");
    return out;
  });
}
// what's on top at the middle of the last visible match (through shadow roots): "top", "none" or what covers it
async function onTop(h, sel) {
  return h.page.evaluate((sel) => {
    const deepAt = (x, y) => { let el = document.elementFromPoint(x, y); while (el && el.shadowRoot) { const n = el.shadowRoot.elementFromPoint(x, y); if (!n || n === el) break; el = n; } return el; };
    const e = window.__deep(sel).filter(window.__vis).pop(); if (!e) return "none";
    const r = e.getBoundingClientRect(), t = deepAt(r.x + r.width / 2, r.y + r.height / 2);
    if (e.closest("[inert]")) return "inert";
    return e.contains(t) ? "top" : `covered by ${t ? `${t.tagName.toLowerCase()}.${t.className}` : "nothing"}`;
  }, sel);
}
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
module.exports = { under, stack, onTop, OPEN, ROOTS };
// anything cut off at the screen's edges with no way to reach it: a visible leaf past the left or right edge that isn't
// inside a box that scrolls sideways, or past the bottom inside a box that doesn't scroll (and the page itself can't)
async function cut(h) {
  return h.page.evaluate(() => {
    const vis = window.__vis, deep = window.__deep, W = innerWidth, H = innerHeight, out = [];
    const up = (e) => e.parentElement || (e.getRootNode && e.getRootNode().host) || null;
    const leafy = (e) => e.matches("button, input, select, textarea, img, canvas") || ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !e.closest("button"));
    if (document.documentElement.scrollWidth > W + 1) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth}px)`);
    for (const e of deep("*")) {
      if (!vis(e) || !leafy(e) || e.closest("[inert], [hidden], svg, .k-toast")) continue;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      let p = up(e), sx = false, sy = false, clipped = false, fixed = getComputedStyle(e).position === "fixed";
      for (; p && p !== document.documentElement; p = up(p)) { const c = getComputedStyle(p);
        if ((c.overflowX === "auto" || c.overflowX === "scroll") && p.scrollWidth > p.clientWidth) sx = true;
        if ((c.overflowY === "auto" || c.overflowY === "scroll") && p.scrollHeight > p.clientHeight) sy = true;
        if (c.overflowX === "hidden" || c.overflowX === "clip") { const q = p.getBoundingClientRect(); if (r.right <= q.left || r.left >= q.right) clipped = true; }
        if (c.position === "fixed") fixed = true; }
      if (clipped) continue;
      const name = `${(e.textContent || e.getAttribute("aria-label") || e.tagName).trim().replace(/\s+/g, " ").slice(0, 40)} (${e.tagName.toLowerCase()})`;
      if ((r.right > W + 1 || r.left < -1) && !sx) out.push(`${name} cut off at the ${r.left < -1 ? "left" : "right"} edge`);
      if (r.top < H - 1 && r.bottom > H + 1 && fixed && !sy) out.push(`${name} cut off at the bottom with no scroll`);
    }
    return [...new Set(out)];
  });
}
module.exports.cut = cut;
