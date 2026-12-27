// test3200 (D9 #28, Corkbark half): what the dashboard card keeps is shown in the app: Details lists Enclosure Type / Size,
// Day / Night Temps, Humidity, Lineage and Paid as typed, Search finds them, the Animals CSV has them, and the Pet Sitter
// Sheet prints the keeper's humidity ("55-65%" reads as 55–65%), never the care guide's numbers over it.
const assert = require("assert");
const { bootOld, act, sleep } = require("./corkbark-d9-rig.js");
(async () => {
  const T = await bootOld();
  await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: "loki" }); await act(T, "atab", { t: "details" });
  const det = T.$("main").textContent.replace(/\s+/g, " ");
  for (const s of ["Day Temps88-90°F warm hide", "Night Temps75-78°F", "Humidity55-65%", "LineageNERD x local", "Paid$150"]) assert.ok(det.includes(s), `${s} in ${det.slice(0, 800)}`);
  await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: "kyle" }); await act(T, "atab", { t: "details" });
  const dk = T.$("main").textContent.replace(/\s+/g, " ");
  assert.ok(dk.includes("Enclosure TypeScreen") && dk.includes("Enclosure Size48x24x48 in"), dk.slice(0, 600));
  assert.deepStrictEqual(Array.from(T.R.searchResults("warm hide").animals, (a) => a.name), ["Loki"]);
  const csv = T.R.csvOf("animals");
  assert.ok(/Day Temps,Night Temps,Humidity,Lineage,Enclosure Type,Enclosure Size/.test(csv) && /88-90°F warm hide,75-78°F,55-65%,NERD x local/.test(csv));
  // the Pet Sitter Sheet's item for Loki: the keeper's targets (read from the typed text), no guide humidity
  const CS = T.w.CorkbarkSitter, loki = T.R.model.animals.find((a) => a.name === "Loki");
  const it = CS.item(loki, { settings: {}, guide: { byId: () => ({ n: "Ball Pythons", rh: [70, 80], day: [80, 85] }), bySpecies: () => null }, freezerName: () => "" });
  assert.deepStrictEqual(Array.from(it.rh), [55, 65], "the keeper's humidity");
  assert.ok(!it.guide.some((g) => /Humidity/.test(g)), it.guide.join(" | "));
  // words that don't read as a range are printed as typed
  const it2 = CS.item({ ...loki, tgt: {}, humidity: "keep it damp" }, { settings: {}, guide: null, freezerName: () => "" });
  assert.ok(it2.checks.includes("Humidity: keep it damp"), it2.checks.join(" | "));
  console.log("test3200 ok: the dashboard card's fields show in Corkbark's Details, Search, CSV and Pet Sitter Sheet");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
