// Leaflitter careless-user round 2 fixes (breeder tools):
// 1. a double tap on a tool's Save (or the list's 💧) doesn't fall through onto the colony behind
// 2. splitting a springtail culture, and Add Several Bins with Kind Springtails, make springtail cultures
// 3. Undo of a sell-out with Archive leaves the colony tended, as it was
// 4. Add Several Bins' rough count must be a number (whole, up to 100,000)
// 5. the Sales Log counts sales only as Sold (trades and gifts on their own line); All Time rows of another year say it
// 6. the Due box doesn't count problems (they have their own box); a free sale says Free
const { boot, tick, check, done } = require("./iso-boot");
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
(async () => {
  // 1. fall-through (guards on, as on a phone)
  const a = await boot({ guards: true });
  for (const n of ["Alpha", "Bravo", "Charlie", "Delta"]) await run(a, "isopod_add", { species: n, count: "20" });
  await tick(200);
  a.w.ARC.ISOBREED.open(a.card, "cull"); await tick(60);
  a.type("#cu_qty", "2");
  a.$("#cu_go").click(); await tick(5);
  await tick(200); // the sheet closed under the finger (200 ms: the kit's draw takes longer in jsdom, and the guard is 600 ms)
  const tile = a.$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile"); tile.click(); await tick(100);
  check(!a.card._state.open, "a second tap right after Save doesn't open the colony behind");
  await tick(700); a.$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile").click(); await tick(100);
  check(!!a.card._state.open, "a tap a moment later opens it");
  await a.back(); await tick(700);
  a.card._state.isoView = "list"; a.card._render(); await tick(40);
  for (const n of ["Alpha", "Bravo"]) await run(a, "isopod_log", { species: n, event: "Misted & Fed", date: "2026-12-10" });
  await tick(200);
  const drop = a.$(".iso-group [data-tend]"); const nm = drop.dataset.tend; drop.click(); await tick(300);
  const row = a.$$(`.iso-group [data-open]`).find((x) => x.dataset.open === nm); row.click(); await tick(100);
  check(!a.card._state.open, "the list's 💧 double tap doesn't open the row under it");

  // 2. springtails
  const s = await boot();
  s.card._state.modal = "add"; s.card._render(); await tick(40);
  s.type("#newkind", "springtail"); s.type("#newname", "White Springs"); await s.click("#addgo", 400);
  const src = s.bins().find((b) => b.name === "White Springs");
  check(src && src.d.kind === "springtail", "a springtail culture to start from");
  s.w.ARC.ISOBREED.open(s.card, "split"); await tick(60);
  s.type("#sp_n", "1"); s.type("#sp_each", "1"); await s.click("#sp_go", 600);
  const kid = s.bins().find((b) => b.name === "White Springs #2");
  check(kid && kid.d.kind === "springtail" && JSON.stringify(kid.d.care) === JSON.stringify(src.d.care), "a split of a culture is a culture, with its care card");
  s.w.ARC.ISOBREED.open(s.card, "bulk"); await tick(60);
  s.type("#bk_kind", "springtail"); s.type("#bk_sp", "Pink Springs"); s.type("#bk_n", "2"); await s.click("#bk_go", 500);
  const pk = s.bins().filter((b) => /^Pink Springs #/.test(b.name));
  check(pk.length === 2 && pk.every((b) => b.d.kind === "springtail" && b.d.care), "Add Several Bins with Kind Springtails makes cultures");

  // 3. Undo of a sell-out with Archive: still tended
  const u = await boot();
  await run(u, "isopod_add", { species: "Zebra", count: "10" }); await run(u, "isopod_log", { species: "Zebra", event: "Misted & Fed" }); await tick(200);
  u.w.ARC.ISOBREED.open(u.card, "cull"); await tick(60);
  await u.click("#cu_all"); await u.click("#cu_go", 500);
  check(u.bins()[0].d.archived === true, "sold out and archived");
  u.w.document.getElementById("toastact").click(); await tick(800);
  check(!u.bins()[0].d.archived && u.bins()[0].status === "completed" && u.bins()[0].d.count == 10, `Undo: unarchived, count 10, still tended (${u.bins()[0].status})`);

  // 4. rough counts
  u.w.ARC.ISOBREED.open(u.card, "bulk"); await tick(60);
  u.type("#bk_sp", "Orange"); u.type("#bk_n", "2");
  for (const bad of ["abc", "12.7", "999999999999", "1e9"]) { u.type("#bk_c", bad); await u.click("#bk_go", 80); check(/Whole Number From 0 To 100,000/.test(u.toast()) && u.bins().length === 1, `rough count "${bad}" refused`); }
  u.type("#bk_c", "20-30"); await u.click("#bk_go", 400);
  check(u.bins().length === 3, "a range is fine");

  // 5. Sales Log
  const m = await boot();
  await run(m, "isopod_add", { species: "Powder Blue", count: "100" });
  await run(m, "isopod_log", { species: "Powder Blue", event: "Sold", quantity: "10", price: "30", buyer: "Ann", cat: "Isopods", date: "2025-12-31" });
  await run(m, "isopod_log", { species: "Powder Blue", event: "Sold", quantity: "5", price: "15", buyer: "Ben", cat: "Isopods" });
  await run(m, "isopod_log", { species: "Powder Blue", event: "Traded", quantity: "30", buyer: "Cal", cat: "Isopods", note: "Gave Away" });
  await tick(200);
  m.w.ARC.ISOBREED.open(m.card, "sales"); await tick(60);
  let t = m.$("#isotoolov").textContent;
  check(/1\s*Sale\b/.test(t) && /5\s*Sold/.test(t) && /Also 1 Trade Or Gift \(30 Isopods\)/.test(t), `2026: sales only as Sold, the gift on its own line`);
  await m.click('[data-isosyr="all"]'); t = m.$("#isotoolov").textContent;
  check(/2\s*Sales/.test(t) && /15\s*Sold/.test(t) && /Dec 31, 2025/.test(t), "All Time: both sales, the older one with its year");
  check(/Powder Blue\s*15 Sold/.test(t) || !/Best Sellers/.test(t), "Best Sellers counts sales only");

  // 6. Due without problems; a free sale
  const d = await boot();
  for (const n of ["A1", "A2", "A3", "A4"]) await run(d, "isopod_add", { species: n, count: "10" });
  for (const n of ["A1", "A2", "A3", "A4"]) await run(d, "isopod_log", { species: n, event: "Misted & Fed" });
  await run(d, "isopod_log", { species: "A1", event: "Mold / Mites", note: "Mites" }); await tick(200);
  const boxes = d.$$(".iso-stats > div, .k-stats > .k-stat").map((x) => [...x.children].map((y) => y.textContent).join(" "));
  check(boxes.includes("0 Due") && boxes.includes("1 Problem"), `Due leaves problems to their box (${boxes.join(" | ")})`);
  d.w.ARC.ISOBREED.open(d.card, "cull"); await tick(60);
  d.type("#cu_qty", "2"); d.type("#cu_price", "0"); await d.click("#cu_go", 500);
  // (R6 finding 39: a $0 sale stays a Sold of $0 (Free), as the Sale form saves it, so Money and the Buyer Book agree)
  check(/Sold 2 A1 · \$0 \(Free\)/.test(d.toast()), `a $0 sale is logged as a free sale (${d.toast()})`);
  d.w.ARC.ISOBREED.open(d.card, "sales"); await tick(60);
  check(/Free/.test(d.$("#isotoolov").textContent) && !/No Price/.test(d.$("#isotoolov").textContent), `and the Sales Log lists it as Free, not as No Price (${d.$("#isotoolov").textContent.replace(/\s+/g, " ").slice(0, 300)})`);
  done("test1043");
})().catch((e) => { console.error(e); process.exit(1); });
