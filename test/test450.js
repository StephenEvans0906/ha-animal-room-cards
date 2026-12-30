// Plant Guide data: 300+ plants (v2, Dec 2026; 913 after the Dec 29 merge; test1160 checks the v2 fields), every field in its allowed set, Title Case names, °F and inches only, no name shared
// by two plants, a sources line for every plant.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const P = require("./plant-load.js")();
const L = P.list;
assert.ok(L.length >= 300, `300+ plants (${L.length})`);
const ids = new Set(), names = new Map();
const TYPES = ["stem", "rosette", "crypt", "sword", "epiphyte", "carpet", "moss", "floater", "bulb", "grass"];
const PLACE = ["foreground", "midground", "background", "epiphyte", "floating"];
const R = (r, lo, hi) => Array.isArray(r) && r.length === 2 && r.every((v) => typeof v === "number" && v >= lo && v <= hi) && r[0] <= r[1];
const titleOk = (s) => s.split(/\s+/).every((w) => !/^[a-z]/.test(w.replace(/^['(]/, "")) || /^(x|var\.|sp\.)$/.test(w));
for (const p of L) {
  assert.ok(/^[a-z0-9-]+$/.test(p.id) && !ids.has(p.id), `id ${p.id}`); ids.add(p.id);
  assert.ok(typeof p.n === "string" && p.n.trim() === p.n && titleOk(p.n), `Title Case name: ${p.n}`);
  assert.ok(typeof p.sci === "string" && p.sci, `sci ${p.id}`);
  assert.ok(Array.isArray(p.syn) && p.syn.every((x) => typeof x === "string" && x.trim()), `syn ${p.id}`);
  assert.ok(TYPES.includes(p.type), `type ${p.id}: ${p.type}`);
  assert.ok(Array.isArray(p.placement) && p.placement.length && p.placement.every((x) => PLACE.includes(x)), `placement ${p.id}`);
  assert.ok(["low", "medium", "high"].includes(p.light), `light ${p.id}`);
  assert.ok(["no", "helps", "needed"].includes(p.co2), `co2 ${p.id}`);
  assert.ok(["slow", "medium", "fast"].includes(p.growth), `growth ${p.id}`);
  assert.ok(["easy", "medium", "hard"].includes(p.difficulty), `difficulty ${p.id}`);
  assert.ok(R(p.t, 40, 95), `t in °F ${p.id}: ${p.t}`);
  assert.ok(R(p.ph, 4, 9.5), `ph ${p.id}`);
  assert.ok(R(p.height, 0, 120), `height in inches ${p.id}`);
  for (const k of ["propagation", "care", "note"]) assert.ok(typeof p[k] === "string", `${k} ${p.id}`);
  assert.ok(p.care.length > 10, `a care line ${p.id}`);
  assert.ok(typeof p.melt === "boolean" && typeof p.rhiz === "boolean", `flags ${p.id}`);
  assert.ok(Array.isArray(p.unc) && p.unc.every((k) => k in p), `unc names real fields ${p.id}`);
  // no metric anywhere a person reads it (not even in parentheses)
  for (const k of ["care", "note", "propagation", "n"]) assert.ok(!/\b\d+(\.\d+)?\s?(cm|mm|m|°C|L|liters?|litres?|ml|kg|g)\b|°C|centimet|millimet/i.test(p[k]), `no metric in ${p.id}.${k}: ${p[k]}`);
  // a name (main, other, scientific) belongs to one plant only, so a typed name never means two
  for (const nm of [p.n, ...p.syn]) { const k = P.norm(nm); if (names.has(k) && names.get(k) !== p.id) assert.fail(`${nm} names both ${names.get(k)} and ${p.id}`); names.set(k, p.id); }
}
// the kinds the job asked for are all there
for (const t of ["stem", "rosette", "crypt", "sword", "epiphyte", "carpet", "moss", "floater", "bulb", "grass"]) assert.ok(L.filter((p) => p.type === t).length >= 2, `some ${t} plants`);
for (const w of ["Anubias", "Bucephalandra", "Java Fern", "Rotala", "Ludwigia", "Alternanthera", "Staurogyne", "Vallisneria", "Sagittaria", "Cryptocoryne"]) assert.ok(L.some((p) => p.n.includes(w) || p.sci.includes(w)), `has ${w}`);
assert.ok(L.filter((p) => p.melt).length >= 10 && L.filter((p) => p.rhiz).length >= 8, "melt and rhizome flags set");
// every plant has a sources line
const src = fs.readFileSync(path.join(__dirname, "../docs/launch/plant-guide-sources.md"), "utf8");
for (const p of L) assert.ok(src.includes(`- ${p.id}:`), `sources line for ${p.id}`);
// the bundle and the app load it
{ const b = fs.readFileSync(path.join(__dirname, "../build/build.js"), "utf8"); assert.ok(b.includes('guide: { files: ["app/www/species-data.js", "app/www/plant-data.js"]') && b.includes('"app/www/plants.js"'), "bundled: rules in the bundle, data in the guide chunk"); }
assert.ok(/plant-data\.js[\s\S]*plants\.js/.test(fs.readFileSync(path.join(__dirname, "../app/www/index.html"), "utf8")), "the app loads it");
console.log("test450 ok");
