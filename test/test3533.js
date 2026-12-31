// test3533 (iPhone words, Leaflitter app): on an iPhone (Capacitor on iOS, an App Store build) every tab, every More row's
// screen or sheet and the Pro sheet name no Google Play, Play Store or Android; More From One More Tank Studio opens Siphon's
// App Store page and says so, and so does Corkbark (E3 #9). On Android, as before.
const { boot, tick, check, done } = require("./iso-boot.js");
const BAD = /Google|Play Store|\bPlay\b|Android/;
const listener = { remove() {} };
const store = () => ({ async getProducts() { return { products: [] }; }, async getPurchases() { return { purchases: [] }; }, async addListener() { return listener; } });
(async () => {
  const a = await boot({ test: false, proOnSale: true, store: store(), build: { store: "ios" }, setup: (w) => { w.Capacitor.getPlatform = () => "ios"; } });
  await tick(150);
  const all = () => `${a.sr().textContent} ${a.w.document.body.textContent}`;
  const found = (x) => { const i = x.search(BAD); return i < 0 ? "" : x.slice(Math.max(0, i - 80), i + 40); };
  for (const t of ["colonies", "log", "today", "money", "more"]) {
    if (!a.$(`.iso-nav [data-tab="${t}"]`)) continue;
    await a.tab(t); check(!BAD.test(all()), `iPhone: the ${t} tab names no Google / Play / Android ${found(all())}`);
  }
  await a.tab("more");
  const rows = a.$$("[data-app]").map((e) => e.dataset.app);
  check(rows.includes("pro") && rows.length >= 5, `More's rows: ${rows.join(", ")}`);
  for (const p of rows) {
    await a.tab("more"); const b = a.$(`[data-app="${p}"]`); if (!b) continue;
    await a.click(b, 200); check(!BAD.test(all()), `iPhone: More › ${p} names no Google / Play / Android ${found(all())}`);
    const x = a.w.document.getElementById("sheetx"); if (x) x.click(); await tick(40);
  }
  await a.tab("more");
  const n = a.opened.length;
  await a.click("#isosiphon");
  check(a.opened[n] === "https://apps.apple.com/app/id6851736963" && a.toast() === "Opening Siphon In The App Store…", `Siphon: its App Store page (${a.opened[n]}, ${a.toast()})`);
  await a.click("#isocorkbark");
  check(a.opened[n + 1] === "https://apps.apple.com/app/id6853262620" && a.toast() === "Opening Corkbark In The App Store…", `Corkbark: its App Store page (${a.opened[n + 1]}, ${a.toast()})`);

  // Android: as before
  const d = await boot({ test: false, proOnSale: true, store: store(), build: { store: "play" } });
  await tick(150); await d.tab("more");
  check(/, On Google Play/.test(d.$("#isosiphon").textContent), "Android: Siphon's row still says On Google Play");
  const m = d.opened.length; await d.click("#isosiphon");
  check(d.opened[m] === "https://play.google.com/store/apps/details?id=app.siphon.tanks" && d.toast() === "Opening Siphon On Google Play…", "Android: Siphon's Google Play page");
  await d.click("#isocorkbark");
  check(d.opened[m + 1] === "https://play.google.com/store/apps/details?id=app.onemoretank.reptiles" && d.toast() === "Opening Corkbark On Google Play…", "Android: Corkbark's Google Play page");
  done("test3533");
})().catch((e) => { console.log("FAIL", (e && e.stack) || e); process.exit(1); });
