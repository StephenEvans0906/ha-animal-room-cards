// Leaflitter New Arrival Checklist, data (test1369): Purchase → New Bin is offered it (its Undo toast gets the second
// action), a split into a new bin and the sample colonies are not; the checklist lives on the bin record (`arrival`), so
// a backup file keeps it and a restore brings it back exactly, while an older backup without it restores fine and shows no
// card; the Isopod Grove card on the dashboard (no app layout) never shows it, and the app's dashboard snapshot is
// test510's (not touched here).
const B = require("./iso-boot.js");
const { check, done, tick } = B;
if (!B.SCRIPTS.includes("apps/isopod/src/isoarrive.js")) B.SCRIPTS.splice(B.SCRIPTS.indexOf("apps/isopod/src/isoguide.js") + 1, 0, "apps/isopod/src/isoarrive.js");
(async () => {
  const a = await B.boot();
  const arr = (x, n) => (x.bins().find((y) => y.name === n) || { d: {} }).d.arrival;
  const act2 = (x) => x.w.document.getElementById("toastact2");

  // samples: not new arrivals
  await a.w.IsoApp.samples(); await tick(250);
  check(a.bins().length >= 3 && a.bins().every((x) => !x.d.arrival), "sample colonies carry no checklist");

  // Purchase → New Bin
  const ok = await a.card._buyNewBin({ what: "Zebra", price: 25, qty: 10 }); await tick(150);
  check(ok && arr(a, "Zebra") && arr(a, "Zebra").st === "offer", "Purchase → New Bin marks the new bin");
  check(/^✅ Added Zebra/.test(a.toast()) && !act2(a).classList.contains("hidden") && act2(a).textContent === "Arrival Checklist" && a.w.document.getElementById("toastact").textContent === "Undo", `its toast keeps Undo and offers Arrival Checklist (${a.toast()})`);

  // a split into a new bin: not an arrival
  const src = a.card._items("todo.isopods").find((x) => x.summary === "Zebra");
  const b0 = { ...src, _d: JSON.parse(src.description) };
  await a.card._split(b0, "3", "\u0001new", "Zebra Two", "", ""); await tick(200);
  check(a.bins().some((x) => x.name === "Zebra Two") && !arr(a, "Zebra Two"), "a split into a new bin isn't offered it");

  // start and check two steps, then back up
  await a.click('[data-open="Zebra"]', 80);
  await a.click('[data-nac="start"]', 150);
  await a.click(a.$$("#nac .nacrow")[0], 150);
  await a.click(a.$$("#nac .nacrow")[2], 150);
  const want = JSON.stringify(arr(a, "Zebra"));
  check(JSON.parse(want).steps.filter((x) => x.done).length === 2, "two steps done before the backup");
  await a.click("#close", 60);
  await a.tab("more"); await a.click('[data-app="backup"]', 120);
  const f = a.shared.filter((x) => x.name && /^leaflitter-backup-/.test(x.name)).pop();
  const doc = JSON.parse(f.data);
  const inFile = doc.lists.bins.map((x) => JSON.parse(x.description)).find((d) => d.arrival);
  check(inFile && JSON.stringify(inFile.arrival) === want, "the backup file has the checklist on its bin");

  // restore into a fresh phone: the same checklist, drawn
  const b = await B.boot();
  await b.w.IsoApp.restore(f.data); await tick(40);
  b.w.document.getElementById("rgo").click(); await tick(300);
  check(JSON.stringify(arr(b, "Zebra")) === want, "restore brings it back exactly (round trip)");
  await b.click('[data-open="Zebra"]', 80);
  check(b.$$("#nac .nacrow[aria-checked=true]").length === 2 && b.$$("#nac .nacrow").length === JSON.parse(want).steps.length, "and draws it with its checks");
  await b.click("#close", 60);

  // an older backup (no arrival anywhere) restores fine and shows no card
  const old = JSON.parse(f.data);
  old.lists.bins = old.lists.bins.map((x) => { const d = JSON.parse(x.description); delete d.arrival; return { ...x, description: JSON.stringify(d) }; });
  const c = await B.boot();
  await c.w.IsoApp.restore(JSON.stringify(old)); await tick(40);
  c.w.document.getElementById("rgo").click(); await tick(300);
  check(c.bins().length === old.lists.bins.length && c.bins().every((x) => !x.d.arrival) && /Restored/.test(c.toast()), "an older backup without it restores fine");
  await c.click('[data-open="Zebra"]', 80);
  check(c.$(".modal") && !c.$("#nac"), "and its colonies show no checklist");

  // the dashboard: the card without the app layout never calls the guide hooks
  const card = a.card, G = a.w.ARC.ISOGUIDE;
  const was = card._config.layout; card._config.layout = undefined;
  check(card._ig() === null, "the dashboard card has no guide hooks, so no checklist");
  card._config.layout = was;
  check(typeof G.binHtml === "function" && G.__nac === true, "the app wraps the guide's popup hook once");
  done("test1369");
})().catch((e) => { console.log("FAIL -", e.stack || e); process.exit(1); });
