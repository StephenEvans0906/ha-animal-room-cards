const { boot, rec, lg, tick, J, fakeIndexedDB, day } = require("./harness");
const IMG = (n) => `data:image/jpeg;base64,${Buffer.from("photo" + n).toString("base64")}`;
module.exports.combo = async function combo(opts = {}) {
  const long = opts.long ? "Quarantine And Hospital Tank Behind The Couch 20 Long" : "Combo";
  const tanks = [rec(long, { id: "tc", name: long, group: "Fish", wcDays: 7, quarantine: true, qDays: 28,
    livestock: [{ name: opts.long ? "Neon Tetra (Rio Negro Wild Caught Group)" : "Neon", count: 6 }, { name: "Otto", count: 2 }],
    doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }],
    plants2: [{ id: "p1", name: opts.long ? "Bucephalandra 'Wavy Green Brownie Ghost'" : "Java Fern", cells: ["fl", "ml"], tags: ["wood"] }, { id: "p2", name: "Salvinia", cells: [], tags: ["floating"] }, { id: "p3", name: "Amazon Sword", cells: ["bc"], tags: [], gone: day(5) }] }),
    rec("Other", { id: "to", name: "Other", group: "Fish", wcDays: 7, livestock: [] })];
  const nm = opts.long ? "Neon Tetra (Rio Negro Wild Caught Group)" : "Neon";
  const log = [
    lg("a1", "tc", "added", 10, { what: nm, count: 6 }), lg("a2", "tc", "added", 40, { what: "Otto", count: 2 }),
    lg("t1", "tc", "treat", 2, { what: opts.long ? "Paraguard Plus Extra Strength Formula" : "Paraguard", days: 5, amount: 5, unit: "mL" }),
    lg("w1", "tc", "test", 6, { p_no3: 5 }), lg("w2", "tc", "test", 4, { p_no3: 10 }), lg("w3", "tc", "test", 1, { p_no3: 20, p_nh3: 0.25 }),
    lg("d1", "tc", "dose", 3, { what: "Prime", amount: 2, unit: "mL" }),
    lg("tr1", "tc", "trim", 3, { what: "Java Fern", plantIds: ["p1"] }),
  ];
  const h = await boot({ tanks, log }, { setup: (w) => { w.indexedDB = fakeIndexedDB(); } });
  const PH = h.w.ARC.photos;
  const rid = (h.tank("tc").livestock[0].base || {}).rid;
  await PH.restore([{ key: "tank:tc", at: 1, data: IMG(1) }, { key: "plant:tc:p1", at: 2, data: IMG(2) }]);
  h.card._render(); await tick(60);
  h.PH = PH; h.IMG = IMG; h.tankName = long;
  return h;
};
if (require.main === module) (async () => {
  const h = await module.exports.combo({ long: process.argv[2] === "long" });
  const tile = [...h.R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === "u-tc");
  console.log("TILE:", tile.outerHTML.slice(0, 3000));
  await h.open(h.tankName);
  // row photo after open (rid known)
  const rk = h.R.querySelector('#ov .phbtn[data-photo^="row:tc:"]'); if (rk) { await h.PH.add(rk.dataset.photo, h.IMG(9)); h.card._render(); await tick(80); }
  require("fs").writeFileSync(__dirname + "/out/combo_popup.html", h.$("ov").outerHTML);
  console.log("POPUP TEXT:", h.$("ov").textContent.replace(/\s+/g, " ").slice(0, 4000));
  console.log("BUTTONS:", [...h.$("ov").querySelectorAll("button")].map((b) => (b.id || Object.keys(b.dataset).map((k) => k + "=" + b.dataset[k]).join(",")) + " [" + b.textContent.trim().slice(0, 40) + "]").join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
