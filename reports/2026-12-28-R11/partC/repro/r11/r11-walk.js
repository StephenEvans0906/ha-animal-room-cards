// R11 part C: walk every Corkbark flow in jsdom, step by step, and record what each step showed and stored.
// Run on this build and on 594b96e (R10), then diff:  REPO=<checkout> TAG=<name> node r11-walk.js
// Writes OUT/out/r11-walk-<TAG>.txt (toasts, sheet errors, stored changes) and r11-walk-<TAG>-how.txt (real or synthetic taps).
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { item, seedStore, sleep } = L;
const { walker } = require("./walk-lib.js");
const TAG = process.env.TAG || "new";
const out = [], how = [];
const DAY = (d) => Date.parse(d + "T15:00:00");
const J = JSON.stringify;
const pro = (extra = {}) => seedStore({ settings: { pro: true }, ...extra });
const rec = (T, id) => { const it = T.R.db.lists.animals.find((x) => JSON.parse(x.description).id === id); return it ? JSON.parse(it.description) : null; };
const logs = (T) => T.R.db.lists.log.map((x) => ({ uid: x.uid, ...JSON.parse(x.description) }));
const pickSel = async (T, id, v) => { const el = T.w.document.getElementById(id); if (!el) return false; el.value = v; el.dispatchEvent(new T.w.Event("change", { bubbles: true })); el.dispatchEvent(new T.w.Event("input", { bubbles: true })); await sleep(40); return true; };
const appText = (T) => T.text("#app");
async function addRex(W, T, extra = {}) {
  await W.tap("addanimal"); W.fill("a_name", "Rex"); W.fill("a_species", "Ball Python"); for (const [k, v] of Object.entries(extra)) W.fill(k, v);
  await W.tap("save", {}, 100);
}

async function s1(T) { // fresh start: every empty state
  const W = walker(T, "fresh", out, how); W.scene("empty");
  W.note("Animals: " + appText(T).slice(0, 220));
  for (const t of ["today", "log", "money", "more"]) { await W.step(`tab ${t}`, () => W.tap("tab", { t })); W.note(`${t}: ` + appText(T).slice(0, 220)); }
  for (const k of ["freezer", "supplies", "breeding", "archived", "backup"]) { await W.step(`More → ${k}`, async () => { await W.tap("tab", { t: "more" }); await W.tap("more:" + k); }); W.note(`${k}: ` + appText(T).slice(0, 220)); }
  await W.step("Search with nothing", async () => { await W.tap("tab", { t: "log" }); await W.tap("search"); W.fill("q_text", "rex"); await sleep(80); });
  W.note("search: " + T.sheet().slice(0, 160)); await W.close();
  W.scene("samples");
  await W.step("Try With Sample Animals", async () => { await W.tap("tab", { t: "animals" }); await W.tap("samples", {}, 120); });
  W.note("animals: " + T.R.model.animals.map((a) => a.name).join(", "));
  await W.step("Remove Samples", () => W.tap("samplesclear", {}, 120));
  W.note("after: " + appText(T).slice(0, 80));
}

async function s2(T) { // add, edit, archive, delete an animal; Cancel and validation
  const W = walker(T, "animal", out, how); W.scene("add");
  await W.step("Add → Cancel with nothing typed", async () => { await W.tap("addanimal"); await W.tap("close"); });
  await W.step("Add → type a name → Cancel", async () => { await W.tap("addanimal"); W.fill("a_name", "Zed"); await W.tap("close"); });
  if (L.sheetOpen(T)) await W.step("Cancel again", () => W.tap("close"));
  await W.step("Add → tap outside with a name typed", async () => { await W.tap("addanimal"); W.fill("a_name", "Zed"); const bg = T.$("#sheethost .overlay"); if (bg) { bg.click(); await sleep(60); } });
  await W.close(); if (L.sheetOpen(T)) await W.close();
  await W.step("Add → Save with no name", async () => { await W.tap("addanimal"); await W.tap("save"); });
  await W.step("Save with Feeds Every 'abc'", async () => { W.fill("a_name", "Zed"); W.fill("a_feed", "abc"); await W.tap("save"); });
  await W.step("Save with Feeds Every '0'", async () => { W.fill("a_feed", "0"); await W.tap("save"); });
  await W.close(); if (L.sheetOpen(T)) await W.close();
  await W.step("Add Rex (ball python, every 7, prey Small Rat)", () => addRex(W, T, { a_feed: "7", a_prey: "Small Rat" }));
  W.note("toast go button: " + ((T.$("#toastgo") && !T.$("#toastgo").classList.contains("hidden")) ? T.$("#toastgo").textContent : "none"));
  await W.step("Add Luna with Add And Start Another", async () => { await W.tap("addanimal"); W.fill("a_name", "luna"); W.fill("a_species", "Ball Python"); await W.tap("saveadd", {}, 150); });
  W.note("sheet after Add And Start Another: " + ((T.$("#shtitle") || {}).textContent || "closed") + " species " + J((T.$("#a_species") || {}).value));
  await W.close();
  W.scene("edit");
  await W.step("Open Rex", () => W.tap("animal", { id: "rex" }));
  await W.step("Edit Rex → Save with nothing changed", async () => { await W.tap("editanimal", { id: "rex" }); await W.tap("save"); });
  await W.close();
  await W.step("Edit Rex → notes → Cancel", async () => { await W.tap("editanimal", { id: "rex" }); W.fill("a_notes", "shy"); await W.tap("close"); });
  if (L.sheetOpen(T)) await W.step("Cancel again", () => W.tap("close"));
  await W.step("Edit Rex → notes, morph → Save", async () => { await W.tap("editanimal", { id: "rex" }); W.fill("a_notes", "Shy at night"); W.fill("a_morph", "Pastel"); await W.tap("save"); });
  await W.step("Edit Rex → name blank → Save", async () => { await W.tap("editanimal", { id: "rex" }); W.fill("a_name", ""); await W.tap("save"); });
  await W.close(); if (L.sheetOpen(T)) await W.close();
  await W.step("Edit Rex → name 'Luna' (taken) → Save", async () => { await W.tap("editanimal", { id: "rex" }); W.fill("a_name", "Luna"); await W.tap("save"); });
  await W.close(); if (L.sheetOpen(T)) await W.close();
  W.scene("archive");
  await W.step("Open Rex → Details", async () => { await W.tap("animal", { id: "rex" }); await W.tap("atab", { t: "details" }); });
  await W.step("Archive (tap 1)", () => W.tap("archive", { id: "rex" }));
  await W.step("Archive (tap 2)", () => W.tap("archive", { id: "rex" }));
  await W.step("Undo archive", () => W.undo());
  await W.step("Archive again (2 taps)", async () => { await W.tap("animal", { id: "rex" }); await W.tap("atab", { t: "details" }); await W.tap("archive", { id: "rex" }); await W.tap("archive", { id: "rex" }); });
  await W.step("More → Archived → Bring Back", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:archived"); await W.tap("unarchive", { id: "rex" }); });
  W.scene("delete");
  await W.step("Delete Luna (2 taps)", async () => { await W.tap("animal", { id: "luna" }); await W.tap("atab", { t: "details" }); await W.tap("delanimal", { id: "luna" }); await W.tap("delanimal", { id: "luna" }); });
  await W.step("Undo delete", () => W.undo());
  W.note("animals now: " + T.R.model.animals.map((a) => `${a.name}${a.archived ? " (archived)" : ""}`).join(", "));
}

async function s3(T) { // every log kind on an animal; Edit Entry; delete and undo; Today ✓ / Done
  const W = walker(T, "logs", out, how); W.scene("setup");
  await addRex(W, T, { a_feed: "7", a_prey: "Small Rat" });
  await W.step("Edit Rex: weights on, misting every 2", async () => { await W.tap("animal", { id: "rex" }); await W.tap("editanimal", { id: "rex" }); const tw = T.$("#a_tw"); if (tw && !tw.checked) { tw.checked = true; tw.dispatchEvent(new T.w.Event("change", { bubbles: true })); } W.fill("a_care_mist", "2"); await W.tap("save"); });
  W.scene("quick");
  await W.step("✓ Fed on the page", () => W.tap("quickfeed", { id: "rex" }, 100));
  await W.step("Undo the feed", () => W.undo());
  await W.step("✓ Fed again", () => W.tap("quickfeed", { id: "rex" }, 100));
  W.scene("forms");
  const form = async (kind) => { await W.tap("animal", { id: "rex" }); await W.tap("log", { id: "rex", kind }); if (!T.$(`#sheethost [data-act="pickk"][data-v="${kind}"][aria-pressed="true"]`)) await W.tap("pickk", { v: kind }); };
  await W.step("Log → Fed → Cancel", async () => { await form("feed"); W.fill("f_prey", "Medium Rat"); await W.tap("close"); });
  if (L.sheetOpen(T)) await W.close();
  await W.step("Log → Fed with prey and weight", async () => { await form("feed"); W.fill("f_prey", "Medium Rat"); W.fill("f_preyg", "90"); await W.tap("save", {}, 100); });
  await W.step("Log → Fed with prey weight 'abc'", async () => { await form("feed"); W.fill("f_preyg", "abc"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Log → Refused", async () => { await form("refuse"); await W.tap("save", {}, 100); });
  await W.step("Log → Weight blank", async () => { await form("weight"); await W.tap("save"); });
  await W.step("Log → Weight 'abc'", async () => { W.fill("f_g", "abc"); await W.tap("save"); });
  await W.step("Log → Weight -5", async () => { W.fill("f_g", "-5"); await W.tap("save"); });
  await W.step("Log → Weight 1,5", async () => { W.fill("f_g", "1,5"); await W.tap("save"); });
  await W.step("Log → Weight 350", async () => { W.fill("f_g", "350"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Log → Shed (Stuck pieces)", async () => { await form("shed"); const q = T.$$('#sheethost [data-act="pickq"]'); if (q[1]) { q[1].click(); await sleep(40); } await W.tap("save", {}, 100); });
  await W.step("Log → Temp / RH: humidity 150", async () => { await form("reading"); W.fill("f_rh", "150"); await W.tap("save"); });
  await W.step("Log → Temp / RH: nothing", async () => { W.fill("f_rh", ""); W.fill("f_tf", ""); await W.tap("save"); });
  await W.step("Log → Temp / RH: 85°F 60%", async () => { W.fill("f_rh", "60"); W.fill("f_tf", "85"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Log → Care (Misting)", async () => { await form("care"); await pickSel(T, "f_care", "mist"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Log → Note with nothing", async () => { await form("note"); await W.tap("save"); });
  await W.step("Log → Note 'Rubbed nose'", async () => { W.fill("f_note", "Rubbed nose"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Log → More → Medication with no name", async () => { await form("med"); await W.tap("save"); });
  await W.step("Medication Baytril, course 3 days", async () => { W.fill("f_what", "Baytril"); W.fill("f_dose", "0.2"); W.fill("f_days", "3"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Log → Vet with fecal Negative", async () => { await form("vet"); const b = T.$('#sheethost [data-act="pickfecal"][data-v="neg"]'); if (b) { b.click(); await sleep(40); } await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Log → In Blue", async () => { await form("blue"); await W.tap("save", {}, 100); });
  await W.close();
  W.note("kinds offered on Log: " + (await (async () => { await form("feed"); const k = T.$$('#sheethost [data-act="pickk"]').map((b) => b.dataset.v).join(","); await W.close(); return k; })()));
  W.scene("today");
  T.setNow(DAY("2026-12-26")); T.R.refresh && T.R.refresh(); await sleep(60);
  await W.step("Today (2 days on)", () => W.tap("tab", { t: "today" }));
  W.note("today: " + appText(T).slice(0, 400));
  await W.step("Today: Dose Given", () => W.tap("dosegiven", { id: "rex" }, 100));
  await W.step("Today: Misting Done", () => W.tap("caredone", { id: "rex", care: "mist" }, 100));
  await W.step("Undo Done", () => W.undo());
  await W.step("Today: Misting Done again", () => W.tap("caredone", { id: "rex", care: "mist" }, 100));
  T.setNow(DAY("2027-01-03")); T.R.refresh && T.R.refresh(); await sleep(60); await W.tap("tab", { t: "today" });
  W.note("today Jan 3: " + appText(T).slice(0, 400));
  await W.step("Today: Fed (Rex due)", () => W.tap("quickfeed", { id: "rex" }, 100));
  W.scene("edit entry");
  const fed = logs(T).filter((l) => l.type === "feed").pop();
  await W.step("History → Edit the feed → Save unchanged", async () => { await W.tap("animal", { id: "rex" }); await W.tap("atab", { t: "history" }); await W.tap("editlog", { uid: fed.uid }); await W.tap("save"); });
  await W.close();
  await W.step("Edit the feed → prey 'Large Rat' → Save", async () => { await W.tap("editlog", { uid: fed.uid }); W.fill("e_prey", "Large Rat"); await W.tap("save"); });
  await W.step("Edit the feed → Refused → Save", async () => { await W.tap("editlog", { uid: fed.uid }); await W.tap("pickr", { v: "refuse" }); await W.tap("save"); });
  await W.step("Edit the feed → Cancel after a change", async () => { await W.tap("editlog", { uid: fed.uid }); W.fill("e_note", "zzz"); await W.tap("close"); });
  if (L.sheetOpen(T)) await W.close();
  const w8 = logs(T).find((l) => l.type === "weight");
  await W.step("Edit the weight → 'abc' → Save", async () => { await W.tap("editlog", { uid: w8.uid }); W.fill("e_g", "abc"); await W.tap("save"); });
  await W.step("Edit the weight → 360 → Save", async () => { W.fill("e_g", "360"); await W.tap("save"); });
  await W.close();
  W.scene("delete entry");
  const nt = logs(T).find((l) => l.type === "note");
  await W.step("Delete the note (tap 1)", async () => { await W.tap("animal", { id: "rex" }); await W.tap("atab", { t: "history" }); await W.tap("dellog", { uid: nt.uid }); });
  await W.step("Delete the note (tap 2)", () => W.tap("dellog", { uid: nt.uid }));
  await W.step("Undo delete", () => W.undo());
  await W.step("Log tab: filter Weights", async () => { await W.tap("tab", { t: "log" }); await W.tap("lfilter", { f: "weight" }); });
  W.note("log filtered: " + appText(T).slice(0, 200));
  await W.step("Log tab: delete the weight from the Log tab (2 taps)", async () => { await W.tap("dellog", { uid: w8.uid }); await W.tap("dellog", { uid: w8.uid }); });
  await W.step("Log tab: filter All", () => W.tap("lfilter", { f: "all" }));
  W.note("log entries: " + logs(T).length);
}

async function s4(T) { // gear, bulbs, own care, Today ✓ for gear and bulbs
  const W = walker(T, "gear", out, how); W.scene("gear");
  await addRex(W, T, { a_feed: "7" });
  await W.step("Edit Rex: gear Thermostat every 'abc'", async () => { await W.tap("animal", { id: "rex" }); await W.tap("editanimal", { id: "rex" }); W.fill("a_gear0", "Thermostat"); W.fill("a_gevery0", "abc"); await W.tap("save"); });
  await W.step("gear Thermostat every 1, Heat Mat every 2", async () => { W.fill("a_gevery0", "1"); W.fill("a_gear1", "heat mat"); W.fill("a_gevery1", "2"); await W.tap("save"); });
  await W.close();
  await W.step("own care 'Soak' every 3", async () => { await W.tap("editanimal", { id: "rex" }); W.fill("a_own_n0", "perch check"); W.fill("a_own_e0", "3"); await W.tap("save"); });
  await W.close();
  await W.step("Edit Rex: rename Thermostat → Thermostat 2", async () => { await W.tap("editanimal", { id: "rex" }); W.fill("a_gear0", "Thermostat 2"); await W.tap("save"); });
  await W.close();
  await W.step("Edit Rex: rename onto Heat Mat (taken)", async () => { await W.tap("editanimal", { id: "rex" }); W.fill("a_gear0", "Heat Mat"); await W.tap("save"); });
  await W.close(); if (L.sheetOpen(T)) await W.close();
  W.scene("bulbs");
  await W.step("Add A Bulb with no name/type", async () => { await W.tap("animal", { id: "rex" }); await W.tap("bulbadd", { id: "rex" }); await W.tap("save"); });
  W.note("bulb sheet: " + T.sheet().slice(0, 300));
  await W.step("Add A Bulb (first type, Arcadia, 6 months)", async () => { const t = T.$('#sheethost [data-act="pickbt"]'); if (t) { t.click(); await sleep(40); } W.fill("b_brand", "Arcadia"); W.fill("b_mon", "6"); await W.tap("save", {}, 100); });
  await W.close();
  const bulbs = () => (rec(T, "rex") || {}).bulbs || [];
  W.note("bulbs: " + J(bulbs()));
  const b0 = bulbs()[0];
  if (b0) {
    await W.step("Bulb Changed", () => W.tap("bulbchg", { id: "rex", b: b0.id }, 100));
    await W.step("Undo Bulb Changed", () => W.undo());
    await W.step("Edit bulb → brand 'ReptiSun' → Save", async () => { await W.tap("bulbedit", { id: "rex", b: b0.id }); W.fill("b_brand", "ReptiSun"); await W.tap("save", {}, 100); });
    await W.close();
    await W.step("Edit bulb → Save unchanged", async () => { await W.tap("bulbedit", { id: "rex", b: b0.id }); await W.tap("save", {}, 100); });
    await W.close();
    await W.step("Remove bulb (from Edit)", async () => { await W.tap("bulbedit", { id: "rex", b: b0.id }); await W.tap("delbulb", { id: "rex", b: b0.id }); await W.tap("delbulb", { id: "rex", b: b0.id }); });
    await W.close();
  }
  W.scene("today");
  T.setNow(DAY("2026-12-27")); T.R.refresh && T.R.refresh(); await sleep(60);
  await W.step("Today (3 days on)", () => W.tap("tab", { t: "today" }));
  W.note("today: " + appText(T).slice(0, 400));
  const gname = ((rec(T, "rex") || {}).gear || [])[0];
  if (gname) await W.step(`Today: ${gname.name} ✓`, () => W.tap("gearrep", { id: "rex", g: gname.name }, 100));
  await W.step("Undo gear ✓", () => W.undo());
  await W.step("Today: own care Done", () => W.tap("caredone", { id: "rex", care: (((rec(T, "rex") || {}).careOwn || [])[0] || {}).k || "own_perch_check" }, 100));
  W.note("gear now: " + J((rec(T, "rex") || {}).gear) + " · careOwn " + J((rec(T, "rex") || {}).careOwn));
}

async function s5(T) { // freezer
  const W = walker(T, "freezer", out, how); W.scene("sizes");
  await addRex(W, T, { a_feed: "7" });
  await W.step("Add A Feeder Size with no name", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:freezer"); await W.tap("fzadd"); await W.tap("save"); });
  await W.step("… count 'lots'", async () => { W.fill("z_name", "Small Rat"); W.fill("z_qty", "lots"); await W.tap("save"); });
  await W.step("… Small Rat 10, Warn At 3", async () => { W.fill("z_qty", "10"); W.fill("z_low", "3"); await W.tap("save", {}, 100); });
  await W.close();
  const fz = () => T.R.db.lists.freezer.map((x) => JSON.parse(x.description));
  const f0 = fz()[0] || {};
  W.note("freezer: " + J(fz()));
  await W.step("Bought → 5 for $12.50", async () => { await W.tap("fzbuy", { id: f0.id }); W.fill("z_qty", "5"); W.fill("z_price", "12.50"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Bought → 0", async () => { await W.tap("fzbuy", { id: f0.id }); W.fill("z_qty", "0"); await W.tap("save"); });
  await W.close(); if (L.sheetOpen(T)) await W.close();
  await W.step("Recount → 12", async () => { await W.tap("fzcount", { id: f0.id }); W.fill("z_qty", "12"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Edit Rex: Freezer Feeder Small Rat", async () => { await W.tap("animal", { id: "rex" }); await W.tap("editanimal", { id: "rex" }); await pickSel(T, "a_fz", f0.id); await W.tap("save"); });
  await W.close();
  await W.step("✓ Fed pulls one", () => W.tap("quickfeed", { id: "rex" }, 100));
  W.note("count: " + (T.R.model.freezer[0] || {}).count);
  await W.step("Undo the feed (puts it back?)", () => W.undo());
  W.note("count after undo: " + (T.R.model.freezer[0] || {}).count);
  await W.step("Edit size → name 'Small Rats', warn 2", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:freezer"); await W.tap("fzedit", { id: f0.id }); W.fill("z_name", "Small Rats"); W.fill("z_low", "2"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Edit size → No Longer Used", async () => { await W.tap("fzedit", { id: f0.id }); const u = T.$("#z_unused"); if (u) { u.checked = true; u.dispatchEvent(new T.w.Event("change", { bubbles: true })); } await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Use Again", () => W.tap("fzunhide", { id: f0.id }, 100));
  W.note("freezer screen: " + appText(T).slice(0, 300));
}

async function s6(T) { // supplies
  const W = walker(T, "supplies", out, how); W.scene("supplies");
  await W.step("Add A Supply with no name", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:supplies"); await W.tap("supadd"); await W.tap("save"); });
  await W.step("… Calcium With D3, expires 2027-03-01", async () => { W.fill("u_name", "Calcium With D3"); W.fill("u_exp", "2027-03-01"); await W.tap("save", {}, 100); });
  await W.close();
  const sup = () => T.R.db.lists.supplies.map((x) => JSON.parse(x.description));
  const s0 = sup()[0] || {};
  await W.step("Level → Low", () => W.tap("suplevel", { id: s0.id, v: "low" }, 100));
  await W.step("Level → Out", () => W.tap("suplevel", { id: s0.id, v: "out" }, 100));
  await W.step("Undo", () => W.undo());
  await W.step("Edit → Save unchanged", async () => { await W.tap("supedit", { id: s0.id }); await W.tap("save"); });
  await W.close();
  await W.step("Edit → name 'Calcium + D3'", async () => { await W.tap("supedit", { id: s0.id }); W.fill("u_name", "Calcium + D3"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Today shows it low?", () => W.tap("tab", { t: "today" }));
  W.note("today: " + appText(T).slice(0, 250));
  await W.step("Delete (2 taps)", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:supplies"); await W.tap("supedit", { id: s0.id }); await W.tap("delsup", { id: s0.id }); await W.tap("delsup", { id: s0.id }); });
  await W.step("Undo delete", () => W.undo());
  W.note("supplies: " + J(sup().map((s) => [s.name, s.level])));
}

async function s7(T) { // live feeder cultures
  const W = walker(T, "cultures", out, how); W.scene("cultures");
  await W.step("Freezer & Feeders → Add A Culture", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:freezer"); await W.tap("cfadd"); });
  W.note("culture sheet: " + T.sheet().slice(0, 250));
  await W.step("… Save with no name", () => W.tap("save"));
  await W.step("… Dubia, care every 7", async () => { W.fill("cf_name", "Dubia"); W.fill("cf_care", "7"); await W.tap("save", {}, 100); });
  await W.close();
  const cf = () => (T.R.db.settings.cultures || T.R.db.settings.feeders || []);
  W.note("settings keys: " + Object.keys(T.R.db.settings).join(",") + " · cultures " + J(cf()).slice(0, 200));
  const c0 = (Array.isArray(cf()) ? cf()[0] : null) || {};
  const id = c0.id || (T.$('[data-act="cfcare"]') || { dataset: {} }).dataset.id;
  await W.step("Culture cared for", () => W.tap("cfcare", { id }, 100));
  await W.step("Culture level Low", () => W.tap("cflevel", { id, v: "low" }, 100));
  await W.step("Edit culture → Save unchanged", async () => { await W.tap("cfedit", { id }); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Delete culture (2 taps)", async () => { await W.tap("cfedit", { id }); await W.tap("cfdel", { id }); await W.tap("cfdel", { id }); });
  await W.close();
  W.note("freezer & feeders: " + appText(T).slice(0, 200));
}

const MALE82 = "Pastel Enchi Clown Het Pied Proven Male From Bob Smith Reptiles Phoenix (2024) #12";
async function s8(T, male) { // breeding: pairing, clutch, candle, loss, hatch, Make All
  const W = walker(T, "breeding", out, how); W.scene(male.length > 60 ? "long father" : "father " + male);
  await W.step("Pairing for Luna", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:breeding"); await W.tap("brpairnew", { id: "luna" }, 120); await pickSel(T, "b_sire", male === "Atlas" ? "atlas" : "__other"); if (male !== "Atlas") W.fill("b_sirename", male); W.fill("b_date", "2026-09-01"); await W.tap("save", {}, 120); });
  await W.close();
  await W.step("Clutch: 6 eggs", async () => { await W.tap("brclutchnew", { id: "luna" }, 120); W.note("clutch Father: " + J((T.$("#b_sire") || {}).value) + " / " + J(((T.$("#b_sirename") || {}).value || "").length)); W.fill("b_count", "6"); W.fill("b_date", "2026-10-01"); await W.tap("save", {}, 120); });
  await W.close();
  const c = logs(T).find((e) => e.type === "clutch");
  if (!c) { W.note("no clutch"); return; }
  await W.step("Clutch page", () => W.tap("brclutch", { id: c.id }, 100));
  W.note("clutch page: " + appText(T).slice(0, 260));
  await W.step("Candled: 1 slug", async () => { await W.tap("brcandle", { id: c.id }, 100); W.fill("b_n", "1"); W.fill("b_count", "1"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Egg Loss: 1", async () => { await W.tap("brloss", { id: c.id }, 100); W.fill("b_count", "1"); W.fill("b_n", "1"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Hatched: 9 (more than left)", async () => { await W.tap("brhatch", { id: c.id }, 100); W.fill("b_count", "9"); W.fill("b_date", "2026-12-01"); await W.tap("save", {}, 100); });
  await W.step("Hatched: 2", async () => { W.fill("b_count", "2"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Make All hatchlings", async () => { await W.tap("brhatchlings", { id: c.id }, 120); await W.tap("brmakeall", {}, 200); });
  await W.close();
  const kids = T.R.model.animals.filter((a) => a.id !== "luna" && a.id !== "atlas");
  W.note(`hatchlings: ${kids.length} · ${kids.map((a) => `${a.name} sire ${J((rec(T, a.id) || {}).sireName)} lineage ${J(((rec(T, a.id) || {}).lineage || "").length)}`).join("; ")}`);
  await W.step("Edit the clutch entry → Save unchanged", async () => { await W.tap("bredit", { id: c.id }, 100); await W.tap("save", {}, 100); });
  await W.close();
}

async function s9(T) { // Money
  const W = walker(T, "money", out, how); W.scene("money");
  await addRex(W, T, { a_feed: "7" });
  await W.step("Money tab (empty)", () => W.tap("tab", { t: "money" }));
  W.note("money: " + appText(T).slice(0, 300));
  await W.step("Purchase → Save empty", async () => { await W.tap("purchase"); await W.tap("save"); });
  await W.step("Purchase → price 'abc'", async () => { W.fill("m_what", "Substrate"); W.fill("m_price", "abc"); await W.tap("save"); });
  await W.step("Purchase → price -4", async () => { W.fill("m_price", "-4"); await W.tap("save"); });
  await W.step("Purchase → Substrate $24.99", async () => { W.fill("m_price", "24.99"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Purchase → Cancel after typing", async () => { await W.tap("purchase"); W.fill("m_what", "Lamp"); await W.tap("close"); });
  if (L.sheetOpen(T)) await W.close();
  await W.step("Sale → Rex $150, Archive As Sold", async () => { await W.tap("sale"); W.note("sale sheet: " + T.sheet().slice(0, 300)); W.fill("m_what", "Rex"); await pickSel(T, "m_animal", "rex"); W.fill("m_price", "150"); W.fill("m_buyer", "Sam"); const a = T.$("#m_arch"); if (a && !a.checked) { a.checked = true; a.dispatchEvent(new T.w.Event("change", { bubbles: true })); } await W.tap("save", {}, 120); });
  await W.close();
  W.note("money after: " + appText(T).slice(0, 400));
  await W.step("Month ← (Nov)", async () => { const b = T.$('#app [data-act="kmonth"]'); if (b) { b.click(); await sleep(60); } else how.push("[money] kmonth: NOT ON SCREEN"); });
  W.note("money Nov: " + appText(T).slice(0, 200));
  await W.step("Month → (Dec)", async () => { const b = T.$$('#app .k-month [data-act="kmonth"]').pop(); if (b) { b.click(); await sleep(60); } });
  await W.step("See All Money", () => W.tap("moneyall"));
  W.note("all money: " + appText(T).slice(-300));
  const sale = logs(T).find((l) => l.type === "sale") || {}, exp = logs(T).find((l) => l.type === "expense");
  await W.step("Edit the purchase → $30 → Save", async () => { await W.tap("editlog", { uid: exp.uid }); W.fill("e_price", "30"); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Edit the sale → Save unchanged", async () => { await W.tap("editlog", { uid: sale.uid }); await W.tap("save", {}, 100); });
  await W.close();
  await W.step("Delete the purchase (2 taps)", async () => { await W.tap("tab", { t: "money" }); await W.tap("moneyall"); await W.tap("dellog", { uid: exp.uid }); await W.tap("dellog", { uid: exp.uid }); });
  await W.step("Undo", () => W.undo());
  W.note("Rex archived: " + J((rec(T, "rex") || {}).archived) + " forSale " + J((rec(T, "rex") || {}).forSale));
  W.note("chart/breakdown present: " + J({ chart: !!T.$("#app .k-chart"), breakdown: !!T.$("#app .k-breakdown"), tiles: T.$$("#app .k-stats .k-stat, #app .k-money .k-stat").length }));
}

async function s10(T) { // search, list / photo cards, detail page, More, ⋮
  const W = walker(T, "screens", out, how); W.scene("search");
  await addRex(W, T, { a_feed: "7", a_prey: "Small Rat", a_morph: "Pastel" });
  await W.tap("quickfeed", { id: "rex" }, 80);
  await W.step("Search 'pastel'", async () => { await W.tap("tab", { t: "animals" }); await W.tap("search"); W.fill("q_text", "pastel"); await sleep(120); });
  W.note("results: " + ((T.$("#q_res") || {}).textContent || "").slice(0, 200));
  await W.step("Search 'small rat'", async () => { W.fill("q_text", "small rat"); await sleep(120); });
  W.note("results: " + ((T.$("#q_res") || {}).textContent || "").slice(0, 200));
  await W.step("Search 'zzzz'", async () => { W.fill("q_text", "zzzz"); await sleep(120); });
  W.note("results: " + ((T.$("#q_res") || {}).textContent || "").slice(0, 200));
  await W.step("Search 'rex' → open it", async () => { W.fill("q_text", "rex"); await sleep(120); const r = T.$('#q_res [data-act="srani"]'); if (r) { r.click(); await sleep(80); } else how.push("[screens] srani: NOT ON SCREEN"); });
  W.note("page: " + ((T.$("#ptitle") || {}).textContent || ""));
  W.scene("views");
  await W.step("Photo Cards", async () => { await W.tap("tab", { t: "animals" }); const b = T.$('[data-kview="cards"]'); if (b) { b.click(); await sleep(60); } else how.push("[screens] kview cards: NOT ON SCREEN"); });
  W.note("cards shown: " + T.$$("#app .k-pcard").length + " rows " + T.$$("#app .k-row.k-card").length);
  W.scene("detail");
  for (const t of ["overview", "growth", "history", "photos", "details"]) { await W.step(`tab ${t}`, async () => { await W.tap("animal", { id: "rex" }); await W.tap("atab", { t }); }); W.note(`${t}: ` + appText(T).slice(0, 240)); }
  W.note("tiles: " + T.$$("#app .k-tiles > *").map((x) => x.textContent.replace(/\s+/g, " ").trim()).join(" | "));
  W.note("pills: " + T.$$("#app .k-pills button").map((x) => x.textContent.replace(/\s+/g, " ").trim()).join(" | "));
  await W.step("+ Log on the animal page", () => W.tap("log", {}, 80));
  W.note("sheet: " + ((T.$("#shtitle") || {}).textContent || "closed"));
  await W.close();
  W.scene("menus");
  await W.step("⋮ More Options", async () => { await W.tap("tab", { t: "animals" }); await W.tap("mainmenu"); });
  const rows = T.$$('#sheethost [data-act="menugo"]').map((b) => b.dataset.v);
  W.note("⋮ rows: " + rows.join(", "));
  await W.close();
  for (const v of rows) { await W.step(`⋮ → ${v}`, async () => { await W.tap("tab", { t: "animals" }); await W.tap("mainmenu"); await W.tap("menugo", { v }); }); W.note(`${v}: ` + (L.sheetOpen(T) || T.$("#sheethost .sheet") ? "sheet " + ((T.$("#shtitle") || {}).textContent || "") : "screen " + ((T.$("#ptitle") || {}).textContent || ""))); await W.close(); }
  await W.step("More tab", () => W.tap("tab", { t: "more" }));
  const mrows = T.$$('#app [data-act^="more:"]').map((b) => b.dataset.act);
  W.note("More rows: " + mrows.join(", "));
  for (const m of mrows) { await W.step(m, async () => { await W.tap("tab", { t: "more" }); await W.tap(m); }); W.note(`${m}: ` + (T.$("#sheethost .sheet") ? "sheet " + ((T.$("#shtitle") || {}).textContent || "") : "screen " + ((T.$("#ptitle") || {}).textContent || "")) + " · " + appText(T).slice(0, 120)); await W.close(); }
}

async function s11(T) { // free limit and Pro locks (no Pro)
  const W = walker(T, "free", out, how); W.scene("limit");
  for (const n of ["A1", "A2", "A3", "A4", "A5"]) await W.step(`Add ${n}`, async () => { await W.tap("tab", { t: "animals" }); await W.tap("addanimal"); W.fill("a_name", n); await W.tap("save", {}, 80); });
  await W.step("Add a 6th", async () => { await W.tap("tab", { t: "animals" }); await W.tap("addanimal"); });
  W.note("sheet: " + T.sheet().slice(0, 300));
  await W.close();
  await W.step("Archive A1 → add A6", async () => { await W.tap("animal", { id: "a1" }); await W.tap("atab", { t: "details" }); await W.tap("archive", { id: "a1" }); await W.tap("archive", { id: "a1" }); await W.tap("tab", { t: "animals" }); await W.tap("addanimal"); W.fill("a_name", "A6"); await W.tap("save", {}, 80); });
  await W.step("Bring A1 back (over the limit)", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:archived"); await W.tap("unarchive", { id: "a1" }); });
  W.note("sheet: " + T.sheet().slice(0, 300));
  await W.close();
  await W.step("Samples with 5 animals", async () => { await L.act(T, "samples", {}, 150); });
  W.note("active (not samples): " + T.R.model.active.filter((a) => !a.sample).length + " · all " + T.R.model.active.length);
  await W.step("Pro test switch on", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:pro"); await W.tap("protest", {}, 80); });
  await W.close();
  await W.step("Add a 6th with Pro", async () => { await W.tap("tab", { t: "animals" }); await W.tap("addanimal"); W.fill("a_name", "A7"); await W.tap("save", {}, 80); });
  W.note("active now: " + T.R.model.active.filter((a) => !a.sample).length);
}

async function s12(T) { // backup, Restore, Undo Restore, Hand Over, Import A Spreadsheet
  const W = walker(T, "backup", out, how); W.scene("export");
  await addRex(W, T, { a_feed: "7", a_prey: "Small Rat" });
  await W.tap("quickfeed", { id: "rex" }, 80);
  await W.step("Save Backup File", async () => { await W.tap("tab", { t: "more" }); await W.tap("more:backup"); await W.tap("export", {}, 200); });
  const bk = T.w.__lastDownload; W.note("file: " + (bk && bk.name) + " · " + (bk && bk.text ? bk.text.length + " chars" : "none"));
  await W.step("Hand Over Rex's Records", async () => { await W.tap("animal", { id: "rex" }); await W.tap("atab", { t: "details" }); await W.tap("handover", { id: "rex" }, 200); });
  const ho = T.w.__lastDownload; W.note("records file: " + (ho && ho.name));
  return { bk: bk && bk.text, ho: ho && ho.text };
}
async function s12b(T, files) {
  const W = walker(T, "backup", out, how); W.scene("restore");
  await W.step("Restore the backup (sheet)", async () => { T.R.importText(files.bk); await sleep(100); });
  W.note("restore sheet: " + T.sheet().slice(0, 300));
  await W.step("Restore → Save", () => W.tap("save", {}, 300));
  W.note("animals: " + T.R.model.animals.map((a) => a.name).join(", ") + " · logs " + T.R.db.lists.log.length);
  await W.step("Undo Restore", async () => { await W.undo(); await sleep(300); });
  W.note("animals after undo: " + T.R.model.animals.map((a) => a.name).join(", "));
  W.scene("hand over");
  await W.step("Open the records file", async () => { T.R.importText(files.ho); await sleep(100); });
  W.note("hand over sheet: " + T.sheet().slice(0, 300));
  await W.step("Add Rex", () => W.tap("save", {}, 200));
  W.note("animals: " + T.R.model.animals.map((a) => `${a.name} (${a.logs.length} entries)`).join(", "));
  await W.step("Open the records file again → Save (tap 1)", async () => { T.R.importText(files.ho); await sleep(100); await W.tap("save", {}, 150); });
  await W.close();
  W.scene("spreadsheet");
  const csv = "Name,Species,Sex,Morph,Weight (g)\nNoodle,Ball Python,Male,Pastel,850\nPancake,Leopard Gecko,F,,52\n";
  await W.step("Import A Spreadsheet (2 animals)", async () => { await T.R.addFileBytes("animals.csv", new TextEncoder().encode(csv)); await sleep(150); });
  W.note("import sheet: " + T.sheet().slice(0, 300));
  await W.step("Import → Save", () => W.tap("save", {}, 200));
  W.note("animals: " + T.R.model.animals.map((a) => a.name).join(", "));
  const log = "Date,Animal,Type,Prey,Weight\n12/01/2026,Noodle,Feed,Small Rat,\n12/05/2026,Noodle,Weight,,860\n";
  await W.step("Import A Spreadsheet (a log)", async () => { await T.R.addFileBytes("log.csv", new TextEncoder().encode(log)); await sleep(150); });
  W.note("import sheet: " + T.sheet().slice(0, 300));
  await W.step("Import → Save", () => W.tap("save", {}, 200));
  W.note("Noodle entries: " + ((T.R.model.animals.find((a) => a.name === "Noodle") || {}).logs || []).map((l) => l.d.type + " " + l.d.date).join(", "));
}

async function s13(T) { // Pet Sitter Sheet, trips
  const W = walker(T, "sitter", out, how); W.scene("sitter");
  await addRex(W, T, { a_feed: "7" });
  await W.step("Pet Sitter Sheet → Save untouched", async () => { T.R.openSitter(); await sleep(300); const b = T.$("#stsave"); if (b) { b.click(); await sleep(200); } });
  W.note("trip after untouched save: " + J(T.R.db.settings.sitter && T.R.db.settings.sitter.trip) + " away " + J(T.R.db.settings.away));
  await W.step("Pet Sitter Sheet → trip Dec 25-31, sitter feeds", async () => { T.R.openSitter(); await sleep(300); { const a = T.$("#st_away"); if (a && !a.checked) { a.checked = true; a.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(40); } } W.fill("st_from", "2026-12-25"); W.fill("st_to", "2026-12-31"); const b = T.$("#stsave"); if (b) { b.click(); await sleep(200); } });
  W.note("sitter: " + J(T.R.db.settings.sitter || {}).slice(0, 240));
  T.setNow(DAY("2026-12-27")); T.R.refresh && T.R.refresh(); await sleep(60);
  await W.step("Today during the trip", () => W.tap("tab", { t: "today" }));
  W.note("today: " + appText(T).slice(0, 300));
  await W.step("I'm Away on", () => W.tap("awayon", {}, 80));
  await W.step("I'm Back", () => W.tap("awayoff", {}, 80));
  W.note("away: " + J(T.R.db.settings.away));
}

(async () => {
  const boots = [];
  const B = async (store) => { const T = await L.boot({ store, now: DAY("2026-12-24") }); boots.push(T); return T; };
  await s1(await B({}));
  await s2(await B(pro()));
  await s3(await B(pro()));
  await s4(await B(pro()));
  await s5(await B(pro()));
  await s6(await B(pro()));
  await s7(await B(pro()));
  const luna = { id: "luna", name: "Luna", species: "Ball Python", sex: "Female", group: "snake", feedDays: 7, acquired: "2024-01-01", updated: 1, v: 1 };
  const atlas = { id: "atlas", name: "Atlas", species: "Ball Python", sex: "Male", group: "snake", feedDays: 7, acquired: "2024-01-01", updated: 1, v: 1 };
  for (const m of ["Atlas", "Zeus", MALE82]) await s8(await B(pro({ animals: [item("Luna", luna, "u-luna"), item("Atlas", atlas, "u-atlas")] })), m);
  await s9(await B(pro()));
  await s10(await B(pro()));
  await s11(await B({}));
  const files = await s12(await B(pro()));
  await s12b(await B(pro()), files);
  await s13(await B(pro()));
  const errs = boots.flatMap((T, i) => T.errors.map((e) => `boot ${i}: ${e}`));
  out.push(`thrown errors in all boots: ${errs.length}${errs.length ? "\n  " + errs.join("\n  ").slice(0, 3000) : ""}`);
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `r11-walk-${TAG}.txt`), out.join("\n") + "\n");
  fs.writeFileSync(path.join(OUT, `r11-walk-${TAG}-how.txt`), how.join("\n") + "\n");
  console.log(out.length + " lines");
  process.exit(0);
})().catch((e) => { console.error(e); const OUT = path.join(__dirname, "..", "..", "out"); fs.writeFileSync(path.join(OUT, `r11-walk-${TAG}.txt`), out.join("\n") + "\nCRASH " + (e && e.stack) + "\n"); process.exit(1); });
