// (R12 copy: the How Many check now reads the entry: 20 more is right while it is still Isopods "Starter Culture".)
// R11 part L: the Isopod Grove dashboard card (Home Assistant lists, test1201's mount) for the line rule's counted-purchase
// route (r11L-blockers.js 1d / 1f) and the R10 order route (1a), so the card and the app are compared on c1ebc77.
//   1. Purchase form (no online order): Dairy Cow, Isopods, "Starter Culture", 10 → count 50. Edit Entry: Category Supplies +
//      What "Cubaris" → then How Many 30 → the count?
//   2. Purchase form online order "Starter Culture" → Edit Entry Category Supplies + What Cubaris → 📦 Arrived.
// Run: REPO=<checkout> node r11L-dash.js   → out/r11L-dash.txt
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r11wL";
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const J = JSON.stringify, show = J;
async function dashMount() {
  const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
  const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {};
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const toasts = []; w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(200);
  const sr = c.shadowRoot, $ = (s) => sr.querySelector(s), $$ = (s) => [...sr.querySelectorAll(s)];
  const click = async (el, ms = 120) => { (typeof el === "string" ? $(el) : el).click(); await tick(ms); };
  const type = (el, v) => { el = typeof el === "string" ? $(el) : el; el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const it = (k, x, i) => ({ uid: `ha-${k}-${i}`, summary: x.summary, status: "needs_action", description: J(x.d) });
  const close = async () => { for (let i = 0; i < 4 && $("#close"); i++) await click("#close", 50); };
  return { w, c, store, lists: () => store.lists, $, $$, click, type, close, toast: () => toasts[toasts.length - 1] || "", toasts,
    seed: async (bins) => { store.lists.tanks = bins.map((x, i) => it("b", x, i)); store.lists.log = []; store.lists.deleted = []; local.notify(); await tick(150); } };
}
(async () => {
  const M = await dashMount();
  await M.seed([{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Cubaris Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }]);
  const cnt = () => P(M.lists().tanks.find((x) => x.summary === "Dairy Cow")).count;
  const buy = async (what, online) => {
    await M.close(); await M.click("#buyopen", 150);
    const sel = M.$("#bfor") || M.$("select"); if (M.$("#bfor")) M.type("#bfor", "Dairy Cow"); await tick(80);
    if (M.$("#bcat")) M.type("#bcat", "Isopods"); await tick(60);
    for (const [id, v] of [["#bwhat", what], ["#bqty", "10"], ["#bprice", "30"]]) if (M.$(id)) M.type(id, v);
    if (online) { const o = M.$("#iorder") || M.$("#border") || M.$$("input[type=checkbox]").find((x) => /order/i.test((x.closest("label") || {}).textContent || "")); if (o) { o.checked = true; o.dispatchEvent(new M.w.Event("change", { bubbles: true })); await tick(60); } }
    const save = M.$("#bsave") || M.$$("button").find((b) => /^Save/.test(b.textContent.trim()));
    await M.click(save, 400); return M.toast();
  };
  const editEntry = async (id, set) => {
    await M.close(); const tile = M.$$("[data-open]").find((x) => x.dataset.open === "Dairy Cow"); await M.click(tile, 150);
    const it = M.lists().log.find((y) => P(y).id === id);
    let b = M.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) { const more = M.$$("button").find((x) => /Full Log|All Entries|Show More/i.test(x.textContent)); if (more) { await M.click(more, 150); b = M.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid); } }
    if (!b) return "(no ✏️)";
    await M.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = M.$(`#le_${k}`); if (!el) return `(no box ${k})`; M.type(el, v); await tick(30); }
    await M.click("#lesave", 300); return M.toast();
  };
  say("== Dashboard: Purchase (not an order) Dairy Cow · Isopods · 'Starter Culture' · 10 · $30");
  say(`   Save → ${show(await buy("Starter Culture", false)).slice(0, 120)} · count ${cnt()}`);
  const e1 = M.lists().log.map(P).find((x) => x.event === "Bought");
  say(`   entry ${show({ what: e1 && e1.what, cat: e1 && e1.cat, fx: e1 && e1.fx })}`);
  if (e1) {
    say(`   Edit Entry Category Supplies + What Cubaris → ${show(await editEntry(e1.id, { cat: "Supplies", what: "Cubaris" })).slice(0, 120)} · count ${cnt()}`);
    const c1 = cnt();
    say(`   Edit Entry How Many 30 → ${show(await editEntry(e1.id, { qty: "30" })).slice(0, 140)} · count ${c1} → ${cnt()}  ${(() => { const e2 = M.lists().log.map(P).find((x) => x.id === e1.id) || {}; return cnt() > c1 && !(e2.what === "Starter Culture" && e2.cat === "Isopods") ? "✗ 20 more 'Cubaris' counted into Dairy Cow" : `ok (entry still ${show({ what: e2.what, cat: e2.cat })})`; })()}`);
  }
  await M.seed([{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }]);
  say("\n== Dashboard: Purchase online order 'Starter Culture' → Edit Entry Category Supplies + What Cubaris → 📦 Arrived");
  say(`   Save → ${show(await buy("Starter Culture", true)).slice(0, 120)} · count ${cnt()}`);
  const e2 = M.lists().log.map(P).find((x) => x.event === "Bought");
  say(`   entry ${show({ what: e2 && e2.what, cat: e2 && e2.cat, order: e2 && e2.order })}`);
  if (e2) {
    say(`   Edit Entry → ${show(await editEntry(e2.id, { cat: "Supplies", what: "Cubaris" })).slice(0, 140)}`);
    await M.close(); await M.click(M.$$("[data-open]").find((x) => x.dataset.open === "Dairy Cow"), 150);
    const it = M.lists().log.find((y) => P(y).id === e2.id), b = M.$$("[data-arrive]").find((el) => el.dataset.arrive === it.uid);
    if (b) { await M.click(b, 120); M.type("#oalive", "10"); await M.click("#oarrsave", 600); say(`   📦 Arrived → ${show(M.toast()).slice(0, 120)} · count ${cnt()} · order ${show(P(M.lists().log.find((y) => P(y).id === e2.id)))}`.slice(0, 400)); }
    else say("   (no 📦 Arrived button)");
  }
  const OUTD = path.join(__dirname, "..", process.env.OUTDIR || "out"); fs.mkdirSync(OUTD, { recursive: true });
  fs.writeFileSync(path.join(OUTD, process.env.OUTF || "r11L-dash.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
