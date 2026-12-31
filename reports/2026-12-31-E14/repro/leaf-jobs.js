// E14 Leaflitter: a keeper's common jobs, each from a cold start (what it opens on), through the real screens, counting
// taps and boxes filled. A spreadsheet keeper with 5 colonies added through Add A Colony (and 1 springtail culture).
// Free (5 colonies is Free's limit) and Pro. Output: OUT/out/leaf-jobs-<free|pro>.txt
//   REPO=<checkout> node leaf-jobs.js [free|pro]      PROBE="tap|fill:#id:value|tab:Name|..." prints the screen
const L = require("./leaf-boot.js"); const { person, save } = require("./person.js");
const mode = process.argv[2] || "pro";
const NOW = "2027-01-04T08:00:00";
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
const navT = (P, t) => P.controls().find((e) => P.name(e).startsWith(t) && e.closest && e.closest(".iso-nav"));
const tab = async (P, t) => { const e = navT(P, t); if (!e) throw new Error("no tab " + t); await P.tap(e, 250); };
async function seed() {
  const a = await L.boot({ now: NOW, pro: true }); const P = person(a.w);
  const cols = [["Dairy Cow", 60, "Rack A"], ["Powder Orange", 40, "Rack A"], ["Rubber Ducky", 20, "Rack B"], ["Zebra", 30, "Rack B"], ["Magic Potion", 25, "Rack B"]];
  for (const [n, c, r] of cols) { await P.tap(P.find("Add A Colony") || P.find("Add Your First Colony"), 200); await P.fill("#newname", n); await tick(150); await P.fill("#newcount", String(c)); await P.fill("#newrack", r); await P.tap(P.findSel("#addgo"), 500); for (let i = 0; i < 4 && a.$("#close"); i++) { a.$("#close").click(); await tick(60); } }
  await tick(200); a.setNow("2027-01-11T08:00:00"); // a week on: the weekly jobs come due
  return { files: a.files, ls: (() => { const o = {}; for (let i = 0; i < a.w.localStorage.length; i++) { const k = a.w.localStorage.key(i); o[k] = a.w.localStorage.getItem(k); } return o; })() };
}
const JOBS = []; const job = (name, fn) => JOBS.push({ name, fn });
const logs = (a) => a.logs().filter((l) => (l.d.date || "").startsWith("2027-01-11"));
job("See what's due today", async (P, a) => { if (!/# Today/.test(P.text())) await tab(P, "Today"); return /Due|Nothing|Done/i.test(P.text()); });
job("Mist and feed one colony that's due (Dairy Cow)", async (P, a) => { await tab(P, "Today"); const c = P.find(/^Misted \+ Fed.*Dairy Cow/); if (!c) return "chips: " + P.names().filter((n) => /Dairy/.test(n)).join(" | "); await P.tap(c, 400); return logs(a).some((l) => /Dairy Cow/.test(l.summary + JSON.stringify(l.d))); });
job("Tend every colony that's due (Log All Due)", async (P, a) => { await tab(P, "Today"); const b = P.find(/^Log All Due/); if (!b) return "no Log All Due"; await P.tap(b, 500); if (P.find(/^(Log|Save|Yes|Tap Again)/) && /Tap Again/i.test(a.toast())) await P.tap(b, 500); return logs(a).length >= 5 || `${logs(a).length} logged; toast ${a.toast()}`; });
job("Log a count update (Zebra, about 45)", async (P, a) => { await tab(P, "Colonies"); await P.tap(/^Zebra/, 300); await P.tap(/Log Count Update/, 300); const box = a.$("#qty"); if (!box) return "no count box: " + P.names().slice(0, 40).join(" | "); await P.fill("#qty", "45"); await P.tap(P.findSel("#logbtn"), 400); return logs(a).some((l) => /45/.test(JSON.stringify(l.d))) || a.toast(); });
job("Log a sale: 10 Dairy Cow for $35 to a buyer", async (P, a) => { await tab(P, "Money"); await P.tap(/^Sale Or Trade$/, 300); await P.fill("#sfor", "Dairy Cow"); await tick(100); await P.fill("#sqty", "10"); await P.fill("#sprice", "35"); await P.fill("#sbuyer", "Sam"); await P.tap(P.findSel("#ssave"), 400); if (P.findSel("#ssave")) await P.tap(P.findSel("#ssave"), 400); return /Sold|Sale|Logged/i.test(a.toast()) || a.toast(); });
job("Log a sale from the colony page (Powder Orange, 5 for $20)", async (P, a) => { await tab(P, "Colonies"); await P.tap(/^Powder Orange/, 300); await P.tap("Sale", 300); await P.fill("#sqty", "5"); await P.fill("#sprice", "20"); await P.tap(P.findSel("#ssave"), 400); if (P.findSel("#ssave")) await P.tap(P.findSel("#ssave"), 400); return /Sold|Sale|Logged/i.test(a.toast()) || a.toast(); });
job("Log a purchase: leaf litter $12.99", async (P, a) => { await tab(P, "Money"); await P.tap(/^Purchase$/, 300); await P.fill("#bwhat", "Leaf Litter"); await P.fill("#bprice", "12.99"); await P.tap(P.findSel("#bsave"), 400); return /Bought|Purchase|Logged/i.test(a.toast()) || a.toast(); });
job("Log a split into a new bin (Rubber Ducky)", async (P, a) => { await tab(P, "Colonies"); await P.tap(/^Rubber Ducky/, 300); await P.tap("Log Something", 300).catch(async () => { await P.tap(/^Log Something/, 300); }); await P.tap("Split", 300); const opt = [...a.$("#fsplit").options].slice(-1)[0]; await P.fill("#fsplit", opt.value); await tick(80); if (a.$("#qty")) await P.fill("#qty", "8"); await P.tap(P.findSel("#logbtn"), 500); return a.bins().length > 5 || a.toast(); });
job("Find a colony (Zebra)", async (P, a) => { await P.tap("Search", 250); const box = P.els().find((e) => e.tagName === "INPUT" && P.drawn(e) && /search/i.test(P.name(e) + e.type + e.id)); await P.fill(box, "zeb"); await tick(300); await P.tap(/Zebra/, 300); return /# Zebra/.test(P.text()); });
job("Add a colony (Cubaris Jupiter, 12, paid $60)", async (P, a) => { await tab(P, "Colonies"); await P.tap("Add A Colony", 300); if (!a.$("#newname")) return "Pro sheet (Free limit)"; await P.fill("#newname", "Cubaris Jupiter"); await tick(150); await P.fill("#newcount", "12"); await P.fill("#newprice", "60").catch(() => {}); await P.tap(P.findSel("#addgo"), 500); return a.bins().some((b) => /Jupiter/.test(b.name)) || a.toast(); });
job("Back up everything to a file", async (P, a) => { await tab(P, "More"); await P.tap(/^Save A Backup File/, 400); const s = P.find(/^(Share|Save)/); if (s && !/Backup File/.test(P.name(s))) await P.tap(s, 400); return a.shared.length > 0 || /Backup|Saved|Shar/i.test(a.toast()) || a.toast(); });
job("See this month's money", async (P, a) => { await tab(P, "Money"); return /This Month|Spent|Net|No Money/i.test(P.text()); });
(async () => {
  const base = await seed(); const out = [];
  const run1 = async (fn, name) => { const a = await L.boot({ now: "2027-01-11T08:00:00", pro: mode === "pro", files: JSON.parse(JSON.stringify(base.files)), ls: base.ls }); const P = person(a.w); const opened = (P.text().match(/# [^\n]+/) || [""])[0]; P.start(name); let ok = false, err = ""; try { ok = await fn(P, a); } catch (e) { err = e.message.slice(0, 900); } const j = P.end(ok, err); return { a, P, j, ok, err, opened }; };
  if (process.env.PROBE) { const { a, P, err } = await run1(async (P, a) => { for (const st of process.env.PROBE.split("|")) { if (st.startsWith("tab:")) { await tab(P, st.slice(4)); continue; } if (st.startsWith("fill:")) { const [, k, v] = st.split(":"); await P.fill(k.startsWith("#") ? k : new RegExp(k), v); continue; } await P.tap(st.startsWith("/") ? new RegExp(st.slice(1, -1)) : st, 300); } }, "probe"); console.log(P.screen().join("\n")); if (err) console.log("ERR", err); console.log("TOAST:", a.toast()); if (process.env.IDS) console.log("BOXES:", P.els().filter((e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && P.drawn(e)).map((e) => "#" + e.id + "=" + P.name(e).slice(0, 30)).join(" | ")); process.exit(0); }
  for (const J of JOBS) {
    const { a, P, j, ok, err, opened } = await run1(J.fn, J.name);
    out.push(`${ok === true ? "✓" : ok ? "–" : "✗"}${typeof ok === "string" ? " " + ok : ""} ${J.name}: ${j.taps} taps, ${j.fills} boxes (opened on "${opened.slice(2)}")\n    ${j.path.join(" → ")}\n    toast: ${a.toast()}${err ? "\n    ERR: " + err : ""}`);
    save(`leaf-jobs-${mode}`, J.name.replace(/[^\w]+/g, "_").slice(0, 50), P.screen());
  }
  const txt = out.join("\n"); save(".", `leaf-jobs-${mode}`, txt); console.log(txt); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
