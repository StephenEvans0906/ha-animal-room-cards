// E8 (keyboard): Tab and Shift+Tab through each screen and sheet, as a hardware keyboard (an iPad's, a Bluetooth one, Switch
// Access in its Tab mode) moves: the browser's sequential order (tabindex > 0 first, then the flat tree's order through shadow
// roots, shown and not inert or disabled) with the kit's own Tab handler (appkit.js onTab: it wraps inside the open dialog)
// run first on each key. Reports: controls in scope that Tab never reaches, focus leaving an open dialog, focus landing on
// something hidden from a reader (aria-hidden) or unseen, and positive tabindex.   REPO=<checkout> node kbd.js
const fs = require("fs"), path = require("path");
const { BOOT, tick } = require("./boot"); const { cascadeFor } = require("./csfor"); const A = require("./a11ylib"); const { SR, deepActive } = require("./sr");
const OUT = path.resolve(__dirname, "../out");
const FOC = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]';
function order(doc, cs) {
  const all = [...A.walk(doc)].filter((e) => e.matches && e.matches(FOC) && !e.disabled && e.tabIndex >= 0 && cs.shown(e) && !e.closest("[inert]") && !(e.closest("details:not([open])") && e.tagName !== "SUMMARY"));
  const pos = all.filter((e) => e.tabIndex > 0).sort((a, b) => a.tabIndex - b.tabIndex); return [...pos, ...all.filter((e) => e.tabIndex === 0)];
}
async function press(h, shift) {
  const doc = h.w.document; const a = deepActive(doc) || doc.body;
  const ev = new h.w.KeyboardEvent("keydown", { key: "Tab", shiftKey: !!shift, bubbles: true, composed: true, cancelable: true });
  a.dispatchEvent(ev); await tick(5);
  if (ev.defaultPrevented) return;
  const cs = cascadeFor(h); const L = order(doc, cs); const cur = deepActive(doc); let i = L.indexOf(cur);
  // (from something focused that isn't in the Tab order, a title with tabindex -1: the next one after it in tree order)
  let n;
  if (i < 0 && cur && cur !== doc.body) { const flat = [...A.walk(doc)]; const at = flat.indexOf(cur); const after = L.filter((x) => flat.indexOf(x) > at), before = L.filter((x) => flat.indexOf(x) < at); n = shift ? before[before.length - 1] || L[L.length - 1] : after[0] || L[0]; }
  else n = shift ? (i <= 0 ? L[L.length - 1] : L[i - 1]) : (i < 0 || i === L.length - 1 ? L[0] : L[i + 1]);
  if (n) n.focus();
}
const ROUTES = {
  siphon: { "Tanks": [], "Today": [["tab", /^Today/]], "Log": [["tab", /^Log$/]], "Money": [["tab", /^Money/]], "More": [["tab", /^More/]], "⋮ menu": [["button", /^More Options$/]], "Add A Tank": [["button", /^Add A Tank$/]], "+ Log": [["button", /^Log Something$/]], "Search": [["button", /^Search$/]], "a tank": [["button", /^Black Rose/]], "a tank's Water": [["button", /^Black Rose/], ["tab", /^Water$/]], "Edit Tank": [["button", /^Black Rose/], ["button", /^Edit Tank$/]], "Sale": [["tab", /^Money/], ["button", /Sale/]], "Calculators": [["tab", /^More/], ["button", /^Calculators/]], "Backup & Restore": [["tab", /^More/], ["button", /^Backup & Restore/]] },
  corkbark: { "Animals": [], "Today": [["button", /^Today/]], "Log": [["button", /^Log$/]], "Money": [["button", /^Money$/]], "More": [["button", /^More$/]], "⋮ menu": [["button", /^More Options$/]], "Add An Animal": [["button", /^Add Animal$/]], "+ Log": [["button", /^Log Something$/]], "Search": [["button", /^Search$/]], "an animal": [["button", /^Sample: Noodle/]], "Edit Animal": [["button", /^Sample: Noodle/], ["button", /^Edit Sample: Noodle$/]], "Sale": [["button", /^Money$/], ["button", /^Sale$/]], "Settings": [["button", /^More$/], ["button", /^Settings/]], "Fed menu": [["button", /^Today/], ["button", /^Fed: Sample: Mango$/]] },
  leaflitter: { "Colonies": [], "Today": [["button", /^Today/]], "Log": [["button", /^Log$/]], "Money": [["button", /^Money$/]], "More": [["button", /^More$/]], "Colony Tools": [["button", /^Colony Tools$/]], "Add A Colony": [["button", /^Add A Colony$/]], "+ Log": [["button", /^Log Something$/]], "Search": [["button", /^Search$/]], "a colony": [["button", /^Dairy Cow/]], "Edit Colony": [["button", /^Dairy Cow/], ["button", /^Edit Dairy Cow$/]], "Sale": [["button", /^Money$/], ["button", /Sale/]], "Misted + Fed menu": [["button", /^Dairy Cow/], ["button", /^Misted \+ Fed$/]] },
};
(async () => {
  const lines = []; const sum = [];
  for (const [app, rs] of Object.entries(ROUTES)) for (const [nm, steps] of Object.entries(rs)) {
    const h = await BOOT[app](); const sr = new SR(h); let ok = true; for (const [r, n] of steps) if (!(await sr.act(r, n))) { ok = false; break; }
    if (!ok) { lines.push(`${app} ${nm}: couldn't open (${(sr.stuck[0] || {}).want})`); h.w.close(); continue; }
    await tick(300);
    let cs = cascadeFor(h); const ms = A.modals(h.w.document, cs); const top = ms[ms.length - 1];
    const owns = top ? (top.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean).map((id) => top.getRootNode().getElementById(id)).filter(Boolean) : [];
    const inScope = (e) => !top || A.within(e, top) || owns.some((o) => A.within(e, o));
    const want = A.tree(h.w.document, cs).items.filter((x) => A.CONTROL.has(x.role) && !x.e.disabled && inScope(x.e));
    const L = order(h.w.document, cs); const n = Math.min(L.length + 4, 140);
    const seen = new Set(), issues = []; let left = 0;
    // start where focus is (the app put it on the title or the first box), then Tab n times
    for (let i = 0; i < n; i++) { await press(h); const a = deepActive(h.w.document); if (!a || a === h.w.document.body) continue; seen.add(a);
      if (top && !inScope(a) && !a.closest("#toast, .k-toast")) { left++; issues.push(`Tab ${i + 1} went to <${A.describe(a)}> "${(A.nameOf(a, cs).n || "").slice(0, 30)}" behind the dialog`); }
      if (a.closest('[aria-hidden="true"]')) issues.push(`focus on something hidden from a reader: <${A.describe(a)}>`);
      cs = cascadeFor(h); if (!cs.shown(a)) issues.push(`focus on something not shown: <${A.describe(a)}>`); }
    for (let i = 0; i < 6; i++) { await press(h, true); const a = deepActive(h.w.document); if (a && top && !inScope(a) && !a.closest("#toast, .k-toast")) { left++; issues.push(`Shift+Tab went to <${A.describe(a)}> "${(A.nameOf(a, cs).n || "").slice(0, 30)}" behind the dialog`); } }
    const miss = want.filter((x) => !seen.has(x.e) && !(x.role === "radio" || x.role === "tab" || x.role === "menuitem") ).map((x) => `${x.name.slice(0, 40)} (${x.role}${x.e.tabIndex < 0 ? ", tabindex -1" : ""})`);
    const roving = want.filter((x) => (x.role === "radio" || x.role === "tab" || x.role === "menuitem") && !seen.has(x.e)).length;
    const pos = L.filter((e) => e.tabIndex > 0).map((e) => A.describe(e));
    const s = `${app.padEnd(10)} ${nm.padEnd(18)} ${want.length} controls, Tab reached ${[...seen].filter((e) => inScope(e)).length}${miss.length ? `, NEVER REACHED ${miss.length}: ${miss.slice(0, 6).join(" | ")}` : ""}${roving ? ` (+${roving} tabs/radios/menu items by arrow keys)` : ""}${top ? (left ? `, LEFT THE DIALOG ${left}×` : ", stays in the dialog") : ""}${pos.length ? `, positive tabindex: ${pos.join(" ")}` : ""}${issues.length ? ", " + [...new Set(issues)].slice(0, 3).join("; ") : ""}`;
    sum.push(s); h.w.close();
  }
  fs.writeFileSync(path.join(OUT, "keyboard.txt"), [...sum, "", ...lines].join("\n") + "\n"); console.log(sum.join("\n")); console.log(lines.join("\n")); process.exit(0);
})();
