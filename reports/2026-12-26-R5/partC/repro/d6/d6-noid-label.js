// D6: a colony with no id (made before ids, or in Home Assistant's own to-do list). Its label says "No QR: open this colony
// once to give it one". Does opening it give it one?
//   REPO=<checkout> node d6-noid-label.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
(async () => {
  const t = await boot({ freeColonies: 50 });
  await seed(t, [["isopod_add", { species: "Zebra", count: "20" }, "2026-12-01"]]);
  const it = t.lists().tanks[0], d = P(it.description); delete d.id;
  await t.w.IsoApp.store.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: JSON.stringify(d) }]); t.w.IsoApp.local.notify(); await tick(80);
  for (let i = 1; i <= 3; i++) {
    if (t.$("#close")) await t.click("#close");
    await t.click('[data-open="Zebra"]', 120);
    await t.click("#binlabel", 150);
    const txt = (t.$("#isolblov") || { textContent: "" }).textContent.replace(/\s+/g, " ");
    console.log(`open #${i}: id=${JSON.stringify(P(t.lists().tanks[0].description).id)} · sheet: ${/No QR/.test(txt) ? "'No QR: open this colony once to give it one'" : "has a QR"}`);
    const x = t.$("#isolblov [aria-label^=Close], #isolblov button"); if (x) await t.click(x, 60);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
