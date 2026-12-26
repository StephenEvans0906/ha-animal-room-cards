// Corkbark's Pet Sitter Sheet adapter (apps/reptile/www/rsitter.js) in Node: real animals (as rmodel.js builds them from
// the saved lists) → the sheet's items. Feeding days across the trip match the model's own next-date rule day by day
// (checked by logging each feed and rebuilding the model): every 7 days on a Saturday Feeding Day, every 10 days on a
// Feeding Day, an overdue animal, After Payday (even and uneven pay rhythms, day by day), a snake
// whose next meal is after the trip, feeding Not Tracked, Log Only (the care guide's interval, labeled) and nothing set
// up; amounts in plain words from the newest feed; misting every 2 days on the right trip days; substrate / spot clean
// only when due; targets as checks; guide facts only where the keeper left none; full vs sparse; the PDF (Creator
// Corkbark, never Siphon) and Copy As Text.
const assert = require("assert");
const fs = require("fs"), path = require("path");
global.window = {};
new Function("window", fs.readFileSync(path.join(__dirname, "..", "cards/journal.js"), "utf8"))(global.window);
const S = require("../app/www/sitter.js");
global.window.SitterSheet = S;
const M = require("../apps/reptile/www/rmodel.js");
const G = require("../apps/reptile/www/rguide.js");
const RS = require("../apps/reptile/www/rsitter.js");

const it = (summary, d) => ({ uid: "u-" + summary, summary, description: JSON.stringify(d) });
let k = 0;
const log = (d) => it("x" + (++k), { sortKey: Date.parse(d.date) + k, ts: Date.parse(d.date) + k, ...d });
const T = "2026-12-24", FROM = "2026-12-26", TO = "2027-01-09"; // Thu; trip Sat Dec 26 – Fri Jan 8 (14 days; Back Sat Jan 9, the first day home)
const photo = "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "..", "store/photos/5-axolotl-ledges.jpg")).toString("base64");
const items = (lists, settings, from = FROM, to = TO, extra = {}) => {
  const m = M.build(lists, { today: T, settings });
  return m.animals.map((a) => RS.item(a, { from, to, settings, guide: G, photo: extra[a.id] || "", freezerName: (id) => (m.allFreezer.find((f) => f.id === id) || {}).name || "" }));
};
const sheet = (its, from = FROM, to = TO, settings) => S.build({ app: "Corkbark", word: "Animals", vetLabel: "Emergency Vet", from, to, today: T, items: its, settings });
// the model's truth: feed the animal each day it is due (a feed logged that day), from the trip's first day to its last
const simulate = (lists, settings, id, from = FROM, to = TO) => {
  const out = [], L = lists.log.slice();
  for (let d = from, last = S.lastAway(from, to); d <= last; d = M.addDays(d, 1)) { // (Back is the first day home)
    const a = M.build({ ...lists, log: L }, { today: d, settings }).byId[id];
    if (a.due && a.due <= d) { out.push(d); L.push(log({ type: "feed", animalId: id, date: d })); }
  }
  return out;
};

// 1. a weekly snake on a Saturday Feeding Day, last fed Sat Dec 19: Dec 26 and Jan 2, "1 Small Mouse"
{
  const st = { feedDay: 6 };
  const lists = { animals: [it("Noodle", { id: "noodle", species: "Ball Python", feedDays: 7, prey: "Small Mouse" })], log: [log({ type: "feed", animalId: "noodle", date: "2026-12-19", prey: "Small Mouse", count: 1 })], freezer: [] };
  const [x] = items(lists, st);
  assert.strictEqual(x.kind, "snake"); assert.strictEqual(x.sub, "Ball Python");
  assert.strictEqual(x.feed.amount, "1 Small Mouse"); assert.strictEqual(x.feed.food, "Small Mouse"); assert.strictEqual(x.feed.src, "you");
  const sh = sheet([x]);
  assert.deepStrictEqual(sh.items[0].feed.dates, ["2026-12-26", "2027-01-02"]);
  assert.deepStrictEqual(sh.items[0].feed.dates, simulate(lists, st, "noodle"), "the same days the model gives");
  assert.strictEqual(sh.items[0].feed.often, "Once A Week");
  assert.ok(!sh.items[0].guide.some((g) => /typical/.test(g)) && !sh.items[0].feed.guide, "the keeper's schedule: no guide feeding line");
}
// 2. every 10 days with a Saturday Feeding Day: the model's own rule (next feed: the first Saturday 7+ days on), checked day by day
{
  const st = { feedDay: 6 };
  for (const last of ["2026-12-12", "2026-12-19", "2026-12-21"]) {
    const lists = { animals: [it("Rex", { id: "rex", species: "Corn Snake", feedDays: 10 })], log: [log({ type: "feed", animalId: "rex", date: last })], freezer: [] };
    const sh = sheet(items(lists, st));
    assert.deepStrictEqual(sh.items[0].feed.dates, simulate(lists, st, "rex"), "every 10 on a Feeding Day, last fed " + last);
    assert.ok(sh.items[0].feed.dates.every((d) => new Date(d + "T00:00:00Z").getUTCDay() === 6), "on Saturdays");
  }
  // no Feeding Day, every 5, overdue since before the trip: the first day, then every 5
  const lists = { animals: [it("Spike", { id: "spike", species: "Bearded Dragon", feedDays: 5, prey: "Dubia Roach" })], log: [log({ type: "feed", animalId: "spike", date: "2026-12-10", prey: "Dubia Roach", count: 6 })], freezer: [] };
  const [x] = items(lists, {}), sh = sheet([x]);
  assert.deepStrictEqual(sh.items[0].feed.dates, ["2026-12-26", "2026-12-31", "2027-01-05"]);
  assert.deepStrictEqual(sh.items[0].feed.dates, simulate(lists, {}, "spike"));
  assert.strictEqual(x.feed.amount, "6 Dubia Roaches");
}
// 3. a snake whose next meal is after the trip: No Feeding Needed, with the date
{
  const lists = { animals: [it("Boa", { id: "boa", species: "Boa Constrictor", feedDays: 28, prey: "Medium Rat" })], log: [log({ type: "feed", animalId: "boa", date: "2026-12-20", prey: "Medium Rat" })], freezer: [] };
  const [x] = items(lists, {}), f = sheet([x]).items[0].feed;
  assert.strictEqual(f.none, true); assert.strictEqual(f.title, "No Feeding Needed");
  assert.ok(/Jan 17, after the trip/.test(f.why), f.why);
  assert.strictEqual(x.feed.amount, "1 Medium Rat", "a snake's meal is one animal");
  const t = S.text(sheet([x]));
  assert.ok(/Feeding: No Feeding Needed\. The next meal is due Sun, Jan 17, after the trip\./.test(t), t);
  assert.ok(!sheet([x]).days.some((d) => d.rows.some((r) => r.kind === "feed")), "no feed rows in the checklist");
}
// 4. After Payday: an even pay rhythm (every 14) is exact; an uneven one (every 15) is exact or "Ask me", never wrong
{
  const st = { feedDay: 6, payday: "2026-12-18", payEvery: 14 };
  const lists = { animals: [it("Pay", { id: "pay", species: "Ball Python", feedDays: 14, sched: "payday" })], log: [log({ type: "feed", animalId: "pay", date: "2026-12-19" })], freezer: [] };
  const sh = sheet(items(lists, st, FROM, "2027-01-20"), FROM, "2027-01-20");
  assert.deepStrictEqual(sh.items[0].feed.dates, ["2027-01-02", "2027-01-16"]);
  assert.deepStrictEqual(sh.items[0].feed.dates, simulate(lists, st, "pay", FROM, "2027-01-20"));
  let exact = 0, ask = 0;
  for (const pe of [15, 16, 17, 20, 31]) for (const fd of [5, 9, 14]) {
    const st2 = { feedDay: 6, payday: "2026-12-18", payEvery: pe };
    const l2 = { animals: [it("P2", { id: "p2", feedDays: fd, sched: "payday" })], log: [log({ type: "feed", animalId: "p2", date: "2026-12-12" })], freezer: [] };
    const f = sheet(items(l2, st2, FROM, "2027-02-20"), FROM, "2027-02-20").items[0].feed;
    const truth = simulate(l2, st2, "p2", FROM, "2027-02-20");
    if (f.unknown) ask++; else { assert.deepStrictEqual(f.dates, truth, `payday every ${pe}, feed every ${fd}`); exact++; }
  }
  assert.strictEqual(ask, 0, `uneven rhythms come out exact too (${exact} exact, ${ask} ask me)`);
}
// 5. Not Tracked, Log Only (with and without a guide entry), nothing set up
{
  const lists = { animals: [
    it("Ziggy", { id: "ziggy", species: "Veiled Chameleon", feedMode: "none" }),
    it("Pac", { id: "pac", species: "Pacman Frog", guide: "pacman-frog", stage: "adult", feedMode: "log", prey: "Nightcrawler" }),
    it("Mystery", { id: "mystery", species: "Tarantula", feedMode: "log" }),
    it("Newbie", { id: "newbie" }),
  ], log: [log({ type: "feed", animalId: "pac", date: "2026-12-22", prey: "Nightcrawler", count: 2 })], freezer: [] };
  const its = items(lists, {}), sh = sheet(its), by = (id) => sh.items.find((x) => x.id === id);
  assert.strictEqual(by("ziggy").feed.title, "No Feeding Needed"); assert.strictEqual(by("ziggy").feed.why, "Please don't feed while I'm away.");
  const pac = by("pac");
  assert.strictEqual(pac.feed.none, false); assert.strictEqual(pac.feed.guide, true, "Log Only: the guide's interval, labeled");
  assert.strictEqual(pac.feed.amount, "2 Nightcrawlers");
  assert.deepStrictEqual(pac.feed.dates, ["2026-12-28", "2027-01-03"], "adult pacman 4–7 days → every 6 from the last feed (Dec 22)");
  assert.ok(pac.guide.some((g) => /typical/.test(g)), "the guide's feeding line is shown as the guide's");
  assert.ok(/Feed: .*\(Care Guide\)/.test(S.text(sh)), "Copy As Text labels it");
  assert.strictEqual(by("mystery").feed.title, "Feeding Not Set Up", "Log Only, no guide entry: ask me");
  assert.strictEqual(by("newbie").feed.title, "Feeding Not Set Up", "never fed, no date: ask me, never picks days");
  assert.strictEqual(by("newbie").sub, "Other");
}
// 6. care: misting every 2 days (last misted Dec 25) on Dec 27, 29, 31, Jan 2, 4, 6, 8; fresh water; substrate not due: left out
{
  const lists = { animals: [it("Fern", { id: "fern", species: "Crested Gecko", feedMode: "log", care: { mist: 2, water: 3, substrate: 90, spot: 7, dust: 2 }, careSet: { substrate: "2026-12-01", spot: "2026-12-20" } })],
    log: [log({ type: "care", animalId: "fern", care: "mist", date: "2026-12-25" }), log({ type: "care", animalId: "fern", care: "water", date: "2026-12-24" }), log({ type: "care", animalId: "fern", care: "dust", date: "2026-12-24" })], freezer: [] };
  const sh = sheet(items(lists, {})), x = sh.items[0], task = (key) => x.tasks.find((t) => t.key === key);
  assert.deepStrictEqual(task("mist").dates, ["2026-12-27", "2026-12-29", "2026-12-31", "2027-01-02", "2027-01-04", "2027-01-06", "2027-01-08"]);
  assert.strictEqual(task("mist").label, "Mist"); assert.strictEqual(task("mist").often, "Every 2 Days");
  assert.deepStrictEqual(task("water").dates, ["2026-12-27", "2026-12-30", "2027-01-02", "2027-01-05", "2027-01-08"]);
  assert.strictEqual(task("water").label, "Fresh Water"); assert.strictEqual(task("dust").label, "Dust Food With Calcium");
  assert.ok(!task("substrate"), "a substrate change due Mar 1 isn't on the sheet");
  assert.deepStrictEqual(task("spot").dates, ["2026-12-27", "2027-01-03"], "Spot Clean only because it falls due");
  const day = (d) => sh.days.find((r) => r.date === d).rows.map((r) => r.text);
  assert.ok(day("2026-12-27").includes("Mist: Fern") && !day("2026-12-28").includes("Mist: Fern"), "misting on the right days of the checklist");
}
// 7. full vs sparse; targets → checks; guide facts only where the keeper left none
{
  const lists = { animals: [
    it("Axl", { id: "axl", species: "Axolotl", group: "amphibian", feedDays: 3, prey: "Earthworm", tgt: { water: [60, 66] }, care: { water: 7 }, qSince: "2026-12-10" }),
    it("Bare", { id: "bare", species: "Leopard Gecko", feedMode: "log" }),
    it("Kept", { id: "kept", species: "Leopard Gecko", feedMode: "log", tgt: { tDay: [75, 85], tNight: [68, 72], bask: [90, 95], rhDay: [30, 40] } }),
  ], log: [log({ type: "feed", animalId: "axl", date: "2026-12-24", prey: "Earthworm", count: 2 })], freezer: [] };
  const its = items(lists, {}, FROM, TO, { axl: photo }), sh = sheet(its), by = (id) => sh.items.find((x) => x.id === id);
  const axl = by("axl");
  assert.strictEqual(axl.kind, "amphibian"); assert.ok(axl.photo.startsWith("data:image/jpeg"));
  assert.ok(axl.checks.includes("Water Temperature 60–66°F")); assert.ok(axl.checks.some((c) => /Quarantine/.test(c)));
  assert.ok(axl.donts.some((d) => /Skin Is Delicate/.test(d)), "the amphibian's own don'ts");
  assert.deepStrictEqual(axl.feed.dates, ["2026-12-27", "2026-12-30", "2027-01-02", "2027-01-05", "2027-01-08"]);
  const kept = by("kept");
  assert.ok(kept.checks.includes("Temperature 75–85°F") && kept.checks.includes("Basking Spot 90–95°F") && kept.checks.includes("Night Temperature 68–72°F") && kept.checks.includes("Humidity 30–40%"));
  assert.ok(!kept.guide.some((g) => /temperature|Humidity/i.test(g)), "the keeper's own targets: no guide temperature");
  const bare = by("bare");
  assert.ok(bare.guide.some((g) => /^Air temperature .*°F by day/.test(g)) && bare.guide.some((g) => /^Humidity/.test(g)), "the guide fills the blanks, labeled");
  assert.ok(!bare.checks.some((c) => /Temperature|Humidity/.test(c)), "never as the keeper's own checks");
  // 8. the PDF: Letter, Corkbark as creator, never Siphon; Copy As Text
  const p = S.pdf(sh), bin = p.bin;
  assert.ok(bin.startsWith("%PDF-"), "a PDF");
  assert.ok(/\/Creator \(Corkbark\)/.test(bin), "Creator Corkbark");
  assert.ok(!/Siphon/.test(bin), "never Siphon");
  assert.ok(/corkbark-sitter-sheet-2026-12-26\.pdf/.test(p.name));
  assert.ok(p.pages >= 3 && /\/MediaBox \[0 0 612 792\]/.test(bin));
  const t = S.text(sh);
  assert.ok(t.startsWith("Pet Sitter Sheet: December 26, 2026 – January 8, 2027 (14 Days, Back January 9, 2027)"));
  assert.ok(/== Axl \(Axolotl\) ==/.test(t) && /How Much: 2 Earthworms/.test(t) && /Made with Corkbark\./.test(t) && !/Siphon/.test(t));
}
// 9. amounts in plain words
{
  const A = (prey, count, group = "lizard") => RS.amountOf({ group, prey: "", lastFeed: { d: { prey, count } } });
  assert.strictEqual(A("Cricket", 4), "4 Crickets"); assert.strictEqual(A("Small Mouse", 1, "snake"), "1 Small Mouse"); assert.strictEqual(A("Pinky Mouse", 2, "snake"), "2 Pinky Mice");
  assert.strictEqual(A("Black Soldier Fly Larvae", 10), "10 Black Soldier Fly Larvae"); assert.strictEqual(A("Dubia Roach", 6), "6 Dubia Roaches"); assert.strictEqual(A("Fruit Flies", 30), "30 Fruit Flies");
  assert.strictEqual(A("Butterworm", null), ""); assert.strictEqual(A("Small Rat", null, "snake"), "1 Small Rat");
}
console.log("test1453 ok");
