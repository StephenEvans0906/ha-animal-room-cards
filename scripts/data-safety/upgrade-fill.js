// Run by upgrade-fixtures.js inside an older commit's tree (as test/__fill.js, beside that commit's own rig): fills the
// app with two years of real-looking use through that build's own code, restarts it once, and writes what it left in
// the phone's storage, with the counts to expect, to the fixture file. Not a test itself.
"use strict";
const fs = require("fs"), path = require("path");
const [app, sha, why, out] = process.argv.slice(2);
const NOW = "2026-12-24T10:00:00";
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const day = (base, n) => { const d = new Date(`${base}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
// a small but real-looking photo: a data URL whose body is base64 (what every app checks)
const photo = (n) => { const b = Buffer.alloc(1500 + n * 37); for (let i = 0; i < b.length; i++) b[i] = (i * 31 + n * 7) & 255; b[0] = 0xff; b[1] = 0xd8; return "data:image/jpeg;base64," + b.toString("base64"); };
const have = (p) => fs.existsSync(path.join(__dirname, "..", p));
const write = (o) => { fs.writeFileSync(out, JSON.stringify({ app, commit: sha, why, made: NOW, ...o }, null, 1) + "\n"); };

async function corkbark() {
  const { boot } = require("./reptile-app-rig.js");
  const now = Date.parse("2026-12-24T15:00:00");
  let h = await boot({}, now);
  const w = h.w, R = h.R, db = R.db, L = w.ReptileLogic, sitter = have("apps/reptile/www/rsitter.js"), timeline = typeof db.addPhoto === "function";
  if (h.addFeeder) { await h.addFeeder("Small Mice", 40); await h.addFeeder("Crickets", 150); }
  const zone = (t) => ({ tz: -new Date(t).getTimezoneOffset() });
  let ts = Date.parse("2024-12-01T09:00:00");
  const apply = (plan) => { if (!plan.result.ok) throw new Error(plan.result.error); db.apply(plan); };
  const SP = [["Noodle", "Ball Python", "2023-04-02"], ["Mango", "Leopard Gecko", "2024-01-15"], ["Basil", "Crested Gecko", "2024-06-20"], ["Rex", "Bearded Dragon", "2023-09-09"], ["Juniper", "Corn Snake", "2025-02-11"], ["Pip", "Gargoyle Gecko", "2025-07-30"], ["Ziggy", "Blue Tongue Skink", "2024-11-03"], ["Olive", "Hognose Snake", "2026-03-01"]];
  for (const [n, s, acq] of SP) apply(L.update(db.forLogic(), { animal: n, add: true, changes: { species: s, acquired: acq, sex: rnd() < 0.5 ? "male" : "female", feedEvery: 7 + Math.floor(rnd() * 7) } }, ts++, zone(ts)));
  let nlog = 0;
  for (let d = 0; d < 730; d += 1) {
    const date = day("2024-12-24", d);
    for (const [n, , acq] of SP) {
      if (date < acq) continue;
      const r = rnd();
      let x = null;
      if (d % 9 === SP.findIndex((a) => a[0] === n)) x = { type: "feed", prey: "Small Mice", grams: 20 + Math.floor(rnd() * 30) };
      else if (r < 0.012) x = { type: "shed", quality: "complete" };
      else if (r < 0.03) x = { type: "weight", grams: 300 + Math.floor(rnd() * 900) };
      else if (r < 0.034) x = { type: "note", note: `Checked ${n}: all good 👍 <b>not bold</b>` };
      if (!x) continue;
      ts += 3600000; apply(L.log(db.forLogic(), { source: "app", animal: n, date, ...x }, ts, zone(ts))); nlog++;
    }
  }
  apply(L.log(db.forLogic(), { source: "app", type: "expense", what: "Heat Mat", price: 24.99, cat: "Gear", date: "2026-11-02" }, ++ts, zone(ts))); nlog++;
  db.settings.remind = { on: true, hour: 8 };
  db.settings.pro = true;
  db.settings.feedDay = 0;
  if (sitter) db.settings.sitter = { owner: { name: "Sam Keeper", phone: "555-0100" }, backup: { name: "Alex", phone: "555-0101" }, vet: { name: "Desert Exotics Vet", phone: "555-0199" }, notes: "Feed frozen-thawed only. Heat lamp on a timer.", itemNotes: {}, from: "2026-12-26", to: "2027-01-02" };
  await db.save();
  const ids = db.lists.animals.map((x) => JSON.parse(x.description).id);
  const photos = {};
  for (let i = 0; i < ids.length; i++) {
    if (i === 7) continue; // one animal without a photo
    if (timeline) { const n = i < 3 ? 3 : 1; for (let k = 0; k < n; k++) await db.addPhoto(ids[i], photo(i * 10 + k), Date.parse("2025-01-01T10:00:00") + (i * 10 + k) * 86400000 * 9, k ? `Week ${k}` : ""); photos[ids[i]] = n; }
    else { await db.setPhoto(ids[i], photo(i * 10)); photos[ids[i]] = 1; }
  }
  await db.save();
  // a restart of the same build (its own start-up tidy runs), then what it left
  const store = h.dump();
  h = await boot(store, now + 3600000);
  const after = h.dump();
  const freezer = h.R.db.lists.freezer.length;
  write({ storage: { localStorage: after }, expect: { animals: SP.length, log: h.R.db.lists.log.length, freezer, photos, sitter, remind: true, pro: true, names: SP.map((a) => a[0]) } });
  console.log(`${SP.length} animals, ${nlog} log, ${freezer} freezer, ${Object.values(photos).reduce((a, b) => a + b, 0)} photos${sitter ? ", sitter" : ""}`);
}

async function leaflitter() {
  const B = require("./iso-boot.js");
  const files = {};
  let h = await B.boot({ files });
  const send = (service, data) => h.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
  const SP = [["Porcellio laevis Dairy Cow", "2025-01-10", 30], ["Armadillidium vulgare", "2024-12-28", 50], ["Cubaris murina", "2025-05-05", 12], ["Porcellionides pruinosus Powder Blue", "2025-03-01", 40], ["Armadillidium maculatum", "2026-02-14", 10], ["Springtails Silver", "2025-01-01", 100]];
  // added on their own day (the script dates Added as today, so the clock goes there)
  for (const [sp, , n] of SP) { const r = await send("isopod_add", { species: sp, count: String(n) }); if (!r || !r.ok) throw new Error("add " + sp + ": " + JSON.stringify(r)); }
  let nlog = SP.length;
  const EV = ["Misted & Fed", "Misted & Fed", "Misted & Fed", "Misted", "Fed", "Count Update", "Note"];
  for (let d = 0; d < 730; d += 2) {
    const date = day("2024-12-24", d);
    for (const [sp, from] of SP) {
      if (date < from || rnd() > 0.45) continue;
      const ev = EV[Math.floor(rnd() * EV.length)];
      const x = { species: sp, event: ev, date };
      if (ev === "Count Update") x.quantity = String(10 + Math.floor(rnd() * 200));
      if (ev === "Note") x.note = "Molting well, lots of mancae 🐛";
      const r = await send("isopod_log", x); if (!r || !r.ok) continue; nlog++;
    }
  }
  const r1 = await send("isopod_log", { event: "Bought", what: "Leaf Litter Bag", price: "12.50", date: "2026-10-01", cat: "Supplies" }); if (r1 && r1.ok) nlog++;
  const r2 = await send("isopod_log", { species: SP[0][0], event: "Sold", quantity: "10", price: "40", buyer: "Jordan", date: "2026-11-20" }); if (r2 && r2.ok) nlog++;
  const w = h.w;
  const sitter = !!(w.IsoApp && w.IsoApp.sitterSave);
  if (sitter) await w.IsoApp.sitterSave({ owner: { name: "Sam Keeper", phone: "555-0100" }, vet: { name: "Bug Vet", phone: "555-0199" }, notes: "Mist the tropical bins daily.", itemNotes: {}, from: "2026-12-26", to: "2027-01-02" });
  w.localStorage.setItem("isopod/remind", "on"); w.localStorage.setItem("isopod/remindAt", "08:00");
  await B.tick(300);
  const ls = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); ls[k] = w.localStorage.getItem(k); }
  const counts = { tanks: h.lists().tanks.length, log: h.lists().log.length };
  // restart once on the same files
  h = await B.boot({ files });
  await B.tick(200);
  write({ storage: { files, localStorage: ls }, expect: { colonies: SP.length, log: counts.log, sitter, remind: true, names: SP.map((a) => a[0]) } });
  console.log(`${SP.length} colonies, ${counts.log} log${sitter ? ", sitter" : ""}`);
}

async function siphon() {
  const B = require("./app-boot.js");
  const files = {};
  let h = await B.boot({ files, pro: true });
  await B.seed(h);
  const send = h.send;
  const TK = ["Black Rose", "Murder Bowl", "Lotl Lounge"];
  let n = 0;
  for (let d = 0; d < 730; d += 3) {
    const date = day("2024-12-20", d);
    for (const t of TK) {
      const r = rnd(); let x;
      if (r < 0.35) x = { type: "wc", pct: 20 + Math.floor(rnd() * 30) };
      else if (r < 0.55) x = { type: "test", extra: { p_temp: 76 + Math.floor(rnd() * 5), p_ph: 6.6, p_no3: Math.floor(rnd() * 30) } };
      else if (r < 0.6) x = { type: "note", what: "Trimmed the stems 🌿 & <i>moved</i> driftwood" };
      else continue;
      const res = await send("fish_log", { tank: t, date, ...x }); if (res && res.ok !== false) n++;
    }
  }
  const w = h.w, sitter = !!w.SiphonSitter || fs.existsSync(path.join(__dirname, "../app/www/sitter-siphon.js"));
  if (sitter && files["fishroom/sitter.json"] === undefined) files["fishroom/sitter.json"] = JSON.stringify({ owner: { name: "Sam Keeper", phone: "555-0100" }, vet: { name: "Fish Vet", phone: "555-0199" }, notes: "Feed a pinch once a day.", itemNotes: {}, from: "2026-12-26", to: "2027-01-02" });
  await B.tick(400);
  const ls = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); ls[k] = w.localStorage.getItem(k); }
  const tanks = h.list("tanks").length, log = h.list("log").length;
  write({ storage: { files, localStorage: ls }, expect: { tanks, log, sitter, names: h.list("tanks").map((x) => x.summary) } });
  console.log(`${tanks} tanks, ${log} log${sitter ? ", sitter" : ""}`);
}

({ corkbark, leaflitter, siphon })[app]().then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
