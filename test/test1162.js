// Plant Guide v2 care card: "Sources: Tropica, Flowgrow · Checked Dec 2026" under the care, a Goldfish, Cichlids row,
// a Rules row for restricted plants, and "Approximate" for entries with few agreeing sources. PlantData.sources and
// checkedLabel read the one source table.
const assert = require("assert");
const { boot, rec, tick, txt } = require("./plant-boot.js");
const P = require("./plant-load.js")();
const pl = (id, name, o = {}) => ({ id, name, cells: ["bc"], tags: [], upd: 1, ...o });
(async () => {
  // the helpers
  const ds = P.byId("dwarf-sagittaria");
  assert.deepStrictEqual(P.sources(ds).map((x) => x.key), ds.src);
  assert.ok(P.sources(ds).every((x) => x.n && x.url.startsWith("https://")));
  assert.strictEqual(P.checkedLabel(ds), "Dec 2026");
  assert.strictEqual(P.checkedLabel({ checked: "2026-13" }), ""); assert.deepStrictEqual(P.sources({ src: ["nope"] }), []);
  const legal = P.list.find((p) => p.legal), approx = P.list.find((p) => p.approx), tough = P.byId("anubias-nana");
  assert.ok(legal && approx && tough.tough === true, "fixtures in the data");
  const tank = rec("T", { id: "t", name: "T", livestock: [], plants2: [pl("a", "DS", { plant: "dwarf-sagittaria" }), pl("b", legal.n, { plant: legal.id }), pl("c", approx.n, { plant: approx.id }), pl("d", "Anubias Nana", { plant: "anubias-nana", tags: ["wood"] })] });
  const h = await boot({ tanks: [tank] });
  await h.open("T");
  const card = async (rid) => { h.qa("[data-plhist]").find((b) => b.dataset.plhist === rid).click(); await tick(); return txt(h.q(".plhist .pgcard")); };
  let c = await card("a");
  const names = P.sources(ds).map((x) => x.n).join(", ");
  assert.ok(c.includes(`Sources: ${names} · Checked Dec 2026`), c);
  assert.ok(/Goldfish, Cichlids(Usually Left Alone|Often Eaten Or Uprooted)/.test(c), c);
  c = await card("b"); assert.ok(c.includes(`Rules${legal.legal}`), `legal row: ${c}`);
  c = await card("c"); assert.ok(c.includes("Approximate: few sources agree"), c);
  c = await card("d"); assert.ok(c.includes("Goldfish, CichlidsUsually Left Alone"), c);
  assert.ok(!/°C|\bcm\b/.test(c), "US units");
  console.log("test1162 ok");
})().catch((e) => { console.error(e); process.exit(1); });
