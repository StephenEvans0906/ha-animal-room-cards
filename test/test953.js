// Isopod app (test953): the free-tier gate, in one place (IsoPro in isoapp.js, limit from app.config.json). Test builds
// are Pro; Preview Free and store builds keep the limit: a 6th active colony from Add Species, Purchase's New Bin, a Split
// into a new bin or an Unarchive is refused (a toast, and the Pro sheet opens saying why) and nothing saved; archiving one frees a place.
const { boot, check, done, tick } = require("./iso-boot.js");
const addVia = async (a, name) => { await a.click("#addbtn", 60); a.type("#newname", name); await a.click("#addgo", 250); };
(async () => {
  const t = await boot();
  check(t.w.IsoPro.active === true, "test build: Pro for everyone");
  for (const n of ["A One", "B Two", "C Three", "D Four"]) await addVia(t, n);
  check(t.bins().length === 4, "test build: no limit");

  const a = await boot({ previewFree: true });
  check(a.w.IsoPro.active === false && a.w.IsoPro.limit === 5, "Preview Free: the free limit (5, app.config.json)");
  for (const n of ["A One", "B Two", "C Three", "H Eight", "I Nine"]) await addVia(a, n);
  check(a.bins().length === 5, "five colonies fit");
  await addVia(a, "D Four");
  const sb = () => a.w.document.getElementById("sheetbody").textContent, shown = () => !a.w.document.getElementById("appsheet").classList.contains("hidden");
  check(a.bins().length === 5 && /Free Version Keeps 5 Active Colonies/.test(a.toast()), "a 6th is refused and says why");
  check(shown() && /Free Version Keeps 5 Active Colonies: Archive One, Or Get Pro/.test(sb()) && /\$19\.99/.test(sb()), `the refusal opens the Pro sheet, saying why (${sb().slice(0, 120)})`);
  a.w.document.getElementById("sheetx").click(); await tick(30); a.card._state.modal = null; a.card._render(); await tick(30);
  // Purchase into a New Bin
  const ok = await a.card._buyNewBin({ what: "E Five", price: 10, qty: 10, note: "", date: "2026-12-24", seller: "", platform: "" });
  check(ok === false && a.bins().length === 5, "Purchase → New Bin refused at the limit");
  // a Split into a new bin, refused; into an existing bin, allowed
  const b0 = a.card._model().bins.find((x) => x.summary === "A One");
  const r = await a.card._split(b0, "5", "\u0001new", "F Six", "", "2026-12-24");
  check(r === false && a.bins().length === 5, "Split into a new bin refused at the limit");
  // archive one: a place opens, and unarchiving it while full is refused
  const openBin = async (name) => { Object.assign(a.card._state, { open: null, modal: null, tab: "colonies" }); a.card._render(); await tick(30); await a.click(a.$(`[data-open="${name}"]`), 60); };
  const arch = async (name) => { await openBin(name); await a.click("#archbtn", 40); if (a.$("#archbtn") && /Tap Again/.test(a.$("#archbtn").textContent)) await a.click("#archbtn", 250); };
  await arch("A One");
  check(a.bins().find((x) => x.name === "A One").d.archived === true, "archived one");
  a.card._state.open = null; a.card._render(); await tick(30);
  await addVia(a, "G Seven");
  check(a.bins().length === 6 && a.bins().filter((x) => !x.d.archived).length === 5, "with one archived, a new one fits");
  await openBin("A One");
  await a.click("#archbtn", 250);
  check(a.bins().find((x) => x.name === "A One").d.archived === true && /Free Version Keeps/.test(a.toast()), "Unarchive refused while full");
  // the Pro sheet: plans, limit used, and the test build's switch
  await a.tab("more"); await a.click('[data-app="pro"]');
  const sh = a.w.document.getElementById("sheetbody").textContent;
  check(/5 active colonies/.test(sh) && /\$19\.99/.test(sh) && /Claims and Holds on your sales, Shipping Charged and Postage Paid/.test(sh) && a.w.document.getElementById("pfree"), "Pro sheet: free limit, what Pro adds (Jan 1 2027: was Claims, Holds and Paid), plans, Show Pro Again");
  a.w.document.getElementById("pfree").click(); await tick(60);
  check(a.w.IsoPro.active === true, "Show Pro Again unlocks the test build");

  const s = await boot({ test: false });
  check(s.w.IsoPro.active === false, "store build: the limit applies");
  done("test953");
})().catch((e) => { console.error(e); process.exit(1); });
