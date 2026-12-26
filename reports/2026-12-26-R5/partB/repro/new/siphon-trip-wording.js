// R5 new POLISH: one Siphon trip, Leave Dec 28, Back Jan 4 (Back = first day home: away Dec 28 - Jan 3), as Today
// words it before, during and after. Run: REPO=<checkout> [TZ=...] node siphon-trip-wording.js
const path = require("path");
const { boot, seed } = require(path.join(__dirname, "../d3/lib-siphon.js"));
(async () => {
  const files = {};
  const h = await boot({ files, now: "2026-12-20T10:00:00" }); await seed(h);
  await h.w.ARC.AWAY.save(h.card(), "", { from: "2026-12-28", to: "2027-01-04", room: true }); await h.tick(80);
  console.log("save toast:            ", h.toast());
  const show = async (when, sel) => { const x = await boot({ files, now: when }); await x.todayText(); const el = x.R(sel); return el ? x.sq(el.textContent) : "(none)"; };
  console.log("Today Dec 20 (quiet):  ", await show("2026-12-20T10:00:00", ".awy.awysoon"));
  console.log("Today Jan 2 (away):    ", (await show("2027-01-02T10:00:00", ".awy.awynow")).slice(0, 60));
  console.log("Today Jan 4 (welcome): ", (await show("2027-01-04T10:00:00", ".awy.awyback")).slice(0, 80));
  const s = await h.w.SiphonSitter.create({ backend: { async read() { return null; }, async write() {} }, card: () => h.card(), toast() {}, problem() {} }).host.load();
  console.log("Pet Sitter Sheet dates:", s && s.from, "to", s && s.to, "(the sheet says Back is the first day home)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
