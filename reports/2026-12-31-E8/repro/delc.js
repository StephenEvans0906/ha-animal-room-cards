// E8: R12 #2 re-check: Corkbark's Delete buttons (and the armed "Tap Again"), and every app's danger / delete buttons, by the cascade
const path = require("path"); const fs = require("fs"); const { BOOT, tick } = require("./boot"); const { cascadeFor } = require("./csfor"); const A = require("./a11ylib"); const C = require("./color"); const { SR } = require("./sr");
(async () => { const out = [];
 const probe = async (app, steps, label) => { const h = await BOOT[app](); const sr = new SR(h); for (const s of steps) { if (!(await sr.act(s[0], s[1]))) { out.push(`${app} ${label}: couldn't reach ${s[1]}`); h.w.close(); return; } }
   const cs = cascadeFor(h); const ms = A.modals(h.w.document, cs); const top = ms[ms.length - 1]; const seen = new Set(); const bs = A.qDeep(h.w.document, "button").filter((b) => cs.shown(b) && (!top || A.within(b, top)) && !seen.has(b.className + A.vtext(b, cs)) && seen.add(b.className + A.vtext(b, cs)) && /delete|remove|tap again|danger|arm|del\b/i.test(b.className + " " + A.vtext(b, cs) + " " + (b.getAttribute("aria-label") || "")));
   for (const b of bs) { const t = [...A.walk(b)].find((x) => [...x.childNodes].some((n) => n.nodeType === 3 && /\w/.test(n.textContent))) || b; const r = C.textContrast(t, cs); out.push(`${app} ${label}: "${A.vtext(b, cs).slice(0, 30)}" <${A.describe(b)}> ${r.ratio ? r.ratio.toFixed(2) + ":1 (needs " + r.need + ") " + r.fg + " on " + r.bg + ", " + r.fs.toFixed(0) + "px/" + r.fw : JSON.stringify(r)}${r.ratio < r.need ? "  ← LOW" : ""}`); }
   h.w.close(); };
 await probe("corkbark", [["button", /^Log$/], ["button", /^Edit Entry$/]], "Edit Entry sheet");
 await probe("corkbark", [["button", /^Log$/], ["button", /^Edit Entry$/], ["button", /^Delete/]], "Edit Entry sheet, armed");
 await probe("corkbark", [["button", /^Sample: Noodle/], ["button", /^Edit Sample: Noodle$/]], "Edit Animal");
 await probe("corkbark", [["button", /^More$/], ["button", /^Supplies/]], "Supplies");
 await probe("corkbark", [["button", /^Log$/]], "Log list");
 await probe("siphon", [["tab", /^Log$/]], "Log list");
 await probe("siphon", [["tab", /^Log$/], ["button", /^Edit Sun/]], "Edit Entry");
 await probe("siphon", [["button", /^Black Rose/], ["button", /^Edit Tank$/]], "Edit Tank");
 await probe("leaflitter", [["button", /^Log$/]], "Log list");
 await probe("leaflitter", [["button", /^Log$/], ["button", /^Delete Dec 24 · Dairy Cow · Protein/]], "Log list, armed");
 await probe("leaflitter", [["button", /^Dairy Cow/], ["button", /^Edit Dairy Cow$/]], "Edit Colony");
 fs.writeFileSync(path.join(__dirname, "../out/delete-contrast.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0); })();
