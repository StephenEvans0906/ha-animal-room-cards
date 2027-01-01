// Corkbark breeding, the model (test1430, apps/reptile/www/rbreed.js): the hatch window (from a guide entry's incubation
// days, the band holding the incubator's temperature when it depends on it, else the keeper's expected date, else
// "Typical Range Unknown"), the countdown and "Hatching Soon" in the last week, egg counts (good vs slugs, candling,
// losses, hatches), live births, pairings and gravid females, seasons with their hatch rate, hatchling names, and older
// entries (a plain Clutch Laid with only an egg count, a Hatched with no clutch, a Paired logged on the male).
const assert = require("assert");
const B = require("../apps/reptile/www/rbreed.js");
const M = require("../apps/reptile/www/rmodel.js");
const J = JSON.stringify;
let n = 0;
const item = (summary, d) => ({ uid: "u" + ++n, summary, description: J(d) });
const ent = (id, animalId, type, date, extra = {}) => item(`${date} · ${type}`, { id, animalId, type, date, sortKey: Date.parse(date + "T12:00:00Z") + n, ts: n, ...extra });

// ---- the hatch window
const laid = "2026-12-01";
assert.deepStrictEqual(B.incOf(null), null);
assert.deepStrictEqual(B.incOf({ id: "x" }), null, "no incubation data: none");
assert.deepStrictEqual(B.incOf({ inc: [55, 65] }), { days: [55, 65], f: null, bands: null, about: false });
assert.deepStrictEqual(B.incOf({ inc: { days: [60, 70], f: [88, 90] } }), { days: [60, 70], f: [88, 90], bands: null, about: false });
assert.deepStrictEqual(B.incOf({ inc: { days: [60, 70] }, unc: ["inc", "rh"] }), { days: [60, 70], f: null, bands: null, about: true }, "inc in unc: one source, About");
assert.deepStrictEqual(B.incOf({ inc: [70, 50] }), null, "a backwards range isn't used");
assert.deepStrictEqual(B.incOf({ inc: { byTemp: [{ f: [80, 82] }] } }), null, "a band with no days: nothing");
const leo = { inc: { byTemp: [{ f: [79, 80], days: [55, 60] }, { f: [87, 88], days: [35, 40] }, { f: [82, 84], days: [45, 53] }] } };
assert.deepStrictEqual(B.incOf(leo).days, [35, 60], "the whole range over every band");
let w = B.hatchWindow({ laid, incF: null }, B.incOf({ inc: [55, 65] }));
assert.deepStrictEqual([w.kind, w.from, w.to, w.label], ["guide", "2027-01-25", "2027-02-04", "55–65 Days"], J(w));
w = B.hatchWindow({ laid }, B.incOf({ inc: { days: [55, 65], f: [88, 90] } }));
assert.strictEqual(w.label, "At 88–90°F: 55–65 Days");
w = B.hatchWindow({ laid }, B.incOf({ inc: { days: [55, 65], f: [88, 88] }, unc: ["inc"] }));
assert.deepStrictEqual([w.label, w.about], ["About At 88°F: 55–65 Days", true]);
w = B.hatchWindow({ laid, incF: 83 }, B.incOf(leo));
assert.deepStrictEqual([w.kind, w.from, w.to, w.label], ["temp", B.addDays(laid, 45), B.addDays(laid, 53), "At 82–84°F: 45–53 Days"], J(w));
w = B.hatchWindow({ laid, incF: 80 }, B.incOf(leo));
assert.deepStrictEqual([w.kind, w.label], ["temp", "At 79–80°F: 55–60 Days"], "a band's edge is in it");
w = B.hatchWindow({ laid, incF: 90 }, B.incOf(leo));
assert.deepStrictEqual([w.kind, w.from, w.to, w.label], ["near", B.addDays(laid, 35), B.addDays(laid, 40), "About At 87–88°F: 35–40 Days · 90°F Is Outside The Guide's Range"], "outside every band: the nearest, About");
w = B.hatchWindow({ laid, incF: 81 }, B.incOf(leo));
assert.deepStrictEqual([w.kind, w.label], ["temp", "About 45–60 Days · 81°F Is Between 79–80°F And 82–84°F"], "between bands: inside the guide's range, spanning both (Duet E18 #9)");
w = B.hatchWindow({ laid, incF: 85.6 }, B.incOf(leo));
assert.strictEqual(w.label, "About 35–53 Days · 85.6°F Is Between 82–84°F And 87–88°F");
w = B.hatchWindow({ laid, incF: 95 }, B.incOf({ inc: { days: [55, 65], f: [88, 90] } }));
assert.deepStrictEqual([w.label, w.outside], ["About At 88–90°F: 55–65 Days · 95°F Is Outside The Guide's Range", true], "one band, outside it: says so (R5 finding 13)");
w = B.hatchWindow({ laid, incF: null }, B.incOf(leo));
assert.deepStrictEqual([w.kind, w.from, w.to, w.label], ["wide", B.addDays(laid, 35), B.addDays(laid, 60), "35–60 Days (Depends On The Temperature)"], "no incubator temperature: the whole range");
w = B.hatchWindow({ laid, incF: 83 }, B.incOf({ ...leo, unc: ["inc"] }));
assert.strictEqual(w.label, "About At 82–84°F: 45–53 Days", "one source: About even inside a band");
w = B.hatchWindow({ laid, expect: "2027-02-01" }, null);
assert.deepStrictEqual([w.kind, w.from, w.to], ["manual", "2027-02-01", "2027-02-01"], "the keeper's own date");
assert.strictEqual(B.hatchWindow({ laid, expect: "" }, null).kind, "none");
assert.strictEqual(B.hatchWindow({ laid, expect: "2027-02-01" }, B.incOf({ inc: [55, 65] })).kind, "guide", "guide data comes first");
// ---- the countdown, with Hatching Soon in the last week
const gw = B.hatchWindow({ laid }, B.incOf({ inc: [55, 65] })); // Jan 25 – Feb 4
const cd = (today, win = gw) => B.countdown({ laid }, win, today);
let c = cd("2026-12-10");
assert.deepStrictEqual([c.day, c.soon, c.late, c.text], [10, false, false, "Hatch In 46–56 Days"], J(c));
assert.strictEqual(cd("2027-01-17").text, "Hatch In 8–18 Days"); assert.strictEqual(cd("2027-01-17").soon, false, "8 days out: not soon yet");
c = cd("2027-01-18"); assert.ok(c.soon && c.text === "Hatching Soon: Window Opens In 7 Days", J(c));
assert.strictEqual(cd("2027-01-24").text, "Hatching Soon: Window Opens Tomorrow");
assert.strictEqual(cd("2027-01-25").text, "Hatching Soon: Window Open, Closes In 10 Days");
assert.strictEqual(cd("2027-02-04").text, "Hatching Soon: Window Open, Closes Today");
c = cd("2027-02-06"); assert.ok(c.late && !c.soon && c.text === "2 Days Past The Hatch Window", J(c));
const mw = B.hatchWindow({ laid, expect: "2027-01-20" }, null);
assert.strictEqual(cd("2027-01-01", mw).text, "Hatch Expected In 19 Days");
assert.strictEqual(cd("2027-01-13", mw).text, "Hatching Soon: Expected In 7 Days");
assert.strictEqual(cd("2027-01-19", mw).text, "Hatching Soon: Expected Tomorrow");
assert.strictEqual(cd("2027-01-20", mw).text, "Hatching Soon: Expected Today");
assert.strictEqual(cd("2027-01-21", mw).text, "1 Day Past The Expected Date");
c = cd("2026-12-23", { kind: "none" });
assert.deepStrictEqual([c.text, c.sub, c.soon], ["Incubating: Day 23", "Typical Range Unknown", false]);
assert.strictEqual(B.countdown({ laid }, gw, laid).day, 1, "the day it's laid is day 1");

// ---- egg counts: good vs slugs, candling, losses, hatches
const u = (type, extra) => ({ d: { type, ...extra } });
assert.deepStrictEqual(B.eggCounts({ count: 10 }, []), { eggs: 10, good: 10, slugs: 0, lost: 0, hatched: 0, left: 10 }, "only an egg count: every egg good");
assert.deepStrictEqual(B.eggCounts({ count: 10, slugs: 3 }, []), { eggs: 10, good: 7, slugs: 3, lost: 0, hatched: 0, left: 7 }, "good = eggs − slugs");
assert.deepStrictEqual(B.eggCounts({ count: 10, good: 6 }, []), { eggs: 10, good: 6, slugs: 4, lost: 0, hatched: 0, left: 6 }, "slugs = eggs − good");
assert.deepStrictEqual(B.eggCounts({ count: 10, good: 6, slugs: 2 }, []).good, 6, "both given: kept (2 unknown yet)");
let ec = B.eggCounts({ count: 12, slugs: 1 }, [u("candle", { good: 9, slugs: 3 }), u("eggloss", { count: 1 }), u("hatch", { count: 5 }), u("hatch", { count: 2 })]);
assert.deepStrictEqual(ec, { eggs: 12, good: 9, slugs: 3, lost: 1, hatched: 7, left: 1 }, J(ec));
ec = B.eggCounts({ count: 12 }, [u("candle", { good: 10 }), u("candle", { slugs: 4 })]);
assert.deepStrictEqual([ec.good, ec.slugs], [8, 4], "the newest candling wins, the other number follows from the eggs");
assert.strictEqual(B.eggCounts({ count: 3 }, [u("hatch", { count: 5 })]).left, 0, "never below 0");

// ---- the whole model from the saved lists
const animals = [
  item("Pumpkin", { id: "pumpkin", species: "Ball Python", sex: "Female", morph: "Pastel", guide: "ball-python" }),
  item("Rex", { id: "rex", species: "Ball Python", sex: "Male" }),
  item("Olive", { id: "olive", species: "Ball Python", sex: "Female" }),
  item("Ruby", { id: "ruby", species: "Leopard Gecko", sex: "Female", guide: "leopard-gecko" }),
  item("Bo", { id: "bo", species: "Boa Constrictor", sex: "Female" }),
  item("Hatchling #1", { id: "h1", species: "Ball Python", clutchId: "app-c1", dam: "pumpkin", sire: "rex", hatchNo: 1, stage: "baby" }),
];
const log = [
  // Pumpkin: 2025 clutch, done; then paired, locked, ovulated, pre-lay shed, then laid again
  ent("app-c0", "pumpkin", "clutch", "2025-04-01", { count: 6, slugs: 1 }),
  ent("x1", "pumpkin", "hatch", "2025-06-01", { count: 4, clutchId: "app-c0" }),
  ent("x2", "pumpkin", "eggloss", "2025-05-20", { count: 1, clutchId: "app-c0" }),
  ent("p1", "pumpkin", "pair", "2026-09-01", { mateId: "rex", what: "Rex" }),
  ent("p2", "pumpkin", "lock", "2026-09-05", { mateId: "rex", what: "Rex" }),
  ent("p3", "pumpkin", "lock", "2026-09-20", { mateId: "rex", what: "Rex" }),
  ent("p4", "pumpkin", "ovul", "2026-10-15"),
  ent("p5", "pumpkin", "preshed", "2026-10-30"),
  ent("app-c1", "pumpkin", "clutch", "2026-11-28", { count: 8, good: 7, slugs: 1, mateId: "rex", what: "Rex", incF: 89, method: "Perlite", expect: "2027-01-24" }),
  ent("x3", "pumpkin", "candle", "2026-12-05", { clutchId: "app-c1", good: 6, slugs: 2 }),
  ent("x4", "pumpkin", "hatch", "2026-12-20", { clutchId: "app-c1", count: 2 }),
  // Olive: an old Paired logged on the male (Rex), naming her; then gravid
  ent("p6", "rex", "pair", "2026-11-01", { what: "Olive" }),
  ent("p7", "olive", "gravid", "2026-12-10"),
  // Ruby: an old plain Clutch Laid (eggs only) and an old Hatched with no clutch id
  ent("r1", "ruby", "clutch", "2026-10-01", { count: 2 }),
  ent("r2", "ruby", "hatch", "2026-11-25", { count: 1 }),
  // Bo: a live birth, 10 alive, 2 stillborn, 3 slugs
  ent("app-b1", "bo", "birth", "2026-08-10", { count: 10, still: 2, slugs: 3, what: "Big Al" }),
];
const m = M.build({ animals, log }, { today: "2026-12-24" });
const guide = { "ball-python": { id: "ball-python" }, "leopard-gecko": { id: "leopard-gecko", inc: leo.inc } };
const b = B.build(m, { today: "2026-12-24", guide: (id) => guide[id] || null });
const C = b.byId;
// Pumpkin's 2026 clutch: 8 laid, candled to 6 good / 2 slugs, 2 hatched, 4 still in; a hatchling already an animal
let k = C["app-c1"];
assert.deepStrictEqual([k.kind, k.eggs, k.good, k.slugs, k.lost, k.hatched, k.left, k.status, k.made.length, k.waiting], ["eggs", 8, 6, 2, 0, 2, 4, "incubating", 1, 1], J({ ...k, entry: 0, dam: 0, sire: 0, made: 0, updates: 0 }));
assert.strictEqual(k.sireName, "Rex"); assert.strictEqual(k.sireId, "rex"); assert.strictEqual(k.dam.name, "Pumpkin");
assert.deepStrictEqual([k.window.kind, k.window.from], ["manual", "2027-01-24"], "no guide data for ball pythons: the expected date");
assert.strictEqual(k.countdown.text, "Hatch Expected In 31 Days"); assert.strictEqual(k.countdown.day, 27);
// the 2025 clutch: done, 4 of 6 hatched
k = C["app-c0"];
assert.deepStrictEqual([k.status, k.eggs, k.good, k.slugs, k.lost, k.hatched, k.left, Math.round(k.rate * 100)], ["hatched", 6, 5, 1, 1, 4, 0, 67]);
assert.strictEqual(k.countdown, undefined, "no countdown once nothing is left to hatch");
// Ruby's old entries: 2 eggs, the old Hatched attached to that clutch; the guide's temperature data gives a window
k = C["r1"];
assert.deepStrictEqual([k.eggs, k.good, k.hatched, k.left, k.status], [2, 2, 1, 1, "incubating"], "an old Hatched with no clutch id goes to her clutch laid before it");
assert.deepStrictEqual([k.window.kind, k.window.from, k.window.to], ["wide", B.addDays("2026-10-01", 35), B.addDays("2026-10-01", 60)], "no incubator temp: every band");
assert.ok(k.countdown.late, "past the window");
// Bo's live birth
k = C["app-b1"];
assert.deepStrictEqual([k.kind, k.status, k.alive, k.still, k.slugs, k.eggs, k.hatched, k.lost, k.waiting, Math.round(k.rate * 100)], ["birth", "born", 10, 2, 3, 15, 10, 2, 10, 67]);
assert.strictEqual(k.sireName, "Big Al", "a father who isn't one of the keeper's animals: by name");
// incubating (soonest first), waiting, pairings and gravid
assert.deepStrictEqual(b.incubating.map((x) => x.id), ["r1", "app-c1"]);
assert.deepStrictEqual(b.waiting.map((x) => x.id).sort(), ["app-b1", "app-c0", "app-c1", "r1"].sort());
assert.deepStrictEqual(b.pairings.map((p) => p.dam.name), [], "Pumpkin laid after pairing: no longer a current pairing");
assert.deepStrictEqual(b.gravid.map((p) => [p.dam.name, p.sign, p.gravidDays, p.males.map((x) => x.name).join()]), [["Olive", "gravid", 14, "Rex"]], "the Paired logged on Rex counts for Olive");
// seasons with the hatch rate
assert.deepStrictEqual(b.seasons.map((s) => [s.year, s.clutches.length, s.eggs, s.good, s.slugs, s.hatched, s.lost, s.left, s.females]), [["2026", 3, 25, 20, 5, 13, 2, 5, 3], ["2025", 1, 6, 5, 1, 4, 1, 0, 1]], J(b.seasons.map((s) => ({ ...s, clutches: 0 }))));
assert.strictEqual(B.pct(b.seasons[1].rate), "67%"); assert.strictEqual(B.pct(b.seasons[0].rate), "52%");
// per animal
let f = b.forAnimal("rex");
assert.deepStrictEqual(f.clutches.map((x) => x.id), ["app-c1"], "the father sees his clutch");
assert.deepStrictEqual(f.asMale.map((p) => p.dam.name), ["Olive"]);
f = b.forAnimal("olive"); assert.ok(f.gravid && !f.pairing && !f.clutches.length);

// a current pairing (no clutch since): locks counted, the last lock, the males
const log2 = [ent("q1", "olive", "pair", "2026-11-01", { mateId: "rex", what: "Rex" }), ent("q2", "olive", "lock", "2026-11-03", { mateId: "rex" }), ent("q3", "olive", "lock", "2026-11-09", { what: "Zeus" })];
const b2 = B.build(M.build({ animals, log: log2 }, { today: "2026-12-24" }), { today: "2026-12-24" });
assert.deepStrictEqual(b2.pairings.map((p) => [p.dam.name, p.since, p.locks, p.lastLock, p.males.map((x) => x.name).join(" / ")]), [["Olive", "2026-11-01", 2, "2026-11-09", "Rex / Zeus"]]);
assert.strictEqual(B.build(M.build({ animals, log: log2 }, { today: "2028-01-01" }), { today: "2028-01-01" }).pairings.length, 0, "a year with nothing new: no longer current");

// hatchling names: the next free "Hatchling #N", case ignored
assert.deepStrictEqual(B.hatchlingNames(3, 1, ["Hatchling #1", "hatchling #3", "Rex"]), ["Hatchling #2", "Hatchling #4", "Hatchling #5"]);
assert.deepStrictEqual(B.hatchlingNames(2, 4, []), ["Hatchling #4", "Hatchling #5"]);
// live-bearers guessed for the Eggs / Live Birth pick
assert.ok(B.liveGuess({ species: "Boa Constrictor" }) && B.liveGuess({ species: "Kenyan Sand Boa" }) && B.liveGuess({ species: "Northern Blue-tongued Skink" }) && B.liveGuess({ species: "Eastern Garter Snake" }));
assert.ok(!B.liveGuess({ species: "Ball Python" }) && !B.liveGuess({ species: "Leopard Gecko" }) && !B.liveGuess({ species: "Corn Snake" }) && !B.liveGuess({ species: "Boaedon Capensis" }) && !B.liveGuess(null));
// entry lines
const line = (d) => B.entryText({ d }, (id) => ({ rex: "Rex" }[id] || ""));
assert.strictEqual(line({ type: "clutch", count: 8, good: 7, slugs: 1, mateId: "rex", incName: "Hova", incF: 89, incRh: 90, method: "Perlite" }), "8 Eggs · 7 Good · 1 Slug · Father Rex · Hova 89°F 90% · Perlite");
assert.strictEqual(line({ type: "clutch", count: 1 }), "1 Egg");
assert.strictEqual(line({ type: "lock", mateId: "rex" }), "With Rex");
assert.strictEqual(line({ type: "birth", count: 10, still: 2, what: "Big Al" }), "10 Born Alive · 2 Stillborn · Father Big Al");
assert.strictEqual(line({ type: "candle", good: 6, slugs: 2 }), "6 Good · 2 Slugs");
assert.strictEqual(line({ type: "eggloss", count: 1 }), "1 Egg Lost");
assert.strictEqual(line({ type: "hatch", count: 3 }), "3 Hatchlings");
console.log("test1430 ok");
