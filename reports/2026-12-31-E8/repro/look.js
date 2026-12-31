// look: boot an app, click through selectors (or "name:<accessible name>"), print the reader's tree (controls only unless --all)
const { BOOT, tick } = require("./boot"); const { cascadeFor } = require("./csfor"); const A = require("./a11ylib"); const { SR } = require("./sr");
(async () => { const [app, ...steps] = process.argv.slice(2).filter((x) => !x.startsWith("--")); const all = process.argv.includes("--all"); const h = await BOOT[app](); const sr = new SR(h);
 for (const s of steps) { if (s.startsWith("name:")) { const [r, n] = s.slice(5).split("|"); const res = await sr.act(n ? r : null, n ? new RegExp(n, "i") : new RegExp(r, "i")); console.log("act", s, "→ focus", JSON.stringify(res)); } else { const e = A.qDeep(h.w.document, s)[0]; if (!e) { console.log("no", s); continue; } e.click(); await tick(300); } }
 const cs = cascadeFor(h); const t = A.tree(h.w.document, cs); console.log("top:", t.top && A.describe(t.top));
 for (const it of t.items) if (all || A.CONTROL.has(it.role) || it.role === "heading") console.log("  " + A.say(it).slice(0, 150));
 console.log("heard:", sr.heard.map((x) => x.text + (x.outside ? " [OUTSIDE MODAL " + x.modal + "]" : "")).join(" | ")); process.exit(0); })();
