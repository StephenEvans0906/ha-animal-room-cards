// Leaflitter guide features, the rules (test1304): ISOGUIDE.mixes (Mixes Well With) over every entry: each isopod gets
// springtail cultures that share its moisture (or one step damper, "only on the damp side") and 5°F+ of its temperatures,
// or a reason; spring "caution" makes every one damp-side only; every isopod is told to keep species separate, molt
// eaters, morph lines, same-genus species and the fast breeders that would outcompete a slow one are said only from
// the data; springtail entries list the isopod species they suit. ISOGUIDE.compare: the ten rows, differences, the
// temperature overlap or "No Overlap". Recently Viewed is kept on this phone (last 10, newest first).
const { check, done, read } = require("./iso-boot.js");
global.window = global;
const mem = {}; global.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
eval(read("apps/isopod/src/isoguide-data.js"));
eval(read("apps/isopod/src/isoguide.js"));
const G = window.ARC.ISOGUIDE;
const spring = G.list.filter((e) => e.kind === "springtail"), isos = G.list.filter((e) => e.kind !== "springtail");
const LV = { dry: 0, medium: 1, humid: 2 };
const share = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);

// ---- isopods: springtails or a reason, every one checked against the fields ----
let bad = [];
for (const e of isos) {
  const m = G.mixes(e);
  if (!m.springtails.length && !/^None of the guide's springtail cultures/.test(m.reason)) bad.push(`${e.id}: no springtails and no reason`);
  for (const x of m.springtails) {
    const sp = G.byId(x.id), d = LV[sp.moist] - LV[e.moist];
    if (!sp || sp.kind !== "springtail" || d < 0 || d > 1 || share(e.t, sp.t) < 5) bad.push(`${e.id}: ${x.id} doesn't fit`);
    if (x.damp !== (d === 1 || e.spring === "caution") || !/^Shares \d+–\d+°F\. (Only on the damp side|Same moisture)\.$/.test(x.why)) bad.push(`${e.id}: ${x.id} damp/why wrong (${x.why})`);
  }
  // every culture that fits is listed
  const want = spring.filter((sp) => { const d = LV[sp.moist] - LV[e.moist]; return d >= 0 && d <= 1 && share(e.t, sp.t) >= 5; }).length;
  if (want !== m.springtails.length) bad.push(`${e.id}: ${m.springtails.length} listed, ${want} fit`);
  if (!m.notes.some((t) => /^Keep it in its own bin/.test(t))) bad.push(`${e.id}: no keep-separate note`);
  if ((e.temper === "molts") !== m.notes.some((t) => /may eat molting isopods/.test(t))) bad.push(`${e.id}: molt note`);
  if ((e.spring === "caution") !== m.notes.some((t) => /damp side of its bin/.test(t))) bad.push(`${e.id}: caution note`);
  if (!!e.morphOf !== m.notes.some((t) => t.startsWith(`Morphs of ${e.ofN} interbreed`))) bad.push(`${e.id}: morph note`);
  for (const f of m.fast) { const x = G.byId(f.id); if (!x || x.breed !== "Fast" || x.morphOf || x.kind === "springtail" || x.moist !== e.moist || share(x.t, e.t) < 5) bad.push(`${e.id}: fast ${f.id} wrong`); }
  if (e.breed === "Fast" && m.fast.length) bad.push(`${e.id}: a fast breeder lists fast breeders`);
  if (m.notes.some((t) => !/^[A-Z].*[.]$/.test(t))) bad.push(`${e.id}: a note isn't a sentence`);
  if (!m.rows.length || m.rows.some(([k]) => !/^[A-Z]/.test(k) || /\s[a-z]/.test(k))) bad.push(`${e.id}: rows`);
}
check(!bad.length, `every isopod entry: springtails that fit (or a reason) and notes from its fields${bad.length ? `: ${bad.slice(0, 6).join("; ")}` : ""}`);
check(isos.filter((e) => G.mixes(e).springtails.length).length >= isos.length * 0.8, "most isopods have a springtail culture listed");
// a morph mixes the same as its species, plus its morph line note
const dc = G.mixes(G.byId("laevis-dairy-cow")), lv = G.mixes(G.byId("porcellio-laevis"));
check(JSON.stringify(dc.springtails) === JSON.stringify(lv.springtails) && dc.notes.some((t) => /^Morphs of Porcellio Laevis interbreed/.test(t)) && lv.notes.some((t) => /^Its morphs interbreed/.test(t)), "a morph mixes as its species does, and says morph lines interbreed");
check(lv.notes.some((t) => /may eat molting/.test(t)) && lv.notes.some((t) => /^Other Porcellio species may hybridize/.test(t)), "Porcellio laevis: molt eater, same-genus note");
// a slow humid breeder lists the fast humid breeders that would outcompete it
const rd = G.mixes(G.byId("cubaris-rubber-ducky"));
check(G.byId("cubaris-rubber-ducky").breed === "Slow" && rd.fast.length >= 3 && rd.fast.every((f) => G.byId(f.id).breed === "Fast" && G.byId(f.id).moist === "humid"), `Rubber Ducky lists fast humid breeders (${rd.fast.map((f) => f.n).join(", ")})`);
// spring "caution" makes every listed culture damp-side only
const ca = isos.filter((e) => e.spring === "caution");
check(ca.length > 0 && ca.every((e) => G.mixes(e).springtails.every((x) => x.damp)), `spring "caution" (${ca.length}) lists cultures only for the damp side`);

// ---- springtail entries list the isopods they suit ----
bad = [];
for (const sp of spring) {
  const m = G.mixes(sp);
  if (!m.isopods.length && !m.reason) bad.push(`${sp.id}: none and no reason`);
  for (const x of m.isopods) { const e = G.byId(x.id), d = LV[sp.moist] - LV[e.moist]; if (e.kind === "springtail" || e.morphOf || d < 0 || d > 1 || share(e.t, sp.t) < 5) bad.push(`${sp.id}: ${x.id}`); }
  if (m.genera.reduce((n, [, c]) => n + c, 0) !== m.isopods.length) bad.push(`${sp.id}: genera don't add up`);
  if (m.springtails.length || m.fast.length) bad.push(`${sp.id}: lists springtails or fast breeders`);
  // the same answer both ways: a springtail lists an isopod exactly when that isopod lists it
  for (const e of isos.filter((x) => !x.morphOf)) if (G.mixes(e).springtails.some((x) => x.id === sp.id) !== m.isopods.some((x) => x.id === e.id)) bad.push(`${sp.id} vs ${e.id}`);
}
check(!bad.length && spring.every((sp) => G.mixes(sp).isopods.length > 5), `springtail entries list the isopods they suit, matching both ways${bad.length ? `: ${bad.slice(0, 6).join("; ")}` : ""}`);
check(G.mixes(null).springtails.length === 0, "no entry, nothing listed");

// ---- compare ----
const c = G.compare(G.byId("porcellio-scaber"), G.byId("cubaris-rubber-ducky"));
check(c.rows.map((r) => r.label).join() === "Difficulty,Moisture,Temp,Ventilation,Adult Size,Breeding Speed,Protein,Temperament,Springtails,Price", "compare: the ten rows in order");
const R = Object.fromEntries(c.rows.map((r) => [r.label, r]));
check(R.Difficulty.a === "Beginner" && R.Difficulty.b === "Advanced" && R.Difficulty.diff && R.Moisture.a === "Medium" && R.Moisture.b === "Humid" && R.Temp.a === "About 60–85°F" && R.Temp.b === "70–80°F" && R["Adult Size"].a === "0.7 in" && R.Price.a === "Under ~$20 (Varies)", "compare: values as the guide shows them");
check(R.Springtails.diff === false && R.Springtails.a === "Good Together" && c.overlapText === "Overlap 70–80°F", "compare: same rows unmarked; temperatures overlap 70–80°F");
const same = G.compare(G.byId("scaber-dalmatian"), G.byId("scaber-orange"));
check(same.rows.filter((r) => r.diff).map((r) => r.key).join() === "" && same.overlapText === "Overlap 60–85°F", "two morphs of one species with the same price: nothing differs");
// (every pair in the guide shares some °F, so the "No Overlap" case is two made-up ranges)
const cold = { ...G.byId("oniscus-asellus"), t: [55, 65] }, hot = G.byId("porcellio-nicklesi");
check(G.compare(cold, hot).overlap === null && G.compare(cold, hot).overlapText === "No Overlap" && G.compare(cold, hot).rows.find((r) => r.key === "t").diff, "ranges that don't meet say No Overlap");
const ws = G.compare(G.byId("porcellio-scaber"), G.byId("springtail-silver"));
check(ws.rows.find((r) => r.key === "pro").b === "Not Listed" && ws.rows.find((r) => r.key === "moist").b === "About Medium", "a springtail: isopod-only rows say Not Listed, About marks kept");
check(G.compare(null, G.byId("porcellio-scaber")) === null, "compare needs two entries");

// ---- recently viewed ----
const ids = G.list.slice(0, 12).map((e) => e.id);
ids.forEach((id) => G.remember(id)); G.remember(ids[3]); G.remember("no-such-entry");
const r = G.recent();
check(r.length === 10 && r[0] === ids[3] && r[1] === ids[11] && new Set(r).size === 10 && !r.includes("no-such-entry"), "recent: last 10, newest first, no repeats, only real entries");
check(JSON.parse(mem["leaflitter/guide.recent"])[0] === ids[3], "kept under leaflitter/guide.recent");
mem["leaflitter/guide.recent"] = "{oops"; check(G.recent().length === 0, "a broken store reads as empty");
done("test1304");
