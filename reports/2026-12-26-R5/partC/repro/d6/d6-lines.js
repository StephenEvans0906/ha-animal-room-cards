// D6 Leaflitter: try to mix two lines / species through every path (app with the guide, dashboard card without it,
// the HA script copy, restore of a hand-made backup). Prints MIXED / HELD per path.
//   REPO=<checkout> node d6-lines.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick, read } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const out = [];
const say = (verdict, what, detail) => { const l = `${verdict.padEnd(6)} ${what}${detail ? ` :: ${detail}` : ""}`; out.push(l); console.log(l); };

(async () => {
  // ================= the app (guide loaded) =================
  const t = await boot({ freeColonies: 50 });
  const { w } = t, D = "2026-12-01";
  await seed(t, [
    ["isopod_add", { species: "Dairy Cow #1", count: "100", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Rubber Ducky", count: "20", guide: "cubaris-rubber-ducky" }, D],
    ["isopod_add", { species: "Bin 7", count: "30" }, D], // a bin the guide can't place (the keeper's own name)
    ["isopod_add", { species: "Powder Orange", count: "40" }, D],
  ]);
  const card = t.card;
  const bin = (n) => t.bins().find((x) => x.name === n);
  const cnt = (n) => { const b = bin(n); return b ? String(b.d.count) : "(none)"; };
  const ents = () => t.lists().log.map((x) => P(x.description));
  const open = async (n) => { if (t.$("#close")) await t.click("#close"); if (!t.$(`[data-open="${n}"]`)) await t.tab("colonies"); await t.click(`[data-open="${n}"]`, 80); };

  // --- 1. Split Into, the app: the guide's species vs a bin it can't place ---
  say("info", "app _lineCheck", JSON.stringify({
    "DairyCow#1->RubberDucky": card._lineCheck("Dairy Cow #1", "Rubber Ducky"),
    "DairyCow#1->Bin7": card._lineCheck("Dairy Cow #1", "Bin 7"),
    "RubberDucky->PowderOrange": card._lineCheck("Rubber Ducky", "Powder Orange"),
  }));
  await open("Dairy Cow #1");
  t.type("#ev", "Split"); await tick(60);
  t.$("#fsplit").value = "Bin 7"; t.$("#fsplit").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(20);
  t.type("#qty", "5");
  const b7 = cnt("Bin 7");
  await t.click("#logbtn", 200); const t1 = t.toast();
  await t.click("#logbtn", 250); const t2 = t.toast();
  say(cnt("Bin 7") !== b7 ? (/Same Line\?/.test(t1) ? "ASKED" : "MIXED") : "HELD", "app Split: guide-linked Dairy Cow #1 into an unplaced bin (Bin 7), Log tapped twice", `1st: ${t1} | 2nd: ${t2} | Bin 7 ${b7} -> ${cnt("Bin 7")}`);

  // --- 2. Purchase into an existing bin: What names another species (the guide knows it) ---
  if (t.$("#close")) await t.click("#close");
  const dc0 = cnt("Dairy Cow #1");
  const cfg = card._purchaseCfg(card._model().bins.filter((b) => !b._d.archived));
  const okBuy = await cfg.onSubmit({ what: "Rubber Ducky", price: "60", cat: "Isopods", forVal: "Dairy Cow #1", qty: 10, note: "", date: "2026-12-24", seller: "Bug Barn", platform: "" });
  say(cnt("Dairy Cow #1") !== dc0 ? "MIXED" : "HELD", "app Purchase: 10 'Rubber Ducky' (Isopods) bought into the Dairy Cow #1 bin", `onSubmit=${okBuy} toast='${t.toast()}' Dairy Cow #1 ${dc0} -> ${cnt("Dairy Cow #1")}`);
  // the same through the form on screen (Purchase button)
  await t.tab("money"); await t.click("#buyopen", 80);
  const forSel = t.$("#bfor");
  if (forSel) {
    forSel.value = "Powder Orange"; forSel.dispatchEvent(new w.Event("change", { bubbles: true })); await tick(40);
    const wb = t.$("#bwhat") || null; if (wb) t.type(wb, "Rubber Ducky");
    if (t.$("#bcat")) { t.$("#bcat").value = "Isopods"; t.$("#bcat").dispatchEvent(new w.Event("change", { bubbles: true })); }
    t.type("#bqty", "6"); t.type("#bprice", "30");
    const po0 = cnt("Powder Orange");
    await t.click("#bsave", 250);
    say(cnt("Powder Orange") !== po0 ? "MIXED" : "HELD", "app Purchase form on screen: 6 'Rubber Ducky' into Powder Orange", `toast='${t.toast()}' Powder Orange ${po0} -> ${cnt("Powder Orange")}`);
  } else say("info", "Purchase form", "no #bfor");
  if (t.$("#close")) await t.click("#close");

  // --- 3. Edit Entry: move a non-split entry that brought animals in (a Bought on Rubber Ducky) to another bin ---
  await seed(t, [["isopod_log", { species: "Rubber Ducky", event: "Bought", quantity: "8", price: "40", what: "Rubber Ducky", cat: "Isopods" }, "2026-12-20"]]);
  const rdBuy = t.lists().log.find((x) => { const d = P(x.description); return d.event === "Bought" && d.species === "Rubber Ducky" && String(d.qty) === "8"; });
  const dcBefore = cnt("Dairy Cow #1"), rdBefore = cnt("Rubber Ducky");
  const dOld = P(rdBuy.description), dNew = { ...dOld, species: "Dairy Cow #1" };
  const ce = await card._commitEdit("todo.isopod_log", rdBuy, dOld, dNew, rdBuy.summary);
  await tick(150);
  say(cnt("Dairy Cow #1") !== dcBefore ? "MIXED" : "HELD", "app Edit Entry: a Bought of 8 Rubber Ducky moved to the Dairy Cow #1 bin (Bin box)", `${JSON.stringify(ce)} · Dairy Cow #1 ${dcBefore} -> ${cnt("Dairy Cow #1")}, Rubber Ducky ${rdBefore} -> ${cnt("Rubber Ducky")}`);
  // the Edit Entry form offers "Split In" / "Arrived" as an event for any entry
  say("info", "Edit Entry event list", card._editOptions("event", { event: "Note" }).map((x) => x[0]).join(", "));

  // --- 4. the scripts (script.isopod_log; the app's copy is the same code the HA script is kept in step with) ---
  const st = w.IsoApp.store, rd0 = cnt("Rubber Ducky");
  const r4 = await w.IsoScripts.runScript(st, "isopod_log", { species: "Rubber Ducky", event: "Split In", quantity: "5", note: "From Dairy Cow #1" });
  await w.IsoScripts.runScript(st, "isopod_log", { species: "Dairy Cow #1", event: "Split", quantity: "5", note: "To Rubber Ducky" });
  w.IsoApp.local.notify(); await tick(80);
  say(cnt("Rubber Ducky") !== rd0 ? "MIXED" : "HELD", "isopod_log script: Split / Split In Dairy Cow #1 -> Rubber Ducky (as Assist or a script would call it)", `${JSON.stringify(r4)} · Rubber Ducky ${rd0} -> ${cnt("Rubber Ducky")}`);
  const yaml = read("docs/playbook/backups/isopod_log-2026-12-23-after-I8.yaml");
  say("info", "HA script.isopod_log (docs/playbook/backups/isopod_log-2026-12-23-after-I8.yaml)", `reads the bin's guide / line / care name: ${/guide|lineFrom|Lines Stay|Can't Go Into|\.line\b|'line'\)/.test(yaml)}; Split In adds to any bin: ${/event in \['Split In', 'Arrived'\]/.test(yaml)}`);

  // --- 5. Edit Bin: rename into another bin's name (case / spaces) ---
  const ren = async (from, to) => { await open(from); const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80); t.type("#ed_name", to); await t.click("#edsave", 200); const m = t.toast(); if (t.$("#close")) await t.click("#close"); return m; };
  for (const to of ["rubber ducky", "Rubber  Ducky ", "RUBBER DUCKY"]) {
    const m = await ren("Bin 7", to);
    const dup = t.bins().filter((x) => x.name.toLowerCase().replace(/\s+/g, " ").trim() === "rubber ducky").length;
    say(dup > 1 ? "MIXED" : "HELD", `Edit Bin: rename Bin 7 to '${to}'`, `${m} · bins named Rubber Ducky: ${dup}`);
  }
  // Edit Bin: two lines in one bin
  for (const l of ["Line A x Line B", "Line A / Line B", "A & B", "Line A + Line B", "Line A, Line B", "Line A and Line B", "Line A × Line B"]) {
    await open("Dairy Cow #1"); const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80);
    t.type("#ed_line", l); await t.click("#edsave", 200);
    const got = bin("Dairy Cow #1").d.line;
    say(got && got.toLowerCase() === l.toLowerCase() ? "MIXED" : "HELD", `Edit Bin Line box: '${l}'`, `toast '${t.toast()}' saved line=${JSON.stringify(got)}`);
    if (t.$("#close")) await t.click("#close");
  }

  // --- 6. lineage after a rename: a new, unrelated bin takes the old parent's name ---
  await seed(t, [["isopod_add", { species: "Zebra", count: "50" }, D]]);
  await open("Zebra"); t.type("#ev", "Split"); await tick(60);
  t.$("#fsplit").value = "\u0001new"; t.$("#fsplit").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(30);
  t.type("#fsplitnew", "Zebra #2"); t.type("#qty", "10"); await t.click("#logbtn", 300);
  if (t.$("#close")) await t.click("#close");
  const m6 = await ren("Zebra", "Zebra Line A");
  await seed(t, [["isopod_add", { species: "Zebra", count: "12" }, D]]); // a new Zebra bin, bought from someone else
  await open("Zebra #2");
  const lineRow = (t.$$(".kv").find((x) => /^Line/.test(x.textContent.trim())) || {}).textContent || "";
  say(/Split From Zebra(?! Line)/.test(lineRow) ? "MIXED" : "HELD", "lineage: Zebra split into Zebra #2, Zebra renamed Zebra Line A, a new bin named Zebra added", `rename toast '${m6}' · Zebra #2's Line row: '${lineRow.trim()}' · parent field ${JSON.stringify(bin("Zebra #2").d.parent)}`);
  if (t.$("#close")) await t.click("#close");

  // --- 7. restore a hand-made backup ---
  const mk = (bins, log) => JSON.stringify({ format: "isopod-backup", v: 1, made: "2026-12-24T09:00:00Z", lists: { bins, log, supplies: [], deleted: [] } });
  const binIt = (n, d) => ({ summary: n, status: "needs_action", description: JSON.stringify({ id: `bin-${n.replace(/\W+/g, "")}-${Math.random().toString(36).slice(2, 6)}`, added: "2026-12-01", ...d }) });
  const ev = (sp, e, q, extra = {}) => ({ summary: `Dec 2 · ${sp} · ${e}`, status: "needs_action", description: JSON.stringify({ type: "event", id: `e-${Math.random().toString(36).slice(2)}`, date: "2026-12-02", sortKey: Date.parse("2026-12-02T12:00:00"), species: sp, event: e, ...(q != null ? { qty: q } : {}), ...extra }) });
  const cases = {
    "two bins with the same name (one Dairy Cow, one Rubber Ducky)": mk([binIt("Bin A", { count: 10, guide: "laevis-dairy-cow" }), binIt("Bin A", { count: 20, guide: "cubaris-rubber-ducky" })], [ev("Bin A", "Count Update", 10)]),
    "two bins named Bin A / bin a": mk([binIt("Bin A", { count: 10, guide: "laevis-dairy-cow" }), binIt("bin a", { count: 20, guide: "cubaris-rubber-ducky" })], []),
    "a bin with line 'Line A x Line B'": mk([binIt("Dairy Cow (Line A)", { count: 10, line: "Line A x Line B" })], []),
    "a Split pair from Dairy Cow into Rubber Ducky": mk([binIt("Dairy Cow", { count: 90, guide: "laevis-dairy-cow" }), binIt("Rubber Ducky", { count: 30, guide: "cubaris-rubber-ducky" })],
      [ev("Dairy Cow", "Split", 10, { pair: "split-x", note: "To Rubber Ducky", fx: { bin: "Dairy Cow", at: 1, count: 100 } }), ev("Rubber Ducky", "Split In", 10, { pair: "split-x", note: "From Dairy Cow", fx: { bin: "Rubber Ducky", at: 1, count: 20 } })]),
    "two bins with the same id": mk([binIt("Bin A", { id: "bin-same", count: 10 }), binIt("Bin B", { id: "bin-same", count: 20 })], []),
  };
  for (const [what, text] of Object.entries(cases)) {
    const t7 = await boot({ freeColonies: 50 });
    const r = t7.w.IsoApp.backupFile ? null : null;
    // the app's own restore path: More → Restore From A Backup File reads it the same way (readBackup → importBackup)
    const okR = await (async () => {
      const ra = t7.w.IsoApp.restoreText || null;
      if (ra) return ra(text);
      // isoapp.js keeps restore() private: drive it through its file input the way More does
      return null;
    })();
    void r; void okR;
    // R5: restore() is reachable now (IsoApp.restore / readBackup): drive More → Restore's own step, then Replace Everything
    if (t7.w.IsoApp.restore) {
      const tl = []; const oldT = t7.w.IsoApp.toast; void oldT;
      const ok = await t7.w.IsoApp.restore(text); await tick(60);
      const d = t7.w.document, sh = (d.querySelector("#sheet, .sheet, [role=dialog]") || {}).textContent || "";
      const toastTxt = t7.toast();
      if (ok === false) { say("HELD", `restore: ${what}`, `refused by restore(): ${toastTxt || "(no toast read)"}`); t7.dom.window.close(); continue; }
      const warnTxt = (sh.match(/[^.]*(Two Lines|Splits? Moved)[^.]*/g) || []).join(" / ");
      const go = d.getElementById("rgo"); if (go) { go.click(); await tick(200); }
      const names = t7.bins().map((x) => `${x.name}(${x.d.count}${x.d.line ? `, ${x.d.line}` : ""})`);
      say(warnTxt ? "SAID" : /damaged/.test(sh) ? "HELD?" : "MIXED", `restore: ${what}`, `restored via restore(); sheet says: "${warnTxt || (sh.match(/\([^)]*damaged[^)]*\)/) || ["(nothing)"])[0]}"; bins now: ${names.join("; ")}`);
      t7.dom.window.close(); continue;
    }
    // fall back: the Store's own import of the parsed backup, which is what restore() does after its sheet
    const FS = t7.w.FishStore;
    const doc = JSON.parse(text);
    const lists = { tanks: doc.lists.bins, log: doc.lists.log, supplies: [], deleted: [] };
    const parsed = FS.parseBackup(JSON.stringify({ format: FS.BACKUP_FORMAT, version: 1, exported: doc.made, lists }));
    if (!parsed.ok) { say("HELD", `restore: ${what}`, `refused: ${parsed.error}`); continue; }
    await t7.w.IsoApp.store.importBackup(parsed); await t7.w.IsoApp.store.load(); t7.w.IsoApp.local.notify(); await tick(120);
    const names = t7.bins().map((x) => `${x.name}(${x.d.count}${x.d.line ? `, ${x.d.line}` : ""}${x.d.id ? `, ${x.d.id}` : ""})`);
    const txt = t7.sr().textContent;
    say(parsed.skipped.length ? "HELD?" : "MIXED", `restore: ${what}`, `accepted (skipped ${parsed.skipped.length}); bins now: ${names.join("; ")}; page says "Can't Show": ${/Can't Show/.test(txt)}`);
    t7.dom.window.close();
  }

  // ================= the dashboard card (no guide) =================
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const dw = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) dw.eval(read(f));
  const dstore = await new dw.FishStore.Store(dw.FishStore.memoryBackend({})).load();
  const local = dw.IsoHass.createLocalHass(dstore, dw.IsoScripts);
  const run = (s, d) => dw.IsoScripts.runScript(dstore, s, d);
  await run("isopod_add", { species: "Dairy Cow", count: "100" });
  await run("isopod_add", { species: "Rubber Ducky", count: "20" });
  await run("isopod_add", { species: "Orange Dairy Cow", count: "20" });
  // care cards as script.isopod_research writes them (a name with the scientific name)
  const setCare = async (n, name) => { const it = dstore.lists.tanks.find((x) => x.summary === n); await dstore.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...P(it.description), care: { name } }) }]); };
  await run("isopod_add", { species: "Magic Potion", count: "40" });
  await run("isopod_add", { species: "Zebra", count: "40" });
  await setCare("Magic Potion", "Magic Potion Isopod (Armadillidium vulgare)");
  await setCare("Zebra", "Zebra Isopod (Armadillidium maculatum)");
  const c = dw.document.createElement("isopod-room-card"); c.setConfig({}); dw.document.body.appendChild(c); c.hass = { ...local.hass, local: false }; await tick(120);
  const dcnt = (n) => String(P((dstore.lists.tanks.find((x) => x.summary === n) || {}).description).count);
  const pairs = [["Dairy Cow", "Rubber Ducky"], ["Dairy Cow", "Orange Dairy Cow"], ["Magic Potion", "Zebra"]];
  for (const [a, b] of pairs) say("info", `dashboard _lineCheck ${a} -> ${b}`, JSON.stringify(c._lineCheck(a, b)));
  const dsr = () => c.shadowRoot, d$ = (s) => dsr().querySelector(s);
  const dclick = async (el, ms = 80) => { if (typeof el === "string") el = d$(el); el.click(); await tick(ms); };
  const dtype = (sel, v) => { const el = d$(sel); el.value = v; el.dispatchEvent(new dw.Event("input", { bubbles: true })); el.dispatchEvent(new dw.Event("change", { bubbles: true })); };
  const toasts = []; dw.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message)); c.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  for (const [a, b] of [["Dairy Cow", "Rubber Ducky"], ["Dairy Cow", "Orange Dairy Cow"]]) {
    if (d$("#close")) await dclick("#close");
    const opener = d$(`[data-open="${a}"]`); if (!opener) { say("info", "dashboard", `no [data-open] for ${a}`); continue; }
    await dclick(opener, 100);
    dtype("#ev", "Split"); await tick(60);
    d$("#fsplit").value = b; d$("#fsplit").dispatchEvent(new dw.Event("change", { bubbles: true })); await tick(30);
    const warn = (d$("#fsplitwarn") || {}).textContent || "";
    dtype("#qty", "5");
    const b0 = dcnt(b);
    await dclick("#logbtn", 250); await dclick("#logbtn", 300);
    say(dcnt(b) !== b0 ? (/Same line|Same Line/.test(warn + toasts.join(" ")) ? "ASKED" : "MIXED") : "HELD", `dashboard Split ${a} -> ${b}, Log tapped twice`, `warning shown: '${warn.trim().slice(0, 140)}' · ${b} ${b0} -> ${dcnt(b)} · toasts: ${toasts.slice(-2).join(" | ")}`);
  }
  console.log("\nSUMMARY"); out.filter((l) => /^(MIXED|ASKED)/.test(l)).forEach((l) => console.log(l));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
