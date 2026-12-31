// E14 Siphon: a keeper's common jobs, each from a cold start of the app (what it opens on), through the real screens,
// counting taps and boxes filled. Free and Pro. A keeper with 4 tanks (seeded through the app's own scripts, the way the
// forms save). Output: OUT/out/sip-jobs-<free|pro>.txt
//   REPO=<checkout> node sip-jobs.js [free|pro]
const S = require("./sip-boot.js"); const { person, save } = require("./person.js");
const mode = process.argv[2] || "pro";
const NOW = "2027-01-04T08:00:00";
const day = (n) => { const d = new S.ND(new S.ND(NOW).getTime() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
async function seedFiles(free) {
  S.setNow(NOW); const phone = { forcePro: true }; const h = await S.boot(phone);
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  const tank = (name, ch) => h.send("fish_tank_update", { add: true, tank: name, changes: ch }).then(ok);
  const log = (t, a) => h.send("fish_log", { tank: t, ...a }).then(ok);
  await tank("Living Room 55", { group: "Fish", started: "2025-05-01", size: "55 gal", volume: 55, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Flakes", waterPreset: "community", livestock: [], equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }] });
  await tank("Shrimp 10", { group: "Shrimp", started: "2025-09-01", size: "10 gal", volume: 10, volumeUnit: "gal", wcDays: 7, feedDays: 2, food: "Shrimp Pellets", livestock: [] });
  await tank("Betta 5", { group: "Fish", started: "2026-02-01", size: "5 gal", volume: 5, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Betta Pellets", livestock: [] });
  if (!free) await tank("Quarantine 10", { group: "Fish", started: "2026-12-20", size: "10 gal", volume: 10, volumeUnit: "gal", wcDays: 3, feedDays: 1, food: "Flakes", livestock: [] });
  await log("Living Room 55", { type: "added", what: "Neon Tetra", count: 12, date: day(200), extra: { cat: "Fish" } });
  await log("Living Room 55", { type: "added", what: "Bronze Cory", count: 6, date: day(200), extra: { cat: "Fish" } });
  await log("Shrimp 10", { type: "added", what: "Blue Dream Shrimp", count: 40, date: day(100), extra: { cat: "Shrimp" } });
  await log("Betta 5", { type: "added", what: "Halfmoon Betta", count: 1, date: day(300), extra: { cat: "Fish" } });
  if (!free) await log("Quarantine 10", { type: "added", what: "Celestial Pearl Danio", count: 8, date: day(14), extra: { cat: "Fish" } });
  await log("Living Room 55", { type: "wc", pct: 30, date: day(7) });
  await log("Shrimp 10", { type: "wc", pct: 20, date: day(3) });
  await log("Betta 5", { type: "wc", pct: 50, date: day(9) });
  if (!free) await log("Quarantine 10", { type: "wc", pct: 30, date: day(3) });
  for (const t of ["Living Room 55", "Betta 5", ...(free ? [] : ["Quarantine 10"])]) await log(t, { type: "feed", what: "Flakes", date: day(1) });
  await log("Living Room 55", { type: "test", date: day(6), extra: { p_temp: 77, p_ph: 7.0, p_nh3: 0, p_no2: 0, p_no3: 20 } });
  await h.tick(200); h.pause(); await h.close();
  return phone;
}
const JOBS = [];
const job = (name, fn) => JOBS.push({ name, fn });
const T = (P, h) => ({ today: async () => P.tap(/^Today/, 250), tanks: async () => P.tap((P.find("Tanks", {}) && "Tanks") || /^Tanks/, 250) });
// ---- the jobs ----
job("See what's due today", async (P, h) => { const first = P.screen().join("\n"); if (!/# Today/.test(first)) await P.tap(/^Today/, 250); return /# Due Now|Nothing Due|All Done/i.test(P.text()); });
job("Log the water change that's due (Living Room 55)", async (P, h, pro) => {
  await P.tap(/^Today/, 250); if (P.find(/^Water Change · 2 Tanks/)) await P.tap(/^Water Change · 2 Tanks/, 200);
  if (pro) { await P.tap(/^Log: \d+% Water Change, Living Room 55/, 250); if (/Tap Again/.test(h.toast())) await P.tap(/Tap Again To Log: \d+% Water Change, Living Room 55/, 300); }
  else { await P.tap(/^\d+% Water Change, Living Room 55$/, 300); await P.tap("Water Change", 200); await P.tap("30% Water Change", 400); }
  return h.recs("log").some((r) => r.d.type === "wc" && /Living Room 55/.test(JSON.stringify(r)) && r.d.date === "2027-01-04");
});
job("Log both due water changes at once (Living Room 55, Quarantine 10)", async (P, h, pro) => {
  await P.tap(/^Today/, 250);
  if (pro) { await P.tap(/^Log All: Water Change/, 300); if (/Tap Again/.test(h.toast())) await P.tap(/^(Tap Again To )?Log All: Water Change/, 300); }
  else { return "n/a (Free keeper has 3 tanks; one due)"; for (const t of ["Living Room 55", "Quarantine 10"]) { if (!P.find(new RegExp(`^\\d+% Water Change, ${t}$`))) await P.tap(/^Water Change · 2 Tanks/, 200); await P.tap(new RegExp(`^\\d+% Water Change, ${t}$`), 300); await P.tap("Water Change", 200); await P.tap("30% Water Change", 400); await P.tap(/^Today/, 250); } }
  return h.recs("log").filter((r) => r.d.type === "wc" && r.d.date === "2027-01-04").length === 2;
});
job("Feed every tank that's due (Pro: 4 tanks, Free: 3)", async (P, h, pro) => {
  await P.tap(/^Today/, 250);
  if (pro) { await P.tap(/^Log All: Feed/, 300); if (/Tap Again/.test(h.toast())) await P.tap(/^(Tap Again To )?Log All: Feed/, 300); }
  else for (const t of ["Betta 5", "Living Room 55", "Shrimp 10"]) { if (!P.find(new RegExp(`^Feed .*, ${t}$`))) await P.tap(/^Feed · \d Tanks/, 200); await P.tap(new RegExp(`^Feed .*, ${t}$`), 300); await P.tap("Fed", 300); if (P.findSel("#logbtn")) await P.tap("#logbtn", 300, { sel: true }); await P.tap(/^Today/, 250); }
  return h.recs("log").filter((r) => r.d.type === "feed" && r.d.date === "2027-01-04").length === (pro ? 4 : 3);
});
job("Log a water test: temp, pH, ammonia, nitrite, nitrate (Living Room 55)", async (P, h) => {
  await P.tap(/Living Room 55, 55 gal/, 300); await P.tap("Test", 300);
  const vals = { Temp: "78", pH: "7.2", Ammonia: "0", Nitrite: "0", Nitrate: "15" };
  for (const [k, v] of Object.entries(vals)) await P.fill(new RegExp(`^${k}\\b`, "i"), v);
  await P.tap("#logbtn", 400, { sel: true }); return h.recs("log").some((r) => r.d.type === "test" && r.d.date === "2027-01-04");
});
job("Log a sale: 10 Blue Dream Shrimp for $30 to a buyer (Shrimp 10)", async (P, h) => {
  await P.tap("Money", 250); await P.tap(/^(Log A )?Sale$/, 300);
  await P.fill("#sfor", "Shrimp 10"); await P.fill("#swhat_sel", "Blue Dream Shrimp"); await P.fill("#sqty", "10"); await P.fill("#sprice", "30"); await P.fill("#sbuyer", "Sam");
  await P.tap("Save", 400); return h.recs("log").some((r) => r.d.type === "sale");
});
job("Log a purchase: 6 Otocinclus for $24 (Living Room 55)", async (P, h) => {
  await P.tap("Money", 250); await P.tap(/^(Log A )?Purchase$/, 300);
  await P.fill("#bfor", "Living Room 55"); await P.fill("#bcat", "Fish"); await P.fill("#bwhat_sel", "New Kind"); const t = P.findSel("#bwhat"); if (t) await P.fill("#bwhat", "Otocinclus"); await P.fill("#bqty", "6"); await P.fill("#bprice", "24");
  await P.tap("Save", 400); return h.recs("log").some((r) => /Otocinclus/.test(JSON.stringify(r)));
});
job("Log a loss: 1 Neon Tetra died (Living Room 55)", async (P, h) => {
  await P.tap(/Living Room 55, 55 gal/, 300); await P.tap("Livestock", 250); await P.tap("Log A Loss: Neon Tetra", 300); await P.fill(/^How Many/, "1"); await P.tap("#logbtn", 400, { sel: true });
  return h.recs("log").some((r) => r.d.type === "loss");
});
job("Find a tank by name (Betta 5)", async (P, h) => { await P.tap("Search", 250); await P.fill(/Search/, "betta"); await h.tick(300); await P.tap(/^Betta 5/, 300); return /# Betta 5/.test(P.text()); });
job("Find an animal (Pro: Celestial Pearl Danio; Free: Halfmoon Betta) and see its tank", async (P, h, pro) => { await P.tap("Search", 250); await P.fill(/Search/, pro ? "pearl" : "halfmoon"); await h.tick(300); await P.tap(pro ? /Celestial Pearl/ : /Halfmoon Betta/, 300); return pro ? /Quarantine 10/.test(P.text()) : /Betta 5/.test(P.text()); });
job("Add a new tank (Grow-Out 20, 20 gal, water change every 7 days)", async (P, h) => {
  await P.tap("Add A Tank", 300);
  await P.fill(/^Name$/, "Grow-Out 20"); await P.fill(/^Volume/, "20"); await P.tap("Save", 500);
  return h.list("tanks").some((t) => t.summary === "Grow-Out 20");
});
job("Add new livestock to a tank (5 Amano Shrimp into Living Room 55)", async (P, h) => {
  await P.tap(/Living Room 55, 55 gal/, 300); await P.tap("Log Something For Living Room 55", 300); await P.tap("Livestock", 300);
  await P.fill("#f_what_sel", "New Kind"); await h.tick(150); const nb = P.els().find((e) => e.tagName === "INPUT" && P.drawn(e) && /Kind's Name|Name/i.test(P.name(e)) && e.id !== "f_count"); if (nb) await P.fill(nb, "Amano Shrimp"); else throw new Error("no name box: " + P.els().filter((e) => /^(INPUT|SELECT)$/.test(e.tagName) && P.drawn(e)).map((e) => "#" + e.id + " " + P.name(e).slice(0, 25)).join(" | ")); await P.fill("#f_count", "5");
  await P.tap("#logbtn", 400, { sel: true }); return h.recs("log").some((r) => /Amano/i.test(JSON.stringify(r)));
});
job("Back up everything to a file", async (P, h) => { await P.tap("More", 250); await P.tap(/^Backup & Restore/, 300); await P.tap(/^Export A Backup File/, 400); const fb = P.find("Share", {}); const shares = P.find("Share", { all: true }); await P.tap(shares[shares.length - 1], 600); return h.shared.length > 0 || /Backup|Saved|Exported|Shar/i.test(h.toast()) || JSON.stringify(h.shared).length > 2; });
job("See this month's money (in, spent, net)", async (P, h) => { await P.tap("Money", 300); return /This Month|Spent|Net/i.test(P.text()) || "(no money logged yet: empty Money tab)"; });
(async () => {
  const base = await seedFiles(mode === "free"); const out = [];
  if (process.env.PROBE) { // PROBE="tap1|tap2|fill:Label:value|..." prints the screen after them (for learning a flow)
    S.setNow(NOW); const phone = JSON.parse(JSON.stringify({ files: base.files, ls: base.ls })); phone.forcePro = mode === "pro";
    const h = await S.boot(phone); const P = person(h.w);
    for (const st of process.env.PROBE.split("|")) { try { if (st.startsWith("fill:")) { const [, k, v] = st.split(":"); await P.fill(k.startsWith("#") ? k : new RegExp(k), v); } else await P.tap(st.startsWith("/") ? new RegExp(st.slice(1, -1)) : st, 300); } catch (e) { console.log("!! " + e.message.slice(0, 2500)); break; } }
    console.log(P.screen().join("\n")); console.log("TOAST:", h.toast()); if (process.env.IDS) console.log("BOXES:", P.els().filter((e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && P.drawn(e)).map((e) => "#" + e.id + "=" + P.name(e).slice(0, 30)).join(" | ")); console.log("LOG:", JSON.stringify(h.recs("log").slice(-2).map((r) => r.d))); process.exit(0);
  }
  for (const J of JOBS) {
    S.setNow(NOW);
    const phone = JSON.parse(JSON.stringify({ files: base.files, ls: base.ls })); phone.forcePro = mode === "pro";
    const h = await S.boot(phone); const P = person(h.w);
    const opened = (P.text().match(/# [^\n]+/) || [""])[0];
    P.start(J.name); let ok = false, err = "";
    try { ok = await J.fn(P, h, mode === "pro"); } catch (e) { err = e.message.slice(0, 900); }
    const j = P.end(ok, err);
    out.push(`${ok === true ? "✓" : ok ? "–" : "✗"}${typeof ok === "string" ? " " + ok : ""} ${J.name}: ${j.taps} taps, ${j.fills} boxes (opened on "${opened.slice(2)}")\n    ${j.path.join(" → ")}\n    toast: ${h.toast()}${err ? "\n    ERR: " + err : ""}`);
    save(`sip-jobs-${mode}`, J.name.replace(/[^\w]+/g, "_").slice(0, 50), P.screen());
    h.pause(); await h.close();
  }
  const txt = out.join("\n"); save(".", `sip-jobs-${mode}`, txt); console.log(txt); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
