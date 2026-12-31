// E8: a screen-reader user's hands. Everything goes through the accessibility tree (a11ylib.tree): controls are found by role
// and accessible name only, never by a CSS selector, and only among what the reader can reach (inside the open aria-modal
// dialog when there is one). It also listens like a reader: every change inside a live region (aria-live, role=status /
// alert / log) is "heard", noting whether a modal dialog was open with the live region outside it (Chromium on Android and
// WebKit leave content outside an aria-modal dialog out of the tree, so that may not be read: covered by the build session).
const A = require("./a11ylib"); const { cascadeFor } = require("./csfor"); const { tick } = require("./boot");
function deepActive(doc) { let a = doc.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; }
class SR {
  constructor(h, opts = {}) { this.h = h; this.w = h.w; this.doc = h.w.document; this.log = []; this.heard = []; this.stuck = []; this.zoom = opts.zoom || 1; this.who = opts.who || "keeper"; this.listen(); }
  cs() { return cascadeFor(this.h, { zoom: this.zoom }); }
  listen() {
    const w = this.w; const self = this;
    const isLive = (n) => { for (let x = n; x; x = x.parentNode || x.host) if (x.nodeType === 1 && (/^(polite|assertive)$/.test(x.getAttribute("aria-live") || "") || /^(status|alert|log)$/.test(x.getAttribute("role") || ""))) return x.getAttribute("aria-live") === "off" ? null : x; return null; };
    const obs = new w.MutationObserver((ms) => { const seen = new Set(); for (const m of ms) { if (m.type === "attributes") { const was = m.oldValue || ""; const now = m.target.getAttribute(m.attributeName) || ""; const hid = (v) => (m.attributeName === "hidden" ? v !== null && v !== undefined && m.oldValue !== null : /\bhidden\b/.test(v)); if (m.attributeName === "class" ? !(/\bhidden\b/.test(was) && !/\bhidden\b/.test(now)) : m.target.hasAttribute("hidden")) continue; } const r = isLive(m.target); if (!r || seen.has(r)) continue; seen.add(r); const cs = self.cs(); if (A.hiddenFromAT(r, cs)) continue; const txt = A.vtext(r, cs); if (!txt) continue; const mods = A.modals(self.doc, cs); const top = mods[mods.length - 1]; const outside = top && !A.within(r, top); self.heard.push({ text: txt, region: A.describe(r), outside: !!outside, modal: top ? (top.getAttribute("aria-label") || A.describe(top)) : null, at: self.step }); } });
    const watch = (root) => obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true, attributeFilter: ["class", "hidden"] });
    watch(this.doc); this._watched = new Set([this.doc]);
    this._rewatch = () => { for (const r of A.allRoots(this.doc)) if (!this._watched.has(r)) { this._watched.add(r); watch(r); } };
    this._rewatch();
  }
  items() { const cs = this.cs(); this._cs = cs; return A.tree(this.doc, cs).items; }
  // find by role (string or regex) and name (string: exact, case-blind; regex)
  find(role, name, { nth = 0, quiet } = {}) {
    const it = this.items().filter((x) => (role instanceof RegExp ? role.test(x.role) : !role || x.role === role) && (name instanceof RegExp ? name.test(x.name) : x.name.toLowerCase() === String(name).toLowerCase()))[nth];
    if (!it && !quiet) this.stuck.push({ step: this.step, want: `${role} "${name}"`, near: this.items().filter((x) => A.CONTROL.has(x.role)).slice(0, 60).map((x) => `${x.name.slice(0, 40)} (${x.role})`) });
    return it || null;
  }
  async act(role, name, opts = {}) { this.step = `${this.task || ""}: ${role} "${name}"`; const it = this.find(role, name, opts); if (!it) return null; const before = it.e; this.log.push(`→ ${A.say(it)}`); this._rewatch(); before.focus && before.focus(); before.click(); await tick(opts.wait || 280); this._rewatch(); return this.after(before); }
  async type(role, name, text, opts = {}) { this.step = `${this.task || ""}: type "${text}" in ${name}`; const it = this.find(role, name, opts); if (!it) return null; const e = it.e; e.focus(); if (e.tagName === "SELECT") { const o = [...e.options].find((x) => (text instanceof RegExp ? text.test(x.textContent) : x.textContent.trim().toLowerCase() === String(text).toLowerCase() || x.value === text)); if (!o) { this.stuck.push({ step: this.step, want: `option "${text}"`, near: [...e.options].map((x) => x.textContent.trim()) }); return null; } e.value = o.value; } else if (e.type === "checkbox" || e.type === "radio") { if (!!text !== e.checked) e.click(); } else e.value = text; e.dispatchEvent(new this.w.Event("input", { bubbles: true, composed: true })); e.dispatchEvent(new this.w.Event("change", { bubbles: true, composed: true })); await tick(60); this.log.push(`✎ ${A.say(it)} := ${text}`); return it; }
  // where focus (and so the reader's place) is after an action: on a control, on a heading of the new screen, or lost (the body,
  // a removed node): a reader then starts again from the top of the page or a random place
  after(acted) {
    const a = deepActive(this.doc); const cs = this.cs();
    const lost = !a || a === this.doc.body || a === this.doc.documentElement || !a.isConnected || !!A.hiddenFromAT(a, cs);
    const mods = A.modals(this.doc, cs); const top = mods[mods.length - 1];
    const outside = top && a && !A.within(a, top);
    const r = { lost, outside: !!outside && !lost, on: a && !lost ? `${A.nameOf(a, cs).n.slice(0, 50) || A.vtext(a, cs).slice(0, 40)} (${A.roleOf(a) || a.tagName.toLowerCase()})` : (a && !a.isConnected ? "a removed element" : "the page body"), stayed: a === acted, modal: top ? (top.getAttribute("aria-label") || A.nameOf(top, cs).n || A.describe(top)) : null };
    this.lastFocus = r; return r;
  }
  async settle(ms = 700) { await tick(ms); this.lastFocus = this.after(null); return this.lastFocus; }
  async escape() { const a = deepActive(this.doc) || this.doc.body; a.dispatchEvent(new this.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true, cancelable: true })); await tick(700); return this.after(null); }
  async back() { for (const f of this.h.backs) try { f({ canGoBack: false }); } catch (e) {} await tick(700); return this.after(null); }
  heardSince(i) { return this.heard.slice(i); }
}
module.exports = { SR, deepActive };
