// R5 copy: Kyle's own care item is stored as this build's Edit Animal saves it (careOwn with every: 3, apps/reptile/www/rapp.js:1475).
// D1 Corkbark round trips with every Dec 25 field: animal `careOwn` (+ care / careSet own_ keys), `checkup`, `forSale`,
// `archivedWhy` / `archivedOn`; log `dust` / `dusted`, `fecal` / `parasite`, sale `ship`; settings `cultures`, `away`,
// `sitter`; the Hand Over Records file.
//   1. Backup (db.exportBackup, what Back Up Now saves) -> Restore From A File -> Undo Restore
//   2. this build's storage under the previous release (8546da2, Corkbark 27), the edits a person makes there (Edit Animal,
//      Pet Sitter Sheet, Fed, archive / bring back), then this build again; a backup through the previous release
//   3. Hand Over Records -> opened on another phone
//   4. the previous release's own data opened here
//   REPO=<checkout> node cork-rt.js
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wA"), OUT = path.resolve(__dirname, ".."), OLD = path.resolve(process.env.OLD || path.join(OUT, "old"));
const { boot, sleep } = require("./cork.js");
const J = JSON.stringify, P = JSON.parse;
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const LISTS = ["animals", "log", "freezer", "supplies"];
const sortKeys = (x) => (Array.isArray(x) ? x.map(sortKeys) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortKeys(x[k])])) : x);
const lists = (st) => Object.fromEntries(LISTS.map((l) => [l, P(st[`reptileroom/${l}.json`] || "[]")]));
const settings = (st) => P(st["reptileroom/settings.json"] || "{}");
function byId(st) { const L = lists(st), o = {}; for (const l of LISTS) { o[l] = {}; for (const it of L[l]) { const d = P(it.description || "{}"); o[l][String(d.id || it.uid)] = { s: it.summary, d }; } } return o; }
function diff(a, b) { const A = byId(a), B = byId(b), r = []; for (const l of LISTS) for (const id of new Set([...Object.keys(A[l]), ...Object.keys(B[l])])) { const x = A[l][id] && J(sortKeys(A[l][id])), y = B[l][id] && J(sortKeys(B[l][id])); if (x !== y) r.push(`${l} ${id}: ${x ? x.slice(0, 500) : "(missing)"}\n   -> ${y ? y.slice(0, 500) : "(missing)"}`); } return r; }
const NEWA = ["careOwn", "care", "careSet", "checkup", "forSale", "archivedWhy", "archivedOn", "archived"], NEWL = ["dust", "dusted", "fecal", "parasite", "ship"], NEWS = ["cultures", "away", "sitter"];
const animal = (st, name) => { const it = lists(st).animals.find((x) => x.summary === name); return it ? P(it.description) : null; };
// a phone with every new field: animals added through Add Animal, then the new fields as the app's sheets save them
async function make(h, pre = "") {
  await h.addFeeder("Small Dubia", 50);
  await h.addAnimal(`${pre}Kyle`); await h.addAnimal(`${pre}Pumpkin`); await h.addAnimal(`${pre}Old Boy`);
  const db = h.R.db, T = "2026-12-24";
  const set = (name, p) => { const it = db.lists.animals.find((x) => x.summary === name); const d = P(it.description); Object.assign(d, p); it.description = J(d); return d; };
  const kyle = set(`${pre}Kyle`, { group: "lizard", feedMode: "schedule", feedDays: 2, prey: "Dubia Roaches", careOwn: [{ k: "own_outdoor_time", name: "Outdoor Time", every: 3 }], care: { mist: 1, own_outdoor_time: 3 }, careSet: { mist: "2026-12-22", own_outdoor_time: "2026-12-21" }, checkup: 12 });
  const pump = set(`${pre}Pumpkin`, { forSale: { since: "2026-12-20", price: 150, note: "proven breeder" } });
  set(`${pre}Old Boy`, { archived: true, archivedOn: "2026-12-10", archivedWhy: "rehomed" });
  const add = (d, summary) => db.lists.log.push({ uid: `u-${pre}${d.id}`, summary, status: "needs_action", description: J({ v: 1, updated: Date.now(), ...d }) });
  add({ id: `l-${pre}feed`, animalId: kyle.id, type: "feed", date: "2026-12-23", sortKey: Date.parse("2026-12-23T08:00:00"), prey: "Dubia Roaches", count: 3, dust: "d3", dusted: true }, "Fed 3 Dubia Roaches");
  add({ id: `l-${pre}vet`, animalId: kyle.id, type: "vet", date: "2026-12-15", sortKey: Date.parse("2026-12-15T08:00:00"), note: "yearly", fecal: "pos", parasite: "Pinworms" }, "Vet");
  add({ id: `l-${pre}sale`, animalId: pump.id, type: "sale", date: "2026-12-22", sortKey: Date.parse("2026-12-22T08:00:00"), price: 150, buyer: "Jo", ship: { date: "2026-12-22", carrier: "FedEx", track: "7700 1111", arrived: "ok" } }, "Sold Pumpkin");
  db.settings.cultures = [{ id: `c-${pre}1`, name: "Fruit Flies", kind: "ff", started: "2026-12-10", restart: 14, care: null, level: "ok", lastCare: "2026-12-20" }];
  db.settings.away = { off: ["2026-12-01|2026-12-03"], seen: ["2026-11-20|2026-11-25"] };
  db.settings.sitter = { ...(db.settings.sitter || {}), from: "2026-12-26", to: "2026-12-30", vet: { name: "Dr. Gecko", phone: "555-0101" } };
  await db.save(); h.R.refresh && h.R.refresh(); h.R.render(); await sleep(60);
}
const keepStore = (h) => { const d = h.dump(), o = {}; for (const [k, v] of Object.entries(d)) if (k.startsWith("reptileroom/") && !/before-restore/.test(k)) o[k] = v; return o; };
async function restoreText(h, text) {
  h.R.importText(text); await sleep(80);
  const go = h.$$('#sheet [data-act="save"], .sheet [data-act="save"]').pop() || h.$('[data-act="save"]');
  if (!go) throw new Error("no restore button: " + h.toast());
  go.click(); await sleep(300);
  return h.toast();
}
(async () => {
  say("## 1. Backup -> Restore -> Undo Restore");
  const A = await boot(REPO); await make(A);
  const aStore = keepStore(A), bk = await A.R.db.exportBackup(new Date());
  const doc = P(bk); say(`backup: ${doc.lists.animals.length} animals, ${doc.lists.log.length} log, settings keys ${Object.keys(doc.settings || {}).join(",")}`);
  const B = await boot(REPO); await make(B, "B ");
  const bStore = keepStore(B);
  say("restore:", await restoreText(B, bk));
  let d = diff(aStore, keepStore(B));
  check(!d.length, "the restored phone has every animal and entry unchanged (careOwn, checkup, forSale, archivedWhy, dust, fecal, ship)", d.slice(0, 4).join("\n"));
  for (const k of NEWS) check(J(settings(aStore)[k]) === J(settings(keepStore(B))[k]), `settings.${k} restored`, `${J(settings(aStore)[k])}\n${J(settings(keepStore(B))[k])}`);
  const act = B.$("#toastact"); check(act && !act.classList.contains("hidden"), "the toast offers Undo Restore");
  act.click(); await sleep(300); say("undo:", B.toast());
  d = diff(bStore, keepStore(B));
  check(!d.length, "Undo Restore: the phone's own animals and entries are back", d.slice(0, 4).join("\n"));
  for (const k of NEWS) check(J(settings(bStore)[k]) === J(settings(keepStore(B))[k]), `Undo Restore: settings.${k} is the phone's own`, `${J(settings(bStore)[k])}\n${J(settings(keepStore(B))[k])}`);
  // restore, undo, restore again, undo
  await restoreText(B, bk); B.$("#toastact").click(); await sleep(300); await restoreText(B, bk); B.$("#toastact").click(); await sleep(300);
  d = diff(bStore, keepStore(B)); check(!d.length, "restore, undo, restore again, undo: the phone's own data is back", d.slice(0, 2).join("\n"));
  // what this build makes of the restored data: Today and the model
  const m = A.R.model; const k = m && m.byId && Object.values(m.byId).find((x) => x.name === "Kyle");
  say("Kyle on phone A:", J({ own: k && (k.careDue || []).filter((x) => x.own).map((x) => [x.name, x.every, x.due]), checkup: k && (k.checkupDue || k.nextCheckup) }));

  say("\n## 2. This build's storage in the previous release (8546da2), edited there, then this build again");
  const O = await boot(OLD, aStore);
  check(!O.errors.length, "the previous release starts with no error", O.errors.join("\n"));
  d = diff(aStore, keepStore(O)); check(!d.length, "the previous release starts with no record rewritten", d.slice(0, 3).join("\n"));
  check(J(settings(aStore)) === J(settings(keepStore(O))), "... and settings.json untouched at start", `${J(settings(aStore))}\n${J(settings(keepStore(O)))}`);
  const steps = [];
  const step = async (n, fn) => { try { await fn(); steps.push(`ok ${n}: ${O.toast()}`); } catch (e) { steps.push(`ERR ${n}: ${e.message}`); } };
  const openAnimal = async (name) => { await O.click('[data-act="tab"][data-t="animals"]'); const el = O.$$('[data-act="animal"]').find((x) => x.textContent.includes(name)); if (!el) throw new Error(`no ${name} on Animals`); el.click(); await sleep(60); };
  await step("Edit Animal Kyle (old form), Save with no change", async () => { await openAnimal("Kyle"); const e = O.$$('[data-act="editanimal"]')[0]; if (!e) throw new Error("no Edit"); e.click(); await sleep(60); O.$('[data-act="save"]').click(); await sleep(120); });
  await step("Edit Animal Pumpkin (old form): notes", async () => { await openAnimal("Pumpkin"); const e = O.$$('[data-act="editanimal"]')[0]; e.click(); await sleep(60); O.fill("a_notes", "calm"); O.$('[data-act="save"]').click(); await sleep(120); });
  await step("Pet Sitter Sheet opened and saved (old)", async () => { await O.R.openSitter(); await sleep(150); const s = O.w.document.getElementById("stsave"); if (!s) throw new Error("no Save"); s.click(); await sleep(150); const x = O.w.document.getElementById("stclose"); if (x) x.click(); await sleep(60); });
  say(steps.join("\n"));
  const afterOld = keepStore(O);
  const N = await boot(REPO, afterOld);
  const s0 = keepStore(A), s1 = keepStore(N), A0 = byId(s0), A1 = byId(s1);
  for (const [id, r] of Object.entries(A0.animals)) for (const k2 of NEWA) if (r.d[k2] !== undefined) check(J(r.d[k2]) === J((A1.animals[id] || { d: {} }).d[k2]), `animal ${r.s}: ${k2} kept through the previous release`, `${J(r.d[k2])} -> ${J((A1.animals[id] || { d: {} }).d[k2])}`);
  for (const [id, r] of Object.entries(A0.log)) for (const k2 of NEWL) if (r.d[k2] !== undefined) check(J(r.d[k2]) === J((A1.log[id] || { d: {} }).d[k2]), `entry ${r.s}: ${k2} kept`, `${J(r.d[k2])} -> ${J((A1.log[id] || { d: {} }).d[k2])}`);
  for (const k2 of ["cultures", "away"]) check(J(settings(s0)[k2]) === J(settings(s1)[k2]), `settings.${k2} kept through the previous release`, `${J(settings(s0)[k2])} -> ${J(settings(s1)[k2])}`);
  const kyleN = N.R.model && Object.values(N.R.model.byId || {}).find((x) => x.name === "Kyle");
  say("Kyle in this build after the previous release:", J({ own: kyleN && (kyleN.careDue || []).filter((x) => x.own).map((x) => [x.name, x.every, x.due]) }));
  { const o = kyleN && (kyleN.careDue || []).find((x) => x.own && x.name === "Outdoor Time"); check(!!o && o.every === 3, "this build after the previous release's Edit Animal: Outdoor Time still due every 3 days", J(o || null)); }
  // backup through the previous release
  const O2 = await boot(OLD);
  say("old restore:", await restoreText(O2, bk));
  const oldBk = await O2.R.db.exportBackup(new Date());
  const N3 = await boot(REPO); await restoreText(N3, oldBk);
  d = diff(aStore, keepStore(N3)); check(!d.length, "this build -> backup -> previous release -> its backup -> this build: animals and entries unchanged", d.slice(0, 3).join("\n"));
  for (const k2 of NEWS) check(J(settings(aStore)[k2]) === J(settings(keepStore(N3))[k2]), `... settings.${k2} unchanged on that trip`, `${J(settings(aStore)[k2])} -> ${J(settings(keepStore(N3))[k2])}`);

  say("\n## 3. Hand Over Records -> opened on the buyer's phone");
  const IM = A.w.CorkbarkImport, it = A.R.db.lists.animals.find((x) => x.summary === "Kyle");
  const ho = IM.makeHandover(it, A.R.db.lists.log, { appName: "Corkbark", made: new Date().toISOString(), names: {} });
  const hd = P(ho);
  say("hand-over animal fields:", Object.keys(hd.animal).join(","), "| entries:", hd.log.map((e) => `${e.type}${e.dust ? `(dust ${e.dust})` : ""}${e.fecal ? `(fecal ${e.fecal})` : ""}`).join(","));
  check(!/Jo|7700|150/.test(J(hd.log)) && !("forSale" in hd.animal), "the hand-over file leaves out buyer, price and tracking");
  const Bu = await boot(REPO);
  Bu.R.importText(ho); await sleep(100);
  const hgo = Bu.$$('[data-act="save"]').pop(); if (hgo) { hgo.click(); await sleep(300); }
  say("buyer's phone:", Bu.toast());
  const got = animal(keepStore(Bu), "Kyle");
  say("Kyle on the buyer's phone:", J({ care: got && got.care, careOwn: got && got.careOwn, careSet: got && got.careSet }));
  check(got && J(got.careOwn) === J([{ k: "own_outdoor_time", name: "Outdoor Time", every: 3 }]), "Your Own Care Items (Outdoor Time every 3 days) go with the animal to the new keeper", got && J({ care: got.care, careOwn: got.careOwn }));
  const kb = Bu.R.model && Object.values(Bu.R.model.byId || {}).find((x) => x.name === "Kyle");
  say("buyer's Kyle care rows:", J(kb && (kb.careDue || []).map((x) => [x.k, x.name, x.every])));

  say("\n## 4. The previous release's own data opened here");
  const OM = await boot(OLD);
  await OM.addFeeder("Pinkies", 20); await OM.addAnimal("Noodle"); await OM.addAnimal("Biscuit");
  const om = keepStore(OM);
  const N4 = await boot(REPO, om); await sleep(80);
  d = diff(om, keepStore(N4)); check(!d.length, "this build opens the previous release's data with no record rewritten", d.slice(0, 3).join("\n"));
  check(J(settings(om)) === J(settings(keepStore(N4))), "... settings.json untouched", `${J(settings(om))}\n${J(settings(keepStore(N4)))}`);
  check(!N4.errors.length, "no error", N4.errors.join("\n"));
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.writeFileSync(path.join(OUT, "out", "cork-rt-r5.txt"), out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", "cork-rt-r5.txt"), out.join("\n") + "\n" + e.stack); process.exit(1); });
