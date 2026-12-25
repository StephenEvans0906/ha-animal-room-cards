// test1163: Plant Guide v2.1 (docs/launch/plant-guide-v2.md, "v2.1: Second Sources"): provenance on every entry, and every
// entry the v2.1 pass firmed has at least two care sources (Tropica, Flowgrow, Aquarium Co-Op; Wikipedia doesn't count),
// each listed with its URL in the sources doc. Stephen's plants keep two care sources, and Anubias Nangi links its own page.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const P = require("./plant-load.js")();
const SRC = global.window.PLANT_SRC;
const HOSTS = { tropica: "tropica.com", flowgrow: "www.flowgrow.de", coop: "www.aquariumcoop.com", wiki: "en.wikipedia.org", liveaquaria: "www.liveaquaria.com", aquasabi: "www.aquasabi.de", glaser: "www.aquariumglaser.de" };
const care = (p) => p.src.filter((k) => k !== "wiki").length;
// provenance on every entry
for (const p of P.list) {
  assert.ok(Array.isArray(p.src) && p.src.every((k) => SRC[k]), `src ${p.id}`);
  assert.strictEqual(p.checked, "2026-12", `checked ${p.id}`);
  assert.ok(Array.isArray(p.unc) && p.unc.every((k) => p[k] != null), `unc names fields it has ${p.id}`);
  if (care(p) < 2) assert.ok(p.approx, `one care source stays approximate ${p.id}`);
}
// the firmed list in the report
const rep = fs.readFileSync(path.join(__dirname, "../docs/launch/plant-guide-v2.md"), "utf8");
const sec = rep.split("## v2.1: Second Sources")[1];
assert.ok(sec, "v2.1 section in the report");
const list = (h) => { const m = sec.split(`### ${h}`)[1]; assert.ok(m, `### ${h}`); return [...m.split("\n### ")[0].matchAll(/`([a-z0-9-]+)`/g)].map((x) => x[1]); };
const firmed = list("Firmed In v2.1");
assert.ok(firmed.length >= 20, `20+ firmed (${firmed.length})`);
const doc = fs.readFileSync(path.join(__dirname, "../docs/launch/plant-guide-sources.md"), "utf8").split("\n");
for (const id of firmed) {
  const p = P.byId(id);
  assert.ok(p, `firmed id exists ${id}`);
  assert.ok(care(p) >= 2, `firmed ${id} has 2 care src keys (${p.src})`);
  const line = doc.find((x) => x.startsWith(`- ${id}:`));
  for (const k of p.src) assert.ok(line.includes(`https://${HOSTS[k]}/`), `${id} lists its ${k} page`);
  assert.strictEqual(/\(approximate\)/.test(line), p.approx, `${id}: the sources doc says approximate only when it is`);
}
// the latest still-approximate count in the report matches the data
const m = [...rep.matchAll(/### Still Approximate \((\d+)\)/g)].pop(); // (the latest pass's list)
assert.ok(m && +m[1] === P.list.filter((p) => p.approx).length, `still approximate count ${m && m[1]}`);
// Stephen's plants
for (const id of ["dwarf-sagittaria", "dwarf-hairgrass", "anubias-nana", "anubias-glabra", "java-fern"]) assert.ok(care(P.byId(id)) >= 2 && !P.byId(id).approx, `${id}: two care sources`);
for (const id of ["anubias-nana", "dwarf-sagittaria", "anubias-glabra"]) assert.ok(!P.byId(id).unc.includes("height"), `${id}: height firmed`);
const nangi = doc.find((x) => x.startsWith("- anubias-nangi:"));
assert.ok(nangi.includes("/aquaticplants/anubias-nangi") && !nangi.includes("anubias-gilletii"), "Nangi links its own Flowgrow page");
console.log(`test1163 ok (${firmed.length} plants firmed with a second source)`);
