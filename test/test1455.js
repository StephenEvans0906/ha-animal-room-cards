// Leaflitter's Pet Sitter Sheet, the adapter (test1455): apps/isopod/src/isositter.js turns real bins into the sheet's
// items. Schedule math from bin data across a trip (mist every 3 days from the last misting, protein every 14 due mid-trip,
// calcium after the trip left out, a bin with its misting turned off says "Feeding Not Set Up"), the same next dates as the
// card's own schedule (dueSchedule), a springtail culture (no protein or calcium), a full and a sparse colony, the photo
// whole, the PDF (Creator Leaflitter, never Siphon, even on a test build) and Copy As Text.
const fs = require("fs"), path = require("path");
const { boot, tick, check, done, ROOT } = require("./iso-boot.js");
const JPEG = "data:image/jpeg;base64," + fs.readFileSync(path.join(ROOT, "store", "photos", "2-blue-crayfish.jpg")).toString("base64");
const FROM = "2026-12-28", TO = "2027-01-07"; // Mon → Wed, 10 days away (Back Thu Jan 7, the first day home) (the app's clock: Thu Dec 24 2026)

// bins straight into the phone's store: [name, JSON, status]
async function seed(a, list) {
  const run = (s, d) => a.w.IsoScripts.runScript(a.w.IsoApp.store, s, d);
  await a.w.IsoApp.local.run(async () => {
    for (const [n] of list) { const r = await run("isopod_add", { species: n, count: "" }); if (!r.ok) throw new Error(r.error); }
    const ops = list.map(([n, d, status]) => { const it = a.lists().tanks.find((x) => x.summary === n); return { op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), ...d }), status: status || "needs_action" }; });
    await a.w.IsoApp.store.applyOps(ops);
  });
  a.w.IsoApp.local.notify(); await tick(120);
}
const FULL = ["Dairy Cow", { id: "bin-dairy", added: "2026-11-01", count: 60, kind: "", every: { mist: 3 }, last_care: "2026-12-23", protein: "2026-12-18", calcium: "2026-12-20", topup: "2026-12-20",
  tgt: { moist: "medium", t: [68, 80] }, problem: "Dec 20: a little mold", care: { name: "Porcellio laevis 'Dairy Cow'", diet: "Leaf litter as the base, with vegetables and fish flakes", mist_schedule: "Weekly: rewet the damp half when it starts to dry.", confidence: "Built-in guide", guide: "p-laevis-dairy-cow" } }, "completed"];
const SPARSE = ["Mystery Bin", { id: "bin-mystery", added: "2026-12-01" }, "needs_action"];
const OFF = ["No Schedule", { id: "bin-off", added: "2026-12-01", every: { mist: 0, protein: 0, calcium: 0, topup: 0 } }, "completed"];
const SPRING = ["Folsomia", { id: "bin-spring", added: "2026-12-01", kind: "springtail", last_care: "2026-12-22", care: { name: "Springtails (Collembola, e.g. Folsomia candida)", diet: "A few grains of active dry yeast or rice, small amounts.", mist_schedule: "Weekly is fine. Mist or add a little water when the surface looks dry.", confidence: "Built-in starting card" } }, "completed"];

(async () => {
  const a = await boot({ build: { test: true } });
  a.w.ISO_CONFIG.appName = "Leaflitter Test"; // a test build's name: the sheet still says Leaflitter
  await seed(a, [FULL, SPARSE, OFF, SPRING]);
  const SS = a.w.SitterSheet, IS = a.w.IsoSitter;
  check(!!SS && !!IS, "the sheet core and Leaflitter's adapter are loaded");
  const H = IS.host();
  check(H.app === "Leaflitter" && H.word === "Colonies" && H.one === "Colony" && H.vetLabel === "Breeder Or Shop", "host: Leaflitter (not \"Leaflitter Test\"), Colonies / Colony, Breeder Or Shop");
  check(H.theme.bg === "#140b06" && H.theme.accent === "#b9eaa0", "host: Leaflitter's earthy theme colors");
  const ids = H.items().map((x) => x.id);
  check(ids.length === 4 && ids.includes("bin-dairy") && ids.includes("bin-spring"), "every active colony and culture is listed, by its bin id");
  const it = {}; for (const id of ids) it[id] = await H.item(id, FROM, TO);
  const sheet = SS.build({ app: H.app, word: H.word, vetLabel: H.vetLabel, from: FROM, to: TO, today: "2026-12-24", items: Object.values(it), settings: { owner: { name: "Sam", phone: "555-0100" }, vet: { name: "Bug Shop", phone: "555-0199" } } });
  const by = (id) => sheet.items.find((x) => x.id === id);

  // ---- the full colony: mist every 3 days, protein mid-trip, calcium after it ----
  const dc = by("bin-dairy");
  check(it["bin-dairy"].feed.every === 3 && it["bin-dairy"].feed.next === "2026-12-26" && it["bin-dairy"].feed.src === "you", "feeding rides on the mist schedule: every 3 days, next Dec 26 (last misted Dec 23)");
  check(JSON.stringify(dc.feed.dates) === JSON.stringify(["2026-12-28", "2026-12-31", "2027-01-03", "2027-01-06"]), `feeding days: a due date before the trip is its first day, then every 3 days (${dc.feed.dates})`);
  const mist = dc.tasks.find((t) => t.key === "mist");
  check(mist && mist.label === "Mist" && JSON.stringify(mist.dates) === JSON.stringify(dc.feed.dates) && /light spray/i.test(mist.how), "a Mist task on the same days as feeding, with how to do it");
  const pro = dc.tasks.find((t) => t.key === "protein");
  check(pro && pro.label === "Add Protein" && JSON.stringify(pro.dates) === JSON.stringify(["2027-01-01"]) && /fish flakes/.test(pro.how), "protein every 14 days (last Dec 18): one task on Jan 1, in plain words");
  check(!dc.tasks.some((t) => t.key === "calcium") && !dc.tasks.some((t) => t.key === "topup"), "calcium and top-up (next Jan 19, after the trip): no tasks");
  check(dc.feed.food === "Veggies (Carrot Or Squash)" && dc.feed.amountGuess && /Small Piece/.test(dc.feed.amount), "food in a sitter's words; the amount is the general tip, labeled as one");
  check(dc.sub === "Porcellio laevis 'Dairy Cow' · About 60 Isopods" && dc.kind === "isopod", "sub: the species and the count in plain words");
  check(dc.checks.includes("Temperature 68–80°F") && dc.checks.includes("One Side Still Damp"), "the bin's stored temperature target (°F) and the kind's check");
  check(dc.guide.length === 1 && /^They eat: leaf litter/.test(dc.guide[0]) && !dc.guide.some((g) => /Misting/.test(g)), "the guide's diet is labeled; its weekly misting is left out (the keeper set every 3 days)");
  check(dc.callIf[0] === "The Mold Or Mites I Saw Come Back Or Spread", "a problem on record adds a Call Me If line");
  // the same next dates the card's own schedule (Today, reminders) uses
  const plan = a.card.dueSchedule(40), first = (bin, word) => { const d = plan.find((x) => x.items.some((i) => i.bin === bin && i.kind === word)); return d ? d.date : ""; };
  const want = (x) => (x.next <= "2026-12-24" ? "2026-12-24" : x.next);
  const bins = a.card._model().bins, B = (n) => bins.find((b) => b.summary === n);
  let agree = true;
  for (const n of ["Dairy Cow", "Mystery Bin", "Folsomia"]) for (const [k, w] of [["mist", "Misting"], ["protein", "Protein"], ["calcium", "Calcium"]]) { const x = IS.sched(B(n), k, "2026-12-24"); const f = first(n, w); if ((x ? want(x) : "") !== f) { agree = false; console.log("  disagree", n, k, x, f); } }
  check(agree, "the adapter's next dates match the card's own dueSchedule for every bin and schedule");

  // ---- a sparse colony: defaults only ----
  const my = by("bin-mystery");
  check(it["bin-mystery"].feed.every === 7 && it["bin-mystery"].feed.next === "2026-12-24" && my.feed.dates[0] === "2026-12-28", "sparse colony: the default weekly misting, due now, so the first trip day");
  const myp = my.tasks.find((t) => t.key === "protein");
  check(my.sub === "Not Counted" && !my.guide.length && myp && JSON.stringify(myp.dates) === JSON.stringify(["2026-12-28"]), "sparse colony: Not Counted, no guide lines; protein by default every 14 days from the day it was added (Dec 15, overdue) on the trip's first day");
  // ---- a bin with its schedules off ----
  const off = by("bin-off");
  check(off.feed.none && off.feed.unknown && off.feed.title === "Feeding Not Set Up" && !off.tasks.length, "a bin with misting turned off: Feeding Not Set Up (ask first), no tasks");
  // ---- a springtail culture ----
  const sp = by("bin-spring");
  check(sp.kind === "springtail" && sp.word === "Culture" && !sp.tasks.some((t) => t.key === "protein" || t.key === "calcium"), "springtail culture: its own kind, no protein or calcium");
  check(sp.feed.food === "Dry Yeast Or Rice" && sp.feed.amount === "A Few Grains" && sp.sub.endsWith("A Springtail Culture"), "springtails: dry yeast, a few grains");
  check(sp.guide.some((g) => /^Misting: weekly is fine/.test(g)) && sp.guide.some((g) => /^They eat: a few grains/.test(g)), "springtails: the built-in card's misting and diet, labeled (no misting of its own set)");
  check(JSON.stringify(sp.feed.dates) === JSON.stringify(["2026-12-29", "2027-01-05"]), `springtails: weekly from Dec 22 → Dec 29 and Jan 5 (${sp.feed.dates})`);

  // ---- the photo: the colony's newest, whole ----
  const ph = a.w.ARC.photos, keep = { available: ph.available, index: ph.index, get: ph.get };
  ph.available = () => true; ph.index = async () => [{ id: 9, key: "tank:iso-bin-dairy", at: 2 }, { id: 8, key: "tank:iso-bin-dairy", at: 1 }]; ph.get = async (id) => ({ id, key: "tank:iso-bin-dairy", at: 2, data: id === 9 ? JPEG : "data:image/jpeg;base64,AAAA" });
  const withPh = await H.item("bin-dairy", FROM, TO), noPh = await H.item("bin-mystery", FROM, TO);
  Object.assign(ph, keep);
  check(withPh.photo === JPEG && !noPh.photo, "the colony's newest photo goes in; a colony without one has none");

  // ---- PDF and text ----
  const sh2 = SS.build({ ...sheet, app: H.app, word: H.word, vetLabel: H.vetLabel, from: FROM, to: TO, items: [withPh, it["bin-spring"]], settings: { owner: { name: "Sam", phone: "555-0100" } } });
  const p = SS.pdf(sh2), bin = p.bin;
  check(bin.startsWith("%PDF") && /\/Creator \(Leaflitter\)/.test(bin) && /\/Producer \(Leaflitter Pet Sitter Sheet\)/.test(bin) && !/Siphon/.test(bin), "the PDF: starts %PDF, Creator Leaflitter, never Siphon");
  check(/\/Subtype \/Image/.test(bin) && p.name === "leaflitter-sitter-sheet-2026-12-28.pdf" && p.pages >= 2, `the photo is in the PDF; file leaflitter-sitter-sheet-…pdf; ${p.pages} pages (checklist on its own)`);
  const txt = SS.text(sheet);
  check(/^Pet Sitter Sheet: December 28, 2026 – January 6, 2027 \(10 Days, Back January 7, 2027\)/.test(txt) && txt.includes("Me: Sam, 555-0100") && txt.includes("Breeder Or Shop: Bug Shop, 555-0199"), "Copy As Text: dates, Me and Breeder Or Shop");
  check(txt.includes("== Dairy Cow (Porcellio laevis 'Dairy Cow' · About 60 Isopods) ==") && txt.includes("☐ Add Protein: Dairy Cow") && txt.includes("☐ Mist: Folsomia") && /Made with Leaflitter\.$/.test(txt), "Copy As Text: each colony, checklist boxes, made with Leaflitter");
  check(!/\btick/i.test(txt) && !/Siphon|owner|Home Assistant/i.test(txt), "no tick wording, no Siphon or store-forbidden words");
  done("test1455");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
