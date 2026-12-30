// Your Own Species, the rules (test4700; app/www/ownspecies.js): check() turns the form into a guide entry with exactly
// the built-in keys the planner and compatibility rules read (temperature typed in °C stored in °F; blank rows null;
// both or neither of Low and High; limits; duplicate names refused, also a built-in's exact name); stored species join
// SpeciesData (search, byId, match, fit, mates, overlap, crowdAll, the planner's calc) exactly like built-ins, marked own;
// remove / restore / merge (a backup's copy replaces only when as new or newer, none is deleted); clean() drops junk and
// ids that aren't "my-"; the Suggest It To Us email holds only what was typed and goes to the app's own address.
const assert = require("assert");
const path = require("path");
global.window = global;
const mem = {}; global.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
global.SIPHON_FEEDBACK_EMAIL = "siphon.app.help@gmail.com";
require(path.join(__dirname, "../app/www/species-data.js"));
require(path.join(__dirname, "../app/www/species.js"));
require(path.join(__dirname, "../app/www/planner.js"));
require(path.join(__dirname, "../app/www/ownspecies.js"));
const S = window.SpeciesData, O = window.ARC.OWNSP;
const BUILT = window.SPECIES_DATA.length;
assert.strictEqual(S.list.length, BUILT, "nothing of its own yet: the guide as shipped");

// ---- check(): the form → an entry ----
const form = { n: "  Blue Eye Tiger   Pleco ", sci: "Peckoltia compta", g: "Fish", w: "fresh", t: ["24", "29"], ph: ["6", "7.5"], gh: ["", ""], kh: ["2", "8"], sg: ["1.02", "1.025"], sz: "4", tank: "30", temp: "peaceful", school: "", diet: "Omnivore", care: "Moderate", nip: false, lf: false, pred: false, tiny: false, note: "Wood eater; needs driftwood." };
const r = O.check(form, { unit: "C" });
assert.ok(r.ok, JSON.stringify(r));
const e = r.ok;
assert.ok(/^my-blue-eye-tiger-pleco-[a-z0-9]+$/.test(e.id), e.id);
assert.strictEqual(e.n, "Blue Eye Tiger Pleco", "spaces tidied");
assert.deepStrictEqual(e.t, [75.2, 84.2], "°C typed, stored °F");
assert.deepStrictEqual(e.ph, [6, 7.5]); assert.strictEqual(e.gh, null, "blank row: null"); assert.deepStrictEqual(e.kh, [2, 8]);
assert.strictEqual(e.sg, null, "freshwater has no salinity");
assert.strictEqual(e.sz, 4); assert.strictEqual(e.tank, 30); assert.strictEqual(e.school, 0, "blank group: fine alone");
assert.strictEqual(e.temp, "peaceful"); assert.strictEqual(e.own, true);
// exactly the keys built-ins use for the rules (plus own, made, updated)
const rules = ["id", "n", "sci", "g", "w", "t", "ph", "gh", "kh", "sg", "sz", "tank", "temp", "school", "diet", "care", "nip", "lf", "pred", "tiny", "note"];
for (const k of rules) assert.ok(k in e, `has ${k}`);
const builtKeys = new Set(Object.keys(window.SPECIES_DATA[0]).concat(["solo", "grp", "rivals"]));
for (const k of Object.keys(e)) assert.ok(builtKeys.has(k) || ["own", "made", "updated"].includes(k), `no key of its own: ${k}`);
assert.strictEqual(O.check({ ...form, unit: "F", t: ["75", "84"] }, { unit: "F" }).ok.t[0], 75, "°F as typed");
// refusals (Title Case toasts, ⚠️ Not Saved)
const err = (f, o) => O.check({ ...form, t: ["75", "84"], ...f }, { unit: "F", ...o }).err;
assert.strictEqual(err({ n: "  " }), "⚠️ Not Saved: Give It A Common Name");
assert.ok(/Names Can Be Up To 80/.test(err({ n: "x".repeat(81) })));
assert.strictEqual(err({ t: ["75", ""] }), "⚠️ Not Saved: Temperature Needs Both Low And High, Or Neither");
assert.strictEqual(err({ t: ["80", "70"] }), "⚠️ Not Saved: Temperature Low Is Above High");
assert.strictEqual(err({ t: ["20", "30"] }), "⚠️ Not Saved: Temperature Must Be 32 To 104 °F");
assert.strictEqual(O.check({ ...form, t: ["-5", "30"] }, { unit: "C" }).err, "⚠️ Not Saved: Temperature Must Be 0 To 40 °C");
assert.strictEqual(err({ ph: ["six", "7"] }), "⚠️ Not Saved: pH Must Be A Number");
assert.ok(/Hardness \(GH\) Must Be 0 To 40/.test(err({ gh: ["5", "50"] })));
assert.ok(/Adult Size/.test(err({ sz: "0" }))); assert.ok(/Smallest Tank/.test(err({ tank: "-3" }))); assert.ok(/Group Minimum/.test(err({ school: "2.5" })));
assert.ok(/Notes Can Be Up To 300/.test(err({ note: "x".repeat(301) })));
assert.strictEqual(err({}, { taken: ["blue eye tiger pleco"] }), "⚠️ Not Saved: You Already Have A Species Called Blue Eye Tiger Pleco");
assert.ok(/Neon Tetra Is Already In The Guide/.test(err({ n: "neon tetra" }, { builtin: (n) => window.SPECIES_DATA.find((s) => s.n.toLowerCase() === n.toLowerCase()) })));
// salt: salinity kept; brackish too
const salt = O.check({ ...form, n: "Reef Thing", w: "salt", t: ["75", "80"], ph: ["8", "8.4"], sg: ["1.023", "1.026"] }, { unit: "F" }).ok;
assert.deepStrictEqual(salt.sg, [1.023, 1.026]);

// ---- saved: joins the guide like a built-in ----
const pleco = O.put(e);
assert.ok(pleco && pleco.own, "saved");
assert.strictEqual(S.list.length, BUILT + 1, "in the guide's list");
assert.strictEqual(S.byId(pleco.id).n, "Blue Eye Tiger Pleco");
const hit = S.search("blue eye tiger pleco", 5);
assert.strictEqual(hit[0].id, pleco.id, "found by name: " + JSON.stringify(hit.slice(0, 2)));
assert.strictEqual(S.search("peckoltia compta", 3)[0].id, pleco.id, "found by scientific name");
assert.strictEqual(S.match("Blue Eye Tiger Pleco").id, pleco.id, "a livestock name links to it");
assert.ok(O.isOwn(pleco.id) && !O.isOwn("neon-tetra"));
// a predator that eats small fish, aggressive: the rules treat it like a built-in
const bully = O.put(O.check({ n: "Big Mean Cichlid", g: "Fish", w: "fresh", t: ["75", "82"], ph: ["7", "8"], sz: "12", tank: "75", temp: "aggressive", pred: true }, { unit: "F" }).ok);
const fit = S.fit({ gal: 20, targets: {}, w: "fresh" }, [{ name: "Neons", count: 10, sp: "neon-tetra" }], { sp: bully.id, count: 1 });
assert.strictEqual(fit.verdict, "bad", "Will It Fit? judges it");
assert.ok(fit.items.some((x) => x.kind === "pred" && x.dir === "it"), "eats the neons");
assert.ok(fit.items.some((x) => x.kind === "size"), "too small a tank");
const w = S.warnings({ gal: 20 }, [{ name: "Neons", count: 10, sp: "neon-tetra" }, { name: "Mean", count: 1, sp: bully.id }]);
assert.ok(w.some((x) => x.kind === "aggr") && w.some((x) => x.kind === "pred") && w.some((x) => x.kind === "size"), "tank warnings");
const m = S.mates(bully.id, { limit: S.list.length }); // (all of them: with 3303 species the neons are past the first 50 small fish it eats)
assert.ok(m.bad.some((x) => x.id === "neon-tetra"), "bad tankmates for it");
assert.ok(S.mates("neon-tetra", { limit: 999 }).bad.some((x) => x.id === bully.id), "and it is a bad tankmate for built-ins");
assert.ok(S.overlap([pleco.id, "neon-tetra"]).ranges.t, "Suggested Targets overlap");
assert.ok(S.crowdAll(20, [{ sp: bully.id, count: 2 }]).lv === "bad", "crowding sum");
assert.ok(S.compare(pleco.id, "bristlenose-pleco"), "Compare");
const P = window.ARC.PLANNER;
if (P && P.calc) { const res = P.calc(S, { gal: 20, w: "fresh", rows: [{ sp: bully.id, count: 1 }, { sp: "neon-tetra", count: 10 }], base: [] }); assert.strictEqual(res.verdict, "bad", "the Stocking Planner's verdict"); }

// ---- edit keeps the id; remove / restore; merge ----
const renamed = O.put({ ...pleco, n: "L-Number Tiger Pleco", updated: Date.now() + 1 });
assert.strictEqual(renamed.id, pleco.id, "same id after a rename");
assert.strictEqual(S.byId(pleco.id).n, "L-Number Tiger Pleco");
const gone = O.remove(pleco.id);
assert.ok(gone && gone.sp.id === pleco.id && !S.byId(pleco.id), "deleted: out of the guide");
assert.strictEqual(S.byId("neon-tetra").n, "Neon Tetra", "built-ins untouched");
assert.ok(O.restore(gone.sp, gone.at) && S.byId(pleco.id), "Undo puts it back");
const stored = O.get(pleco.id);
assert.strictEqual(O.merge([{ ...stored, n: "Older Copy", updated: stored.updated - 10 }]), 0, "an older backup copy doesn't replace");
assert.strictEqual(O.get(pleco.id).n, "L-Number Tiger Pleco");
assert.strictEqual(O.merge([{ ...stored, n: "Newer Copy", updated: stored.updated + 10 }, { id: "my-from-backup-1", n: "Backup Snail", g: "Snail", w: "fresh", updated: 5 }]), 2);
assert.strictEqual(O.get(pleco.id).n, "Newer Copy"); assert.ok(S.byId("my-from-backup-1"), "a backup's new one joins");
assert.ok(O.get(bully.id), "a merge never deletes one");
// clean(): junk out
assert.strictEqual(O.clean({ id: "neon-tetra", n: "Hijack" }), null, "only my- ids");
assert.strictEqual(O.clean({ id: "my-x", n: "" }), null, "needs a name");
const c = O.clean({ id: "my-x", n: "X", g: "Dragon", w: "lava", t: [90, 50], ph: [6, 7], sz: -2, school: 3.5, temp: "angry", nip: "yes", note: 5 });
assert.deepStrictEqual([c.g, c.w, c.t, c.ph, c.sz, c.school, c.temp, c.nip, c.note], ["Fish", "fresh", null, [6, 7], null, 0, undefined, false, ""]);
assert.ok(!O.merge([{ id: "neon-tetra", n: "Hijack", updated: 9e15 }]) && S.byId("neon-tetra").n === "Neon Tetra", "a backup can't replace a built-in");

// ---- Suggest It To Us: only what was typed ----
const mt = O.mailText(O.formOf(O.get(bully.id), "F"), "F");
assert.strictEqual(mt.subject, "Species Suggestion: Big Mean Cichlid");
assert.ok(/Common Name: Big Mean Cichlid\nKind: Fish · Freshwater\nTemperature: 75–82 °F\npH: 7–8\nAdult Size: 12 in\nSmallest Tank: 75 gal\nTemperament: Aggressive\nWatch For: Eats Small Fish Or Shrimp/.test(mt.body), mt.body);
assert.ok(!/Scientific Name|GH|Notes/.test(mt.body), "blank fields left out");
const blank = O.mailText({ n: "" }, "F");
assert.strictEqual(blank.subject, "Species Suggestion"); assert.ok(/Common Name:\nScientific Name:/.test(blank.body), "lines to fill in");
const url = O.mailto(mt);
assert.ok(url.startsWith("mailto:siphon.app.help@gmail.com?subject=Species%20Suggestion%3A%20Big%20Mean%20Cichlid&body="), url.slice(0, 90));
assert.strictEqual(O.address(), "siphon.app.help@gmail.com", "the app's own support address (index.html SIPHON_FEEDBACK_EMAIL)");
// no network code in the file: the app sends nothing itself
const src = require("fs").readFileSync(path.join(__dirname, "../app/www/ownspecies.js"), "utf8");
assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|CapacitorHttp/.test(src), "no network code");
assert.ok(!/\bowner\b|home assistant|test build/i.test(src), "no store-forbidden words");
assert.ok(!/\btick/i.test(src), "never tick");
console.log("ok - test4700: Your Own Species rules");
