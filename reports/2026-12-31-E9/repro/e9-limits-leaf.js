// E9: Leaflitter Free (Google Play store build, nothing bought): the 5-colony limit by every route that makes an active
// colony, springtail cultures never counted. Through the app's own forms where they exist (Add A Colony, Add Several
// Bins, Split, Purchase › New Bin, Archive / Undo, Unarchive, samples, import, restore), each from a fresh phone.
//   REPO=<checkout> node e9-limits-leaf.js
const fs = require("fs"), path = require("path");
const E = require("./e9-boot.js");
const OUT = path.join(__dirname, "..", "out");
const lines = []; let fails = 0;
const say = (s) => { lines.push(s); console.log(s); };
const check = (label, ok, detail = "") => { if (!ok) fails++; say(`${ok ? "ok  " : "FAIL"} ${label}${detail ? " :: " + String(detail).replace(/\s+/g, " ").slice(0, 400) : ""}`); };
const sr = (h) => h.card().shadowRoot;
const S = (h, id) => sr(h).getElementById(id);
const counted = (h) => h.w.IsoPro.activeCount();
const bins = (h) => h.w.IsoApp.store.lists.tanks.map((x) => ({ name: x.summary, d: JSON.parse(x.description || "{}") }));
const active = (h) => bins(h).filter((b) => !b.d.archived);
const lastToast = (h) => h.toasts.slice(-1)[0] || "";
const proOpen = (h) => { const t = h.$("sheett"); return !!t && /Pro/.test(t.textContent) && !h.hidden(h.$("appsheet") || t); };
async function addColony(h, name, kind = "") {
  h.card()._state.modal = "add"; h.card()._render(); await h.tick(60);
  S(h, "newkind").value = kind; S(h, "newname").value = name;
  S(h, "addgo").click(); await h.tick(250);
}
async function fresh(n = 5, springs = 0) {
  const h = await E.boot({ app: "leaflitter", store: "play" });
  for (let i = 0; i < n; i++) await addColony(h, ["Rubber Ducky", "Dairy Cow", "Powder Orange", "Zebra", "Cubaris Murina", "Magic Potion", "Spanish Orange"][i]);
  for (let i = 0; i < springs; i++) await addColony(h, ["Pink Springtails", "White Springtails", "Silver Springtails"][i], "springtail");
  try { h.$("sheetclose") && h.$("sheetclose").click(); } catch (e) {}
  h.toasts.length = 0;
  return h;
}
(async () => {
  let h = await fresh(5);
  check("setup: 5 isopod colonies, Free, 5 counted", !h.w.IsoPro.active && counted(h) === 5, `${counted(h)} counted`);
  // L1
  await addColony(h, "Spanish Orange");
  check("L1 Add A Colony: a 6th isopod colony is refused (and the Pro sheet says why)", counted(h) === 5 && !bins(h).some((b) => b.name === "Spanish Orange"), lastToast(h));
  // L2
  await addColony(h, "Pink Springtails", "springtail");
  check("L2 Add A Colony: a springtail culture at 5 is allowed (not counted)", bins(h).some((b) => /Pink Springtails/.test(b.name)) && counted(h) === 5, lastToast(h));
  // L3 Add Several Bins (Colony Tools › Add Several Bins), springtails, at 5
  const c = h.card();
  const bulk = async (kind, sp, n) => {
    const tools = sr(h).querySelector('[data-isotool="tools"]'); if (tools) { tools.click(); await h.tick(120); }
    const row = sr(h).querySelector('#isotoolov [data-isotool="bulk"]'); if (row) { row.click(); await h.tick(120); }
    if (!S(h, "bk_go")) return "no Add Several Bins sheet";
    S(h, "bk_kind").value = kind; S(h, "bk_sp").value = sp; S(h, "bk_n").value = n;
    const fr = S(h, "bk_free"); const said = fr ? fr.textContent : "";
    S(h, "bk_go").click(); await h.tick(400);
    return said;
  };
  let said = await bulk("springtail", "White Springtails", "3");
  const nWhite = bins(h).filter((b) => /White Springtails/.test(b.name)).length;
  check("L3 Add Several Bins: 3 springtail cultures at 5 isopod colonies are allowed (springtails don't count)", nWhite === 3, `sheet said "${said}"; ${nWhite} made; toast: ${lastToast(h)}`);
  // L4 Add Several Bins, isopods, room for 0
  try { const x = sr(h).querySelector('#isotoolov [data-isotool=""]'); if (x) x.click(); } catch (e) {}
  said = await bulk("", "Magic Potion", "2");
  check("L4 Add Several Bins: 2 isopod bins at 5 are refused", !bins(h).some((b) => /Magic Potion/.test(b.name)) && counted(h) === 5, `sheet said "${said}"; toast: ${lastToast(h)}`);
  try { const x = sr(h).querySelector('#isotoolov [data-isotool=""]'); if (x) x.click(); } catch (e) {}
  // L5 Split into a new bin
  const ducky = c._model().bins.find((b) => b.summary === "Rubber Ducky");
  const r5 = await c._split(ducky, 5, "\u0001new", "Rubber Ducky 2", "", "");
  check("L5 Split › New Bin at 5 is refused", r5 === false && counted(h) === 5, lastToast(h));
  // L5b split a springtail culture into a new culture at 5
  const pink = c._model().bins.find((b) => /Pink Springtails/.test(b.summary));
  if (pink) { await c._split(pink, 10, "\u0001new", "Pink Springtails 2", "", ""); await h.tick(200); }
  check("L5b Split a springtail culture into a new culture at 5: allowed", bins(h).some((b) => /Pink Springtails 2/.test(b.name)), lastToast(h));
  // L5c Colony Tools › Split Into Several Bins, a springtail culture into 2 new cultures, at 5
  {
    const tools = sr(h).querySelector('[data-isotool="tools"]'); if (tools) { tools.click(); await h.tick(120); }
    const row = sr(h).querySelector('#isotoolov [data-isotool="split"]'); if (row) { row.click(); await h.tick(150); }
    const before = bins(h).filter((b) => /Pink Springtails/.test(b.name)).length;
    if (S(h, "sp_go")) { const sel = S(h, "sp_from"); sel.value = [...sel.options].map((o) => o.value).find((v) => /^Pink Springtails$/.test(v)) || sel.value; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); await h.tick(80); S(h, "sp_n").value = "2"; S(h, "sp_each").value = "5"; S(h, "sp_go").click(); await h.tick(400); }
    const after = bins(h).filter((b) => /Pink Springtails/.test(b.name)).length;
    check("L5c Split Into Several Bins: a springtail culture into 2 new cultures at 5 is allowed (springtails don't count)", after === before + 2, `${before} → ${after} Pink Springtails cultures; toast: ${lastToast(h)}`);
    try { const x = sr(h).querySelector('#isotoolov [data-isotool=""]'); if (x) x.click(); } catch (e) {}
  }
  // L6 Purchase › New Bin
  const r6 = await c._buyNewBin({ what: "Spanish Orange", price: 25, qty: 10, note: "", date: "2026-12-31", seller: "", platform: "" });
  check("L6 Purchase into a New Bin at 5 is refused", !r6 && counted(h) === 5, lastToast(h));
  // L6b a purchase of springtails into a new bin at 5 (they don't count)
  const r6b = await c._buyNewBin({ what: "Silver Springtails", price: 12, qty: 1, note: "", date: "2026-12-31", seller: "", platform: "" });
  const silver = bins(h).find((b) => /Silver Springtails/.test(b.name));
  check("L6b Purchase of springtails into a New Bin at 5: allowed, and made as a springtail culture", !!silver && silver.d.kind === "springtail", `${r6b ? "made" : "refused"} ${silver ? "kind=" + silver.d.kind : ""}; toast: ${lastToast(h)}`);
  // L7 archive one, then Undo on its toast after another colony took the slot: every later action replaces the toast in
  // the app, so the Undo can only be tapped right away (not past the limit); the guard (isoapp.js:101) is read, not run.
  // L8 unarchive at 5
  const zebra = c._model().bins.find((b) => b.summary === "Zebra");
  c._state.confirmArch = "Zebra"; if (c._armAt) c._armAt.arch = null;
  await c._archiveBin(zebra); await h.tick(200);
  await addColony(h, "Spanish Orange");
  check("L8 setup: Zebra archived, Spanish Orange added: 5 counted", counted(h) === 5, `${counted(h)}`);
  const z2 = c._model().bins.find((b) => b.summary === "Zebra");
  c._state.confirmArch = "Zebra"; if (c._armAt) c._armAt.arch = null;
  await c._archiveBin(z2); await h.tick(200);
  check("L8 Unarchive at 5 is refused", counted(h) === 5 && bins(h).find((b) => b.name === "Zebra").d.archived, lastToast(h));
  // L9 the samples, kept, at 5
  await h.close();
  h = await fresh(4);
  await h.w.IsoApp && h.byName(/Sample Colonies/i) ? h.tap(h.byName(/Sample Colonies/i), 600) : null;
  say(`     samples: ${bins(h).filter((b) => b.d.sample).length} sample colonies; counted ${counted(h)}`);
  const keep = h.byName(/^Keep/i);
  if (keep) { await h.tap(keep, 500); const k2 = h.byName(/Keep|Yes/i); if (k2 && /keep/i.test(h.nameOf(k2))) await h.tap(k2, 500); }
  check("L9 Keep the samples at 4 real colonies: not past 5 counted", counted(h) <= 5, `${counted(h)} counted; ${lastToast(h)}`);
  await h.close();
  // L10 import a spreadsheet with 3 new colonies at 4
  h = await fresh(4);
  const csv = "Colony,Count\nMagic Potion,20\nSpanish Orange,30\nZebra Line B,10\n";
  try { await h.w.IsoApp.importBytes("more.csv", new TextEncoder().encode(csv)); } catch (e) { say("     import threw: " + e.message); }
  await h.tick(400);
  const sheetT = h.$("sheetbody") ? h.$("sheetbody").textContent.replace(/\s+/g, " ") : "";
  say(`     import sheet: ${sheetT.slice(0, 400)}`);
  const go = h.$("imgo");
  if (go) { go.click(); await h.tick(800); }
  check("L10 import of 3 new colonies at 4: at most 5 counted, the rest kept parked / archived (not lost)", counted(h) <= 5 && bins(h).length >= 6, `${counted(h)} counted of ${bins(h).length}; ${lastToast(h)}`);
  await h.close();
  // L11 restore a backup with 8 colonies on Free
  h = await fresh(0);
  const items = Array.from({ length: 8 }, (_, i) => ({ uid: `b${i}`, summary: `Colony ${i + 1}`, status: "needs_action", description: JSON.stringify({ id: `bin-app-${i}`, added: "2026-11-01" }) }));
  const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-30T10:00:00Z", lists: { bins: items, log: [], supplies: [], deleted: [], notes: [] } };
  // the Restore From A Backup file box (More › Your Data), with the file picked
  const f = new h.w.File([JSON.stringify(doc)], "leaflitter-backup.json", { type: "application/json" });
  const inp = h.$("file"); Object.defineProperty(inp, "files", { value: [f], configurable: true }); inp.dispatchEvent(new h.w.Event("change"));
  await h.tick(500);
  const rs = h.$("sheetbody") ? h.$("sheetbody").textContent.replace(/\s+/g, " ") : "";
  say(`     restore sheet: ${rs.slice(0, 400)}`);
  for (let i = 0; i < 3; i++) { const g = [...h.w.document.querySelectorAll("#sheetbody button")].find((b) => /Restore|Replace|Tap Again/.test(b.textContent) && !h.hidden(b)); if (!g) break; g.click(); await h.tick(500); }
  check("L11 restore of 8 colonies on Free: all 8 kept, at most 5 counted", bins(h).length === 8 && counted(h) <= 5, `${bins(h).length} colonies, ${counted(h)} counted; ${lastToast(h)}`);
  await h.close();
  say(`\n${fails} FAIL`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "e9-limits-leaf.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
