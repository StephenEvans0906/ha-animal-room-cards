// Your Own Species in Corkbark and Leaflitter, the rules (test4703): the shared kit (apps/shared/ownspkit.js) checks a
// form field by field with Title Case "⚠️ Not Saved: …" messages (required name and kind, both ends of a range or
// neither, limits, low not above high, whole numbers, a built-in name or one of the keeper's own already taken), turns it
// into an entry with exactly the guide's own keys (nested ones too: feed.adult, prey.grow), cleans a stored or restored
// list (bad ids, bad values and repeats left out), and writes the Suggest It To Us email to the app's own address.
// Corkbark's guide (rguide.js) and Leaflitter's (isoguide.js setOwn) take the keeper's own entries after their own:
// search, match, the care card, fill / targets and compare treat them the same, and never claim what wasn't entered.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);

// ---------- the kit on its own ----------
{
  const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" }).window;
  w.eval(read("apps/shared/ownspkit.js"));
  let store = [];
  const K = w.OWNSPKIT.create({
    appName: "Testapp", address: () => "help@example.com", toast: () => {},
    fields: [
      { k: "n", t: "text", label: "Common Name", req: true, max: 80 },
      { k: "g", t: "chips", label: "Group", req: true, opts: [["Snake", "Snake"], ["Frog", "Frog"]] },
      { t: "head", label: "Values" },
      { k: "day", t: "range", label: "Day Temp", unit: "°F", min: 40, max: 130, dec: 0 },
      { k: "rh", t: "range", label: "Humidity Day", unit: "%", min: 0, max: 100, int: true },
      { k: "feed.adult", t: "range", label: "Feeding (Adult)", unit: "Days Between Feeds", min: 1, max: 90, int: true },
      { k: "sz", t: "num", label: "Adult Size", unit: "In", min: 0.05, max: 4, dec: 2 },
      { k: "zone", t: "chips", label: "Ferguson Zone", opts: [[1, "Zone 1"], [2, "Zone 2"]] },
      { k: "note", t: "area", label: "Notes", max: 20 },
    ],
    builtin: (n) => (/^ball python$/i.test(String(n).trim()) ? { id: "ball-python", n: "Ball Python" } : null),
    finish: (e) => ({ ...e, own: true }),
    list: () => store,
  });
  const base = { n: "  Mystery   Snake ", g: "Snake", day: ["", ""], rh: ["", ""], "feed.adult": ["", ""], sz: "", zone: "", note: "" };
  const err = (o) => K.check({ ...base, ...o }).err;
  assert.strictEqual(err({ n: "  " }), "⚠️ Not Saved: Common Name Is Needed");
  assert.strictEqual(err({ g: "" }), "⚠️ Not Saved: Pick A Group");
  assert.strictEqual(err({ g: "Lizard" }), "⚠️ Not Saved: Group: Pick One Of The Choices");
  assert.strictEqual(err({ day: ["80", ""] }), "⚠️ Not Saved: Day Temp: Enter Both Low And High, Or Neither");
  assert.strictEqual(err({ day: ["20", "80"] }), "⚠️ Not Saved: Day Temp Must Be 40 °F To 130 °F");
  assert.strictEqual(err({ day: ["90", "80"] }), "⚠️ Not Saved: Day Temp: Low Must Not Be Above High");
  assert.strictEqual(err({ day: ["abc", "80"] }), "⚠️ Not Saved: Day Temp Must Be 40 °F To 130 °F");
  assert.strictEqual(err({ rh: ["50.5", "60"] }), "⚠️ Not Saved: Humidity Day Must Be Whole Numbers");
  assert.strictEqual(err({ sz: "9" }), "⚠️ Not Saved: Adult Size Must Be 0.05 In To 4 In");
  assert.strictEqual(err({ n: "ball python" }), "⚠️ Not Saved: Ball Python Is Already In The Guide");
  assert.strictEqual(K.check(base, { taken: ["Mystery Snake"] }).err, "⚠️ Not Saved: You Already Have A Species Called Mystery Snake");
  // every error is Title Case after "Not Saved:" (each word capitalised, units and numbers aside)
  for (const m of [err({ n: "" }), err({ day: ["1", ""] }), err({ day: ["90", "80"] }), err({ rh: ["1.5", "2"] })]) assert.ok(m.replace(/^⚠️ Not Saved: /, "").split(/\s+/).every((x) => !/^[a-z]/.test(x)), m);
  const ok = K.check({ ...base, day: ["78.4", "88"], rh: ["50", "60"], "feed.adult": ["7", "10"], sz: "1.234", zone: "2", note: "Shy at first" }, { now: 1000 }).ok;
  assert.ok(/^my-mystery-snake-[a-z0-9]+$/.test(ok.id), ok.id);
  same({ ...ok, id: "x" }, { id: "x", n: "Mystery Snake", g: "Snake", day: [78, 88], rh: [50, 60], feed: { adult: [7, 10] }, sz: 1.23, zone: 2, note: "Shy at first", made: 1000, updated: 1000, own: true }, "exactly the guide's keys, nested ones nested");
  same(K.formOf(ok)["feed.adult"], ["7", "10"], "the form reads a nested range back");
  assert.strictEqual(K.formOf(ok).zone, "2");
  // an edit keeps its id and when it was made
  const ed = K.check({ ...K.formOf(ok), n: "Mystery Snake Two" }, { id: ok.id, made: ok.made, now: 2000 }).ok;
  same([ed.id, ed.made, ed.updated, ed.n], [ok.id, 1000, 2000, "Mystery Snake Two"]);
  assert.ok(!K.check({ ...base, n: "Ball Python" }, { id: "ball-python" }).err, "(a built-in's own id may keep its name)");
  // a stored list, cleaned
  store = [ok, { ...ok }, { ...ok, id: "my-other", n: "mystery  snake" }, { id: "ball-python", n: "X" }, { id: "my-bad", n: "" }, "junk", null,
    { id: "my-odd", n: "Odd Frog", g: "Frog", day: [200, 300], rh: [50], zone: 9, sz: "big", note: "x".repeat(50), feed: { adult: [3, 2] } }];
  const all = K.all();
  same(all.map((x) => x.id), [ok.id, "my-odd"], "repeated ids and names, bad ids and nameless ones left out");
  same(all[1], { id: "my-odd", n: "Odd Frog", g: "Frog", note: "x".repeat(20), made: 0, updated: 0, own: true }, "bad values left out, the rest kept");
  assert.strictEqual(K.get("my-odd").n, "Odd Frog"); assert.strictEqual(K.get("nope"), null);
  // Suggest It To Us
  const m = K.mailText({ ...K.formOf(ok) });
  assert.strictEqual(m.subject, "Species Suggestion: Mystery Snake");
  assert.ok(/^Please add Mystery Snake to the Testapp guide\.\n\nCommon Name: Mystery Snake\nGroup: Snake\nDay Temp: 78–88 °F\nHumidity Day: 50–60 %\nFeeding \(Adult\): 7–10 Days Between Feeds\nAdult Size: 1\.23 In\nFerguson Zone: Zone 2\nNotes: Shy at first\n\nSent from Testapp\.$/.test(m.body), m.body);
  assert.ok(K.mailto(m).startsWith("mailto:help@example.com?subject=Species%20Suggestion%3A%20Mystery%20Snake&body="));
  assert.strictEqual(K.address(), "help@example.com");
}

// ---------- Corkbark's guide with the keeper's own ----------
{
  const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" }).window;
  w.eval(read("apps/reptile/www/rguide-data.js")); w.eval(read("apps/reptile/www/rguide.js"));
  const G = w.ReptileGuide, n0 = G.data().length;
  assert.ok(n0 > 300 && G.ready());
  const mine = { id: "my-cinder-ridge-kingsnake-1", n: "Cinder Ridge Kingsnake", sci: "Lampropeltis sp.", g: "Snake", day: [78, 86], night: [70, 75], rh: [40, 60], feed: { adult: [7, 10] }, prey: { grow: [10, 15], adult: [8, 12] }, syn: [], own: true, unc: [], src: [] };
  w.REPTILE_OWN = [mine];
  assert.strictEqual(G.data().length, n0 + 1); assert.strictEqual(G.base().length, n0, "base() is the built-in list only");
  assert.strictEqual(G.byId(mine.id), mine);
  assert.strictEqual(G.search("cinder ridge")[0].id, mine.id, "search finds it");
  assert.strictEqual(G.match("Cinder Ridge Kingsnake").entry.id, mine.id);
  const f = G.fill(mine, "adult");
  same([f.species, f.guide, f.group, f.feedDays, f.preyPct, f.tgt], ["Cinder Ridge Kingsnake", mine.id, "Snake", 9, [8, 12], { tDay: [78, 86], tNight: [70, 75], rhDay: [40, 60] }], "fill gives the same targets a built-in would");
  const card = Object.fromEntries(G.card(mine));
  assert.strictEqual(card["Day Temp"], "78–86 °F"); assert.ok(!("Basking Spot" in card) && !("Humidity Night" in card), "no basking or humidity it wasn't given: never 'None Needed'");
  assert.strictEqual(card["Prey Size"], "10–15% Of Body Weight Growing, 8–12% Adult");
  const half = { ...mine, id: "my-half", prey: { adult: [8, 12] } };
  assert.ok(!Object.fromEntries(G.card(half))["Prey Size"], "half a prey size isn't shown");
  const cmp = G.compare(mine, G.byId("ball-python"));
  assert.strictEqual(cmp.find((r) => r.label === "Basking").a, "—", "compare: nothing claimed");
  assert.strictEqual(G.share(mine).kind, "alone");
  w.REPTILE_OWN = [];
  assert.strictEqual(G.data().length, n0); assert.strictEqual(G.byId(mine.id), null, "gone when the list is");
}

// ---------- Leaflitter's guide with the keeper's own ----------
{
  const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" }).window;
  w.ISO_CONFIG = { appName: "Leaflitter", feedbackEmail: "help@example.com" };
  for (const f of ["apps/isopod/src/isoguide-data.js", "apps/isopod/src/isoguide.js", "apps/shared/ownspkit.js", "apps/isopod/src/isoownsp.js"]) w.eval(read(f));
  const G = w.ARC.ISOGUIDE, O = w.ARC.ISOOWN, n0 = G.list.length;
  same(O.FIELDS.filter((x) => x.k).map((x) => x.k), ["n", "sci", "g", "kind", "diff", "moist", "grad", "t", "vent", "sub", "diet", "pro", "breed", "brood", "sz", "temper", "spring", "price", "note"], "the guide's own keys");
  const keys = new Set(w.ISOPOD_GUIDE_DATA.flatMap((e) => Object.keys(e)));
  for (const f of O.FIELDS) if (f.k) assert.ok(keys.has(f.k), `${f.k} is a key the built-in entries use`);
  const ok = O.check({ ...O.kit.formOf(null), n: "Porcellio Hoffmannseggi Test", sci: "Porcellio hoffmannseggi", moist: "dry", t: ["70", "85"], breed: "Slow", temper: "molts", price: "4" }).ok;
  same([ok.g, ok.kind, ok.own, ok.moist, ok.t, ok.price, ok.unc, ok.src], ["Porcellio", undefined, true, "dry", [70, 85], 4, [], []], "an isopod: no kind key (as the guide's), the genus from the scientific name");
  const sp = O.check({ ...O.kit.formOf(null), n: "Pink Springtails Test", kind: "springtail", moist: "humid", t: ["65", "80"], temper: "calm", price: "1" }).ok;
  same([sp.kind, sp.temper, sp.price], ["springtail", undefined, undefined], "a springtail culture has no isopod-only fields");
  assert.strictEqual(O.check({ ...O.kit.formOf(null), n: "Porcellio Scaber" }).err, "⚠️ Not Saved: Porcellio Scaber Is Already In The Guide");
  w.localStorage.setItem(O.KEY, JSON.stringify({ v: 1, list: [ok, sp] })); O.apply();
  assert.strictEqual(G.list.length, n0 + 2);
  assert.strictEqual(G.search("hoffmannseggi test")[0].id, ok.id);
  assert.strictEqual(G.match("Porcellio Hoffmannseggi Test").id, ok.id, "Is This The Right Species? finds it");
  const cc = G.careCard(ok);
  same([cc.temperature, cc.difficulty, cc.confidence, cc.sources, cc.guide], ["70-85°F.", "slow breeding", "Your own species (the values you entered)", "Your own values", ok.id], "its care card says the values are the keeper's");
  same(G.targets(ok), { moist: "dry", t: [70, 85] });
  const mx = G.mixes({ ...ok, t: undefined });
  assert.ok(/Add its moisture and temperature/.test(mx.reason), "Bin Mates with no temperature asks for it");
  assert.ok(G.mixes(ok).apart.length >= 2);
  assert.ok(G.compare(ok, G.byId("porcellio-scaber")).rows.length > 5);
  // a restored list replaces the phone's; a backup without one keeps it
  assert.strictEqual(O.fromBackup(undefined), null);
  same(O.fromBackup([ok, "junk", { id: "x", n: "y" }]).map((x) => x.id), [ok.id]);
  O.restore([sp]); assert.strictEqual(G.list.length, n0 + 1); assert.strictEqual(G.byId(ok.id), null);
  assert.strictEqual(O.address(), "help@example.com");
}
console.log("test4703 ok");
