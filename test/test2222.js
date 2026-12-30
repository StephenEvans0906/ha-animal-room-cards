// Leaflitter Available List (apps/isopod/src/isosell.js, from the Sales Log): every line with a count (numbered bins
// added up), starters ready from the live counts (each line keeps 20 or a starter's worth across its bins, test5972), the starter size and price from
// the line's last sale the first time and from the bins' `sell` after that; Copy As Text and the Square image are both free
// (free: a toast and the Pro sheet), drawn with Share Colony's display list; quarantined bins start off; nothing about
// buyers is on it. Prices typed are kept on the bins and round-trip a backup.
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot();
  const C = a.card, s = C._state, SELL = a.w.ARC.ISOSELL;
  for (const [sp, n] of [["Rubber Ducky #1", 60], ["Rubber Ducky #2", 45], ["Dairy Cow", 30], ["Zebra", 12], ["Orange Cream", "lots"]]) await C._script("isopod_add", { species: sp, count: String(n) });
  await C._script("isopod_log", { species: "Rubber Ducky #1", event: "Sold", quantity: "10", price: "60", buyer: "Sam Rivera" });
  await tick(100);
  const c = { parsed: C._model().parsed };
  const L = SELL.lines(C, c), by = (n) => L.find((x) => x.line === n);
  check(L.length === 3 && !by("Orange Cream"), `lines with a count only (${L.map((x) => x.line).join(", ")})`);
  // Rubber Ducky: 50 + 45 left; 10 ct and no price: a buyer's price never goes on the public list (Duet D7 #3); the line keeps 20 → (95 − 20) / 10 = 7 ready
  check(by("Rubber Ducky").n === 95 && by("Rubber Ducky").size === 10 && by("Rubber Ducky").price == null && by("Rubber Ducky").ready === 7, `Rubber Ducky: ${JSON.stringify({ n: by("Rubber Ducky").n, size: by("Rubber Ducky").size, price: by("Rubber Ducky").price, ready: by("Rubber Ducky").ready })}`);
  check(by("Dairy Cow").size === 10 && by("Dairy Cow").price == null && by("Dairy Cow").ready === 1, "Dairy Cow: default 10 ct, no price yet, 1 ready");
  check(by("Zebra").ready === 0, "Zebra (12) has none ready: it keeps its breeding group");
  // the sheet
  await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]'); await a.click("#isoavailopen");
  check(s.isoTool === "avail" && /Available List/.test(a.$("#isoavailt").textContent), "📣 Available List opens from the Sales Log");
  const pre = () => a.$("#isoavtext").textContent;
  check(/Available Now · Dec 24/.test(pre()) && /Rubber Ducky · 10 ct · Ask · 7 Ready/.test(pre()) && /Dairy Cow · 10 ct · Ask · 1 Ready/.test(pre()) && !/Zebra/.test(pre()), `text preview:\n${pre()}`);
  check(!/Sam/.test(pre()), "no buyer on the list");
  const zi = L.findIndex((x) => x.line === "Zebra"), di = L.findIndex((x) => x.line === "Dairy Cow");
  check(!a.$(`[data-avon="${zi}"]`).checked, "a line with none ready starts off");
  // a price for Dairy Cow, typed (the preview follows without a redraw)
  a.type(`[data-avprice="${di}"]`, "45");
  check(/Dairy Cow · 10 ct · \$45(\.00)? · 1 Ready/.test(pre()), "typing a price changes the preview");
  // Copy As Text: copied, and the prices kept on the bins
  let copied = ""; a.w.navigator.clipboard = { writeText: async (t) => { copied = t; } };
  await a.click("#av_copy", 400);
  check(/Rubber Ducky · 10 ct/.test(copied) && /Message me to order/.test(copied), "Copy As Text copies the list");
  check(/Copied The Available List \(2 Lines\) · Prices Kept For Next Time/.test(a.toast()), `toast: ${a.toast()}`);
  const bd = (n) => a.bins().find((b) => b.name === n).d;
  // (R6 finding 5: only what was typed is kept, on every bin of that line; a line nothing was typed for is left alone)
  check(bd("Dairy Cow").sell && bd("Dairy Cow").sell.price === 45 && bd("Dairy Cow").sell.size == null && !bd("Rubber Ducky #2").sell, `prices kept on the bins (\`sell\`), only what was typed (${JSON.stringify([bd("Dairy Cow").sell, bd("Rubber Ducky #2").sell])})`);
  check(a.w.IsoApp.backupDoc().lists.bins.some((x) => JSON.parse(x.description).sell), "and they're in the backup (the bins list)");
  // a bin in quarantine starts off
  const dc = a.lists().tanks.find((x) => x.summary === "Dairy Cow"), dd = JSON.parse(dc.description); dd.quarantine = { since: "2026-12-20", days: 30 };
  await C._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: dc.uid, description: JSON.stringify(dd) }); await tick(100);
  s.isoAvail = null; C._render(); await tick(50);
  check(!a.$(`[data-avon="${SELL.lines(C, { parsed: C._model().parsed }).findIndex((x) => x.line === "Dairy Cow")}"]`).checked && /In Quarantine/.test(a.$("#isotoolov").textContent), "a quarantined line starts off and says so");
  // the Square image: Pro in a test build (Preview Free off) → shared
  // (jsdom has no canvas: a stand-in that records what's drawn)
  const drawn = [];
  a.w.HTMLCanvasElement.prototype.getContext = () => new Proxy({ fillText: (t) => drawn.push(t), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true });
  a.w.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,iVBORw0KGgo=";
  await a.click("#av_img", 600);
  check(a.shared.some((x) => x.name && /share\/leaflitter-available-2026-12-24\.png/.test(x.name)) && /Shared Available List/.test(a.toast()), `Pro: the image is shared (${a.toast()})`);
  check(drawn.includes("Rubber Ducky") && drawn.includes("Available Now"), "the image draws the list");
  const list = SELL.availList(C, { parsed: C._model().parsed });
  check(list.w === 1080 && list.h === 1080 && list.ops.some((o) => o.s === "Rubber Ducky") && !list.ops.some((o) => /Sam/.test(o.s || "")), "a 1080 square, no buyer names");
  check(!!a.$("#isoavimg") && /^data:image\/svg\+xml/.test(a.$("#isoavimg").src), "a preview of the image");
  await a.back(); check(s.isoTool === "sales", "Back: the Sales Log");
  // free: the image is free too (only the colony limit is Pro)
  const f = await boot({ previewFree: true });
  await f.card._script("isopod_add", { species: "Rubber Ducky", count: "80" }); await tick(80);
  await f.click('[data-isotool="tools"]'); await f.click('#isotoolov [data-isotool="sales"]'); await f.click("#isoavailopen");
  check(!/\(Pro\)/.test(f.$("#av_img").textContent), "free: the image button has no Pro tag");
  f.w.HTMLCanvasElement.prototype.getContext = a.w.HTMLCanvasElement.prototype.getContext; f.w.HTMLCanvasElement.prototype.toDataURL = a.w.HTMLCanvasElement.prototype.toDataURL;
  await f.click("#av_img", 600);
  check(f.shared.some((x) => x.name && /available/.test(x.name)), `free: the image is shared (${f.toast()})`);
  // nothing counted: an empty state
  const e = await boot();
  await e.card._script("isopod_add", { species: "Lots", count: "lots" }); await tick(80);
  await e.click('[data-isotool="tools"]'); await e.click('#isotoolov [data-isotool="sales"]'); await e.click("#isoavailopen");
  check(/No Counts Yet/.test(e.$("#isotoolov").textContent), "no counts: it says how to get a list");
  done("test2222");
})().catch((e) => { console.error(e); process.exit(1); });
