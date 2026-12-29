// Plant Guide v2 data (Dec 2026): 300+ plants, every entry the right shape, sane ranges in °F and inches, no id or name
// shared by two plants, ids from the first guide all still there (tanks link by id), and provenance on every entry:
// src keys from the one source table (window.PLANT_SRC), checked "2026-12", approx, tough; full URLs in the sources doc.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const P = require("./plant-load.js")();
const L = P.list, SRC = global.window.PLANT_SRC;
assert.ok(L.length >= 300, `300+ plants (${L.length})`);
// the source table: reachable care sites only, each with a name and an https URL
assert.ok(SRC && typeof SRC === "object", "PLANT_SRC table");
const HOSTS = { tropica: "tropica.com", flowgrow: "www.flowgrow.de", coop: "www.aquariumcoop.com", wiki: "en.wikipedia.org", liveaquaria: "www.liveaquaria.com", aquasabi: "www.aquasabi.de", glaser: "www.aquariumglaser.de", buceplant: "www.buceplant.com" }; // (v2.2 added liveaquaria, aquasabi and glaser; the Dec 29 sweep buceplant)
for (const [k, v] of Object.entries(SRC)) {
  assert.ok(HOSTS[k], `known source key ${k}`);
  assert.ok(typeof v.n === "string" && v.n && new URL(v.url).host === HOSTS[k] && v.url.startsWith("https://"), `source ${k}`);
}
const R = (r, lo, hi) => Array.isArray(r) && r.length === 2 && r.every((v) => typeof v === "number" && v >= lo && v <= hi) && r[0] <= r[1];
const ids = new Set(), names = new Map(), noSrc = [];
const V1 = fs.readFileSync(path.join(__dirname, "plant-ids-v1.txt"), "utf8").split("\n").filter(Boolean);
for (const p of L) {
  assert.ok(/^[a-z0-9-]+$/.test(p.id) && !ids.has(p.id), `id ${p.id}`); ids.add(p.id);
  assert.ok(R(p.t, 50, 90) && p.t[1] - p.t[0] >= 4, `t °F sane ${p.id}: ${p.t}`);
  assert.ok(R(p.ph, 4.5, 9) && p.ph[1] - p.ph[0] >= 0.5, `ph sane ${p.id}: ${p.ph}`);
  assert.ok(R(p.height, 0.1, 80), `height in inches ${p.id}: ${p.height}`);
  if (p.type === "carpet") assert.ok(p.height[1] <= 6, `a carpet stays low ${p.id}`);
  if (p.type === "floater") assert.ok(p.placement.includes("floating"), `a floater floats ${p.id}`);
  if (p.rhiz) assert.ok(/wood|rock|stone|decor/i.test(p.care) && /bury|buried/i.test(p.care + " " + p.note), `rhizome: attach, don't bury ${p.id}: ${p.care}`);
  // provenance
  assert.ok(Array.isArray(p.src) && p.src.every((k) => SRC[k]) && new Set(p.src).size === p.src.length, `src keys ${p.id}: ${p.src}`);
  // no reachable page at all: only a plant kept from the first guide (its id is linked), and it says it's approximate
  if (!p.src.length) { assert.ok(p.approx && V1.includes(p.id), `no source: approximate first-guide plant only ${p.id}`); noSrc.push(p.id); }
  assert.strictEqual(p.checked, "2026-12", `checked ${p.id}`);
  assert.strictEqual(typeof p.approx, "boolean", `approx ${p.id}`);
  if (p.src.filter((k) => k !== "wiki").length < 2) assert.ok(p.approx, `one care source: approximate ${p.id}`);
  assert.strictEqual(typeof p.tough, "boolean", `tough ${p.id}`);
  if ("legal" in p) assert.ok(typeof p.legal === "string" && /^[A-Z]/.test(p.legal) && /\.$/.test(p.legal), `legal is a sentence ${p.id}`);
  assert.ok(!("urls" in p), `URLs live in the sources doc, not the app data ${p.id}`);
  for (const k of ["care", "note", "propagation", "legal"]) if (p[k]) assert.ok(!/—/.test(p[k]) && !/\b\d+(\.\d+)?\s?(cm|mm|°C|L)\b|°C/.test(p[k]), `no em dash or metric ${p.id}.${k}`);
  for (const nm of [p.n, ...p.syn, p.sci]) { const k = P.norm(nm); if (names.has(k) && names.get(k) !== p.id) assert.fail(`${nm} names both ${names.get(k)} and ${p.id}`); names.set(k, p.id); }
}
// ids are stable: every id of the first guide (Dec 23 2026) is still there
assert.ok(noSrc.length <= 5, `few plants without a source (${noSrc})`);
assert.strictEqual(V1.length, 167, "the first guide's 167 ids");
for (const id of V1) assert.ok(ids.has(id), `id kept: ${id}`);
// every kind is there in numbers
for (const [t, n] of [["stem", 60], ["crypt", 20], ["sword", 10], ["epiphyte", 30], ["moss", 12], ["floater", 10], ["carpet", 8], ["grass", 10], ["bulb", 8]]) assert.ok(L.filter((p) => p.type === t).length >= n, `${n}+ ${t}`);
assert.ok(L.some((p) => p.legal) && L.filter((p) => p.tough).length >= 30, "legal notes and tough plants marked");
// the sources doc lists every plant with its URLs
const doc = fs.readFileSync(path.join(__dirname, "../docs/launch/plant-guide-sources.md"), "utf8");
for (const p of L) {
  const line = doc.split("\n").find((x) => x.startsWith(`- ${p.id}:`));
  assert.ok(line, `sources line for ${p.id}`);
  if (!p.src.length) assert.ok(/no reachable source/i.test(line), `${p.id} says no reachable source`);
  for (const k of p.src) assert.ok(line.includes(`https://${HOSTS[k]}/`), `${p.id} lists a ${k} URL`);
}
assert.ok(fs.existsSync(path.join(__dirname, "../docs/launch/plant-guide-v2.md")), "report doc");
console.log("test1160 ok");
