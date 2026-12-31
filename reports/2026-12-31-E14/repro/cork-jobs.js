// E14 Corkbark: a keeper's common jobs, each from a cold start (what it opens on), through the real screens, counting taps
// and boxes filled. A keeper with 5 animals (the 3 sample animals kept as their own, plus 2 corn snakes added through Add An
// Animal with Last Fed). Free (5 animals is Free's limit) and Pro. Output: OUT/out/cork-jobs-<free|pro>.txt
//   REPO=<checkout> node cork-jobs.js [free|pro]      PROBE="tap|fill:#id:value|..." prints the screen after the taps
const fs = require("fs"), path = require("path");
const C = require("./cork-boot.js"); const { person, save } = require("./person.js");
const mode = process.argv[2] || "pro";
const NOW = Date.parse("2027-01-04T08:00:00");
async function bootC(store) {
  const h = await C.boot({ store, now: NOW });
  const st = h.w.document.createElement("style"); st.textContent = fs.readFileSync(path.join(C.REPO, "apps/reptile/www/styles.css"), "utf8"); h.w.document.head.appendChild(st);
  if (mode === "pro") { h.R.db.settings.pro = true; }
  return h;
}
async function seed() {
  const h = await bootC({}); const P = person(h.w);
  await P.tap("Try With Sample Animals", 500); await P.tap("Keep Them", 400);
  for (const [n, sp, lf] of [["Kernel", "Corn Snake", "2026-12-28"], ["Pepper", "Corn Snake", "2026-12-30"]]) {
    await P.tap("Add Animal", 300); await P.fill("#a_name", n); await P.fill("#a_species", sp); await h.sleep(150); await P.fill("#a_lastfed", lf); await P.fill("#a_prey", "Small Mouse");
    await P.tap(P.findSel('#sheethost [data-act="save"]'), 400);
  }
  await h.sleep(200); const o = {}; for (let i = 0; i < h.w.localStorage.length; i++) { const k = h.w.localStorage.key(i); o[k] = h.w.localStorage.getItem(k); } return o;
}
const JOBS = []; const job = (name, fn) => JOBS.push({ name, fn });
const navT = (P, t) => P.controls().find((e) => P.name(e).replace(/\s+,/, ",").startsWith(t) && e.dataset && e.dataset.act === "tab");
const tab = async (P, t) => { const e = navT(P, t); if (!e) throw new Error("no tab " + t); await P.tap(e, 250); };
const save1 = (P) => P.tap(P.findSel('#sheethost [data-act="save"]'), 400);
const logs = (h) => h.R.db.lists.log.map((x) => ({ s: x.summary, d: JSON.parse(x.description || "{}") }));
const todayLogs = (h, type) => logs(h).filter((l) => (l.d.date || "").startsWith("2027-01-04") && (!type || l.d.type === type || l.d.kind === type || new RegExp(type, "i").test(l.s)));
job("See what's due today", async (P, h) => { if (!/# Today/.test(P.text())) await tab(P, "Today"); return /# Needs Doing|Nothing Due|All Done/i.test(P.text()); });
job("Feed one animal that's due (Mango, Dubia Roaches)", async (P, h) => { await tab(P, "Today"); await P.tap("Fed: Mango", 300); await P.tap("Fed", 400); if (P.findSel('#sheethost [data-act="save"]')) await save1(P); return todayLogs(h).length > 0 && /Fed|Logged/i.test(h.toast()); });
job("Feed every animal that's due (Done For All)", async (P, h) => { await tab(P, "Today"); const b = P.find(/^Feeding: Done For All/); if (!b) return "no Done For All (" + P.names().filter((n) => /Fed:|Feed/.test(n)).join(" | ") + ")"; await P.tap(b, 400); if (P.findSel('#sheethost [data-act="save"]')) await save1(P); else if (P.find(/^(Log|Save|Done|Feed) \d|^Log All|^Save/)) await P.tap(/^(Log|Save|Done|Feed) \d|^Log All|^Save/, 400); return todayLogs(h).length >= 2; });
job("Log a refused feeding (Noodle, from Today)", async (P, h) => { await tab(P, "Today"); await P.tap("Fed: Noodle", 300); await P.tap("Refused", 400); if (P.findSel('#sheethost [data-act="save"]')) await save1(P); return todayLogs(h).some((l) => /refus/i.test(JSON.stringify(l))); });
job("Log a shed (Noodle, complete)", async (P, h) => { await tab(P, "Animals"); await P.tap(/^Sample: Noodle|^Noodle/, 300); await P.tap(/^Shed/, 300); await P.tap(P.find("Shed", { all: true }).find((e) => e.getAttribute("role") === "menuitem"), 400); if (P.findSel('#sheethost [data-act="save"]')) await save1(P); return todayLogs(h).some((l) => /shed/i.test(JSON.stringify(l))); });
job("Log a weight (Mango, 70 g)", async (P, h) => { await tab(P, "Animals"); await P.tap(/^Sample: Mango|^Mango/, 300); await P.tap(/^Weigh|^Weight/, 300); const box = P.els().find((e) => e.tagName === "INPUT" && P.drawn(e) && /weight|grams|\bg\b/i.test(P.name(e))); if (!box) throw new Error("no weight box: " + P.names().join(" | ").slice(0, 800)); await P.fill(box, "70"); await save1(P); return todayLogs(h).some((l) => /70/.test(JSON.stringify(l))); });
job("Log misting (Azul)", async (P, h) => { await tab(P, "Today"); const d = P.find(/^Azul Misting/); if (!d) return "not due today"; const done = P.controls().filter((e) => P.name(e) === "Done"); const idx = P.controls().indexOf(d); const btn = P.controls().slice(idx).find((e) => P.name(e) === "Done"); await P.tap(btn, 400); return /Done|Logged|Mist/i.test(h.toast()); });
job("Log a sale: Pepper sold for $60 to a buyer", async (P, h) => { await tab(P, "Money"); await P.tap(/^Sale$/, 300); const boxes = P.els().filter((e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && P.drawn(e)); const by = (re) => boxes.find((e) => re.test(P.name(e))); const what = by(/^(Animal|What|Which)/i); if (!what) throw new Error("boxes: " + boxes.map((e) => "#" + e.id + " " + P.name(e).slice(0, 30)).join(" | ")); await P.fill(what, /Pepper/); if (what.tagName !== "SELECT") await P.fill(what, "Pepper"); const pr = by(/price|\$|amount|total/i); await P.fill(pr, "60"); const bu = by(/buyer|to\b/i); if (bu) await P.fill(bu, "Sam"); await save1(P); return /Sale|Sold|Logged/i.test(h.toast()) || logs(h).some((l) => /sale/i.test(JSON.stringify(l.d))); });
job("Log a purchase: a bag of frozen mice $25", async (P, h) => { await tab(P, "Money"); await P.tap(/^Purchase$/, 300); const boxes = P.els().filter((e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && P.drawn(e)); const by = (re) => boxes.find((e) => re.test(P.name(e))); const what = by(/^(What|Item)/i); if (!what) throw new Error("boxes: " + boxes.map((e) => "#" + e.id + " " + P.name(e).slice(0, 30)).join(" | ")); await P.fill(what, "Frozen Small Mice"); await P.fill(by(/price|\$|paid|amount|total/i), "25"); await save1(P); return /Purchase|Logged|Saved/i.test(h.toast()); });
job("Find an animal by name (Kernel)", async (P, h) => { await P.tap("Search", 250); const box = P.els().find((e) => e.tagName === "INPUT" && P.drawn(e) && /search/i.test(P.name(e) + e.type + e.id)); await P.fill(box, "kern"); await h.sleep(300); await P.tap(/Kernel/, 300); return /Kernel/.test(P.text()); });
job("Find animals by species (all corn snakes)", async (P, h) => { await P.tap("Search", 250); const box = P.els().find((e) => e.tagName === "INPUT" && P.drawn(e) && /search/i.test(P.name(e) + e.type + e.id)); await P.fill(box, "corn snake"); await h.sleep(300); const hits = P.names().filter((n) => /Kernel|Pepper/.test(n)); return hits.length >= 2 || `found: ${hits.join(" | ")}`; });
job("Add an animal (Basil, Bearded Dragon, last fed Jan 3)", async (P, h) => { await tab(P, "Animals"); await P.tap("Add Animal", 300); if (!P.findSel("#a_name")) return "Pro sheet (Free limit)"; await P.fill("#a_name", "Basil"); await P.fill("#a_species", "Bearded Dragon"); await P.fill("#a_lastfed", "2027-01-03"); await save1(P); return h.R.db.lists.animals.some((a) => a.summary === "Basil"); });
job("Back up everything to a file", async (P, h) => { await tab(P, "More"); await P.tap(/^Backup & Restore/, 300); const b = P.find(/^(Save A Backup|Back Up Now|Make A Backup|Export A Backup|Save Backup|Backup File)/); if (!b) return "no backup button: " + P.names().join(" | ").slice(0, 600); await P.tap(b, 500); const s = P.find(/^(Share|Save)/); if (s) await P.tap(s, 500); return /Backup|Saved|Shar/i.test(h.toast()) || h.toasts.join(" "); });
job("See this month's money", async (P, h) => { await tab(P, "Money"); return /This Month|Spent|Net|No Money/i.test(P.text()); });
(async () => {
  const base = await seed(); const out = [];
  const run1 = async (fn, name) => { const h = await bootC(base); const P = person(h.w); const opened = (P.text().match(/# [^\n]+/) || [""])[0]; P.start(name); let ok = false, err = ""; try { ok = await fn(P, h); } catch (e) { err = e.message.slice(0, 900); } const j = P.end(ok, err); return { h, P, j, ok, err, opened }; };
  if (process.env.PROBE) { const { h, P } = await run1(async (P, h) => { for (const st of process.env.PROBE.split("|")) { if (st.startsWith("tab:")) { await tab(P, st.slice(4)); continue; } if (st.startsWith("fill:")) { const [, k, v] = st.split(":"); await P.fill(k.startsWith("#") ? k : new RegExp(k), v); continue; } await P.tap(st.startsWith("/") ? new RegExp(st.slice(1, -1)) : st, 300); } }, "probe"); console.log(P.screen().join("\n")); console.log("TOASTS:", h.toasts.join(" ⟫ ")); if (process.env.IDS) console.log("BOXES:", P.els().filter((e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && P.drawn(e)).map((e) => "#" + e.id + "=" + P.name(e).slice(0, 30)).join(" | ")); process.exit(0); }
  for (const J of JOBS) {
    const { h, P, j, ok, err, opened } = await run1(J.fn, J.name);
    out.push(`${ok === true ? "✓" : ok ? "–" : "✗"}${typeof ok === "string" ? " " + ok : ""} ${J.name}: ${j.taps} taps, ${j.fills} boxes (opened on "${opened.slice(2)}")\n    ${j.path.join(" → ")}\n    toasts: ${h.toasts.join(" ⟫ ")}${err ? "\n    ERR: " + err : ""}`);
    save(`cork-jobs-${mode}`, J.name.replace(/[^\w]+/g, "_").slice(0, 50), P.screen());
  }
  const txt = out.join("\n"); save(".", `cork-jobs-${mode}`, txt); console.log(txt); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
