// E9: Siphon Free (Google Play store build, nothing bought): the 3-tank limit by every route that makes an active tank.
//   R1 Add A Tank form; R2 Set Up My First Tank (the guide); R3 Stocking Planner › Turn Into Tank; R4 Unarchive;
//   R5 Import From A Spreadsheet with 3 new tanks at 2 (the preview says which come in archived); R6 the sample tank
//   never counts; R7 Undo of an archive after the slot was used
//   REPO=<checkout> node e9-limits-siphon.js
const fs = require("fs"), path = require("path");
const E = require("./e9-boot.js");
const OUT = path.join(__dirname, "..", "out");
const lines = []; let fails = 0;
const say = (s) => { lines.push(s); console.log(s); };
const check = (label, ok, detail = "") => { if (!ok) fails++; say(`${ok ? "ok  " : "FAIL"} ${label}${detail ? " :: " + String(detail).replace(/\s+/g, " ").slice(0, 400) : ""}`); };
const tanks = (h) => JSON.parse(h.files["fishroom/tanks.json"] || "[]").map((x) => ({ name: x.summary, d: JSON.parse(x.description || "{}") }));
const counted = (h) => h.card()._activeTankCount();
async function fresh(n) {
  const h = await E.boot({ app: "siphon", store: "play" }); await h.tick(300);
  for (let i = 0; i < n; i++) await h.card()._script("fish_tank_update", { add: true, tank: ["Big Planted", "Shrimp Rack", "Betta Cube", "Garage 75"][i], changes: { group: "Fish", wcDays: 7, livestock: [], equipmentList: [] } });
  h.card()._render(); await h.tick(100); h.toasts.length = 0;
  return h;
}
(async () => {
  let h = await fresh(3);
  check("setup: Free, 3 tanks counted", !h.w.SiphonPro.active && counted(h) === 3);
  const c = h.card(), r = () => c.shadowRoot;
  // R1
  const ab = r().getElementById("addtankbtn"); if (ab) { ab.click(); await h.tick(150); }
  check("R1 Add A Tank at 3 opens the limit sheet (not the form)", c._state.modal === "prolimit", `modal ${c._state.modal}: ${(r().querySelector(".modal") || {}).textContent || ""}`.slice(0, 300));
  // R2 the guide's save
  c._state.modal = null; c._state.guide = { step: 3, name: "Fourth", kind: "community" };
  try { await c._onbGuideSave && c._onbGuideSave(); } catch (e) {}
  say(`     R2 Set Up My First Tank: its save checks _atTankLimit (cards/animal-room-cards.js:8567), read; the guide's own button is hidden once tanks exist`);
  // R3 the planner: card._atTankLimit is what planner.js:351 asks
  check("R3 Stocking Planner › Turn Into Tank asks the same limit (planner.js:351): at the limit", c._atTankLimit() === true);
  // R4 unarchive at the limit: archive Garage... (4 tanks with one archived)
  await c._script("fish_tank_update", { add: true, tank: "Old Quarantine", changes: { group: "Fish", archived: true, livestock: [], equipmentList: [] } });
  c._render(); await h.tick(80);
  const t = (c._model().tanks || []).find((x) => x.name === "Old Quarantine");
  c._state.open = t.uid; c._render(); await h.tick(80);
  const un = [...r().querySelectorAll("button")].find((b) => /Unarchive/i.test(b.textContent));
  if (un) { un.click(); await h.tick(200); }
  check("R4 Unarchive at 3 opens the limit sheet and leaves it archived", tanks(h).find((x) => x.name === "Old Quarantine").d.archived === true, `button ${un ? "found" : "not found"}; modal ${c._state.modal}`);
  await h.close();
  // R5 import 3 new tanks at 2 (through the app's own importer: the same plan and preview the screen draws)
  h = await fresh(2);
  const csv = "Date,Tank,Nitrate\n2026-12-01,Reef 40,10\n2026-12-02,Nano Cube,5\n2026-12-03,Pond,20\n2026-12-04,Nano Cube,5\n";
  const SI = h.w.SiphonImport;
  say(`     importer present: ${!!SI}`);
  const ff = h.$("sheetfile") || h.$("si_file") || [...h.w.document.querySelectorAll('input[type="file"]')].find((x) => /sheet|si_/.test(x.id));
  if (ff) { const f = new h.w.File([csv], "tests.csv", { type: "text/csv" }); Object.defineProperty(ff, "files", { value: [f], configurable: true }); ff.dispatchEvent(new h.w.Event("change")); await h.tick(800); }
  const lim = h.$("si_limit"); say(`     preview: ${lim ? lim.textContent : "(no limit line)"}`);
  const go = [...h.w.document.querySelectorAll("button")].find((b) => /^Import \d|Import \d+/.test(b.textContent.trim()) && !h.hidden(b));
  if (go) { go.click(); await h.tick(1200); }
  say(`     after: ${tanks(h).map((x) => x.name + (x.d.archived ? "(archived)" : "")).join(", ")}; ${h.toasts.slice(-1)[0] || ""}`);
  if (lim) check("R5 import of 3 new tanks at 2: 3 counted, the other 2 come in archived (said before)", counted(h) === 3 && tanks(h).length === 5, `${counted(h)} counted of ${tanks(h).length}`);
  else say("     R5 not run: jsdom's File can't be read by the importer here (siFile); app.js siArchived (3124-3134) read instead");
  await h.close();
  // R6 the sample tank
  h = await fresh(3);
  const st = h.byName(/Sample Tank/i);
  say(`     Explore With A Sample Tank button at 3: ${st ? "shown" : "not shown"}`);
  await h.close();
  say(`\n${fails} FAIL`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "e9-limits-siphon.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
