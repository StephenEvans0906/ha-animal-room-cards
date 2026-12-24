// Isopod app (test953): the free-tier gate, in one place (IsoPro in isoapp.js, limit from app.config.json). Test builds
// are Pro; Preview Free and store builds keep the limit: a 4th active colony from Add Species, Purchase's New Bin, a Split
// into a new bin or an Unarchive is refused with a toast and nothing saved; archiving one frees a place.
const { boot, check, done, tick } = require("./iso-boot.js");
const addVia = async (a, name) => { await a.click("#addbtn", 60); a.type("#newname", name); await a.click("#addgo", 250); };
(async () => {
  const t = await boot();
  check(t.w.IsoPro.active === true, "test build: Pro for everyone");
  for (const n of ["A One", "B Two", "C Three", "D Four"]) await addVia(t, n);
  check(t.bins().length === 4, "test build: no limit");

  const a = await boot({ previewFree: true });
  check(a.w.IsoPro.active === false && a.w.IsoPro.limit === 3, "Preview Free: the free limit");
  for (const n of ["A One", "B Two", "C Three"]) await addVia(a, n);
  check(a.bins().length === 3, "three colonies fit");
  await addVia(a, "D Four");
  check(a.bins().length === 3 && /Free Version Keeps 3 Active Colonies/.test(a.toast()), "a 4th is refused and says why");
  // Purchase into a New Bin
  const ok = await a.card._buyNewBin({ what: "E Five", price: 10, qty: 10, note: "", date: "2026-12-24", seller: "", platform: "" });
  check(ok === false && a.bins().length === 3, "Purchase → New Bin refused at the limit");
  // a Split into a new bin, refused; into an existing bin, allowed
  const b0 = a.card._model().bins.find((x) => x.summary === "A One");
  const r = await a.card._split(b0, "5", "\u0001new", "F Six", "", "2026-12-24");
  check(r === false && a.bins().length === 3, "Split into a new bin refused at the limit");
  // archive one: a place opens, and unarchiving it while full is refused
  const openBin = async (name) => { Object.assign(a.card._state, { open: null, modal: null, tab: "colonies" }); a.card._render(); await tick(30); await a.click(a.$(`[data-open="${name}"]`), 60); };
  const arch = async (name) => { await openBin(name); await a.click("#archbtn", 40); if (a.$("#archbtn") && /Tap Again/.test(a.$("#archbtn").textContent)) await a.click("#archbtn", 250); };
  await arch("A One");
  check(a.bins().find((x) => x.name === "A One").d.archived === true, "archived one");
  a.card._state.open = null; a.card._render(); await tick(30);
  await addVia(a, "G Seven");
  check(a.bins().length === 4 && a.bins().filter((x) => !x.d.archived).length === 3, "with one archived, a new one fits");
  await openBin("A One");
  await a.click("#archbtn", 250);
  check(a.bins().find((x) => x.name === "A One").d.archived === true && /Free Version Keeps/.test(a.toast()), "Unarchive refused while full");
  // the Pro sheet: plans, limit used, and the test build's switch
  await a.tab("more"); await a.click('[data-app="pro"]');
  const sh = a.w.document.getElementById("sheetbody").textContent;
  check(/3 active colonies/.test(sh) && /\$39\.99/.test(sh) && /3 active colonies/.test(sh) && a.w.document.getElementById("pfree"), "Pro sheet: free limit, plans, Show Pro Again");
  a.w.document.getElementById("pfree").click(); await tick(60);
  check(a.w.IsoPro.active === true, "Show Pro Again unlocks the test build");

  const s = await boot({ test: false });
  check(s.w.IsoPro.active === false, "store build: the limit applies");
  done("test953");
})().catch((e) => { console.error(e); process.exit(1); });
