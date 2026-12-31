// test5994 (leaftend2, Dec 30 2026): Add A Colony has a Rack Or Shelf box (the racks already used offered) and its counts
// come before the guide's match chips (they sat under the sticky Cancel / Add bar); the new colony keeps its rack. Set
// Racks And Shelves opens from the Colonies list and from Today's No Rack Set. Count Update reads "maybe 15" as Add does.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  await a.tab("colonies");
  await a.click("#addbtn", 80);
  const box = a.$("#newrack");
  check(box && box.getAttribute("list") === "newracks" && [...a.$$("#newracks option")].map((o) => o.value).join("|") === "Rack 2|Rack 10", "Add A Colony: Rack Or Shelf, the racks used offered");
  const order = ["newname", "newcount", "newsize", "newrack", "gsug"].map((id) => a.$$("#ov input, #ov #gsug, #ov select").findIndex((x) => x.id === id));
  check(order[1] > order[0] && order[1] < order[4] && order[3] < order[4], `the counts and the rack come before the guide's chips (${order.join(",")})`);
  a.type("#newname", "Rubber Ducky"); a.type("#newcount", "about 12"); a.type("#newrack", "Rack 10");
  await a.click("#addgo", 400);
  const rd = a.bin("Rubber Ducky");
  check(rd && rd.d.rack === "Rack 10", `saved with its rack (${rd && rd.d.rack})`);
  // Set Racks And Shelves from the Colonies list
  a.card._state.modal = null; a.card._render(); await tick(60);
  const lb = a.$(".iso-tracksb");
  check(lb && /Set Racks And Shelves/.test(lb.textContent), "the Colonies list has Set Racks And Shelves");
  await a.click(lb, 80);
  check(!!a.$("#tracksov") && a.$$("[data-trackin]").length === 5, "it opens the editor");
  await a.click("#trackscancel", 60);
  // Today's No Rack Set
  await a.tab("today");
  const nr = a.$$(".iso-tsh").find((h) => /No Rack Set/.test(h.textContent));
  check(nr && nr.querySelector("[data-tracksopen]"), "No Rack Set has Set Racks And Shelves");
  await a.click(nr.querySelector("[data-tracksopen]"), 80);
  check(!!a.$("#tracksov"), "it opens the editor from Today");
  await a.click("#trackscancel", 60);
  // Count Update reads loose words
  const L = a.w.IsopodLogic;
  check(["about 15", "maybe 15", "roughly 15", "approximately 15", "15ish"].every((v) => L.countParse(v).n === 15), "about / maybe / roughly / approximately / ish 15 read as 15");
  await a.open("Duck");
  a.card._state.isoDtab = "log"; a.card._state.ev = "Count Update"; a.card._render(); await tick(80);
  a.type("#ov #qty", "maybe 15");
  const go = a.$("#ov #logbtn") || a.$$("#ov button").find((b) => /^(✅ )?Log$|^Log It$|^Save$/.test(b.textContent.trim()));
  check(!!go, `the History form's Log button (${go && go.id})`);
  if (go) await a.click(go, 400);
  check(L.countParse(a.bin("Duck").d.count).n === 15 || a.bin("Duck").d.count === 15, `Count Update "maybe 15" saved (${JSON.stringify(a.bin("Duck").d.count)} · ${a.toast()})`);
  done("test5994");
})().catch((e) => { console.error(e); process.exit(1); });
