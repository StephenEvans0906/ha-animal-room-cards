// D9 part C: the Reptiles dashboard card (cards/reptile-room-card.js) on the test rig's stand-in Home Assistant
// (card-rig.js, a copy of test/reptile-rig.js). Step 1: junk in every box of Edit Animal, Add An Animal, Weigh, the Log
// form, the Freezer form and Supplies. Steps 2 and 3: the old shapes (oldseed.js) drawn, each animal's popup read, then
// Edit Animal saved without changes and with one change, with every field that changed or went away.
// Run: REPO=<checkout> node c4-card.js   (output out/c4-card.txt)
const fs = require("fs"), path = require("path");
const R = require("./card-rig.js");
const S = require("./oldseed.js");
const lines = []; const say = (s) => { lines.push(s); };
const NUM = ["abc", "75g", "1,5", "½", "-3", "0", "99999999", "🐍", "   ", "12/26", "4\n5", "0x10", "1e3", "1 5"];
const TEXT = ["🐍🦎", "   ", "line1\nline2", "<b>x</b>"];
const DATE = ["12/26", "2026-02-30", "2099-01-01", "2026-12-20"];
const toItems = (arr) => arr.map((x) => ({ uid: x.uid, summary: x.summary, description: JSON.parse(x.description) }));
const short = (v) => { const s = v === undefined ? "(not saved)" : JSON.stringify(v); return s.length > 70 ? s.slice(0, 60) + `…(${s.length})` : s; };
const animalAfter = (h, uid) => { const it = h.data["todo.reptiles"].find((i) => i.uid === uid); return it ? JSON.parse(it.description) : null; };
const pathGet = (o, p) => p.split(".").reduce((v, k) => (v == null ? undefined : v[k]), o);
async function editCase(label, field, set, key, prep, uid = "a1", add = false) {
  for (const junk of set) {
    const h = R.make(R.SEED()); await h.ready();
    if (add) { await h.click("#addanimal"); h.set("ed_name", "Tst" + Math.random().toString(36).slice(2, 6)); }
    else { await h.click(`[data-open='${uid}']`); await h.click("#editbtn"); }
    if (prep) prep(h);
    const el = h.$(field); if (!el) { say(`${label} ${field}: no field`); return; }
    h.set(field, junk); const box = el.value;
    const before = JSON.stringify(h.data["todo.reptiles"]), n0 = h.toasts.length;
    await h.click("#edsave", 40);
    const after = h.data["todo.reptiles"], changed = JSON.stringify(after) !== before;
    const rec = add ? (changed ? JSON.parse(after[after.length - 1].description) : null) : animalAfter(h, uid);
    const t = h.toasts.slice(n0).map((x) => x.message).join(" | ");
    say(`${label} · ${field} · ${JSON.stringify(junk)} (box ${JSON.stringify(box)}) → ${/^⚠️/.test(t) ? "REFUSED " + t : changed ? "SAVED" : "no change"} · stored ${changed ? short(pathGet(rec, key)) : "(not saved)"}`);
  }
}
async function logCase(label, ev, field, set, key, prep, btn = "#logbtn") {
  for (const junk of set) {
    const h = R.make(R.SEED()); await h.ready();
    await h.click("[data-open='a1']");
    if (ev) { h.set("ev", ev); await h.tick(); }
    if (prep) prep(h);
    const el = h.$(field); if (!el) { say(`${label} ${field}: no field`); return; }
    h.set(field, junk); const box = el.value;
    const n = h.logs().length, n0 = h.toasts.length;
    await h.click(btn, 40);
    if (h.logs().length === n && /Tap .* Again/i.test(h.last())) { h.advance(800); h.set(field, junk); await h.click(btn, 40); }
    const t = h.toasts.slice(n0).map((x) => x.message).join(" | "), saved = h.logs().length > n;
    say(`${label} · ${field} · ${JSON.stringify(junk)} (box ${JSON.stringify(box)}) → ${saved ? "SAVED" : /^⚠️/.test(t) ? "REFUSED " + t : "not saved: " + t} · stored ${saved ? short(pathGet(h.logs().pop(), key)) : "(not saved)"}`);
  }
}
async function fzCase(label, field, set, key, btn) {
  for (const junk of set) {
    const h = R.make(R.SEED()); await h.ready();
    await h.click("#fzopen"); if (field !== "fzqty") h.set("fzqty", "5");
    const el = h.$(field); if (!el) { say(`${label} ${field}: no field`); return; }
    h.set(field, junk); const box = el.value; const n = h.logs().length, n0 = h.toasts.length;
    await h.click(btn, 40);
    const t = h.toasts.slice(n0).map((x) => x.message).join(" | "), saved = h.logs().length > n;
    say(`${label} · ${field} · ${JSON.stringify(junk)} (box ${JSON.stringify(box)}) → ${saved ? "SAVED" : /^⚠️/.test(t) ? "REFUSED " + t : "not saved: " + t} · stored ${saved ? short(pathGet(h.logs().pop(), key)) : "(not saved)"}`);
  }
}
async function supCase(label, field, set, key) {
  for (const junk of set) {
    const h = R.make(R.SEED()); await h.ready();
    await h.click("#supopen"); await h.click("#supadd"); if (field !== "sup_name") h.set("sup_name", "Mulch" + Math.random().toString(36).slice(2, 5));
    const el = h.$(field); if (!el) { say(`${label} ${field}: no field`); return; }
    h.set(field, junk); const box = el.value; const n0 = h.toasts.length, L0 = (h.data["todo.reptile_supplies"] || []).length;
    await h.click("#supsave", 40);
    const t = h.toasts.slice(n0).map((x) => x.message).join(" | "), L = h.data["todo.reptile_supplies"] || [], saved = L.length > L0;
    say(`${label} · ${field} · ${JSON.stringify(junk)} (box ${JSON.stringify(box)}) → ${saved ? "SAVED" : /^⚠️/.test(t) ? "REFUSED " + t : "not saved: " + t} · stored ${saved ? short(pathGet(JSON.parse(L[L.length - 1].description), key)) : "(not saved)"}`);
  }
}
(async () => {
  say("==== Step 1: junk in every box of the Reptiles card");
  await editCase("Edit Animal", "ed_feedDays", NUM, "feedDays");
  await editCase("Edit Animal", "ed_pmin", NUM, "preyPct", (h) => h.set("ed_pmax", "15"));
  await editCase("Edit Animal", "ed_t_tDay_0", NUM, "tgt.tDay", (h) => h.set("ed_t_tDay_1", "90"));
  await editCase("Edit Animal", "ed_t_rhNight_1", NUM, "tgt.rhNight", (h) => h.set("ed_t_rhNight_0", "60"));
  await editCase("Edit Animal", "ed_t_dayStart", NUM, "tgt.dayStart", (h) => h.set("ed_t_dayEnd", "19"));
  await editCase("Edit Animal", "ed_care_mist", NUM, "care.mist");
  await editCase("Edit Animal", "ed_gevery_0", NUM, "gear.0.every", (h) => h.set("ed_gname_0", "UVB Bulb"));
  await editCase("Edit Animal", "ed_qDays", NUM, "qDays", (h) => h.set("ed_qSince", "2026-12-01"));
  await editCase("Edit Animal", "ed_price", NUM, "price");
  await editCase("Edit Animal", "ed_acquired", DATE, "acquired");
  await editCase("Edit Animal", "ed_sex", TEXT, "sex");
  await editCase("Edit Animal", "ed_tempDay", TEXT.concat(["88-90°F warm hide"]), "tempDay");
  await editCase("Edit Animal", "ed_humidity", TEXT.concat(["55-65%"]), "humidity");
  await editCase("Edit Animal", "ed_notes", TEXT, "notes");
  await editCase("Add An Animal", "ed_feedDays", NUM, "feedDays", null, null, true);
  await editCase("Add An Animal", "ed_name", TEXT, "name", null, null, true);
  await logCase("Weigh", null, "wq", NUM, "grams", null, "#wbtn");
  await logCase("Log Fed", "feed", "fg", NUM, "preyG");
  await logCase("Log Fed", "feed", "fprey", TEXT, "prey");
  await logCase("Log Weight", "weight", "fg", NUM, "grams");
  await logCase("Log Note", "note", "fdate", DATE, "date", (h) => h.set("fnote", "x"));
  await logCase("Log Note", "note", "fnote", TEXT, "note");
  await logCase("Log Medication", "med", "fdays", NUM, "days", (h) => h.set("fwhat", "Baytril"));
  await fzCase("Freezer Bought", "fzqty", NUM, "qty", "#fzbuy");
  await fzCase("Freezer Bought", "fzprice", NUM, "price", "#fzbuy");
  await fzCase("Freezer Recount", "fzqty", NUM, "qty", "#fzcount");
  await fzCase("Freezer Bought", "fzdate", DATE, "date", "#fzbuy");
  await supCase("Add Supply", "sup_qty", NUM, "qty");
  await supCase("Add Supply", "sup_low", NUM, "low");
  await supCase("Add Supply", "sup_expires", DATE, "expires");

  say("\n==== Steps 2 and 3: the old shapes on the card");
  const seed = { "todo.reptiles": toItems(S.ANIMALS()), "todo.reptile_log": toItems(S.LOG()), "todo.reptile_freezer": toItems(S.FREEZER()), "todo.reptile_supplies": toItems(S.SUPPLIES()) };
  let errs = [];
  const h = R.make(seed); h.w.addEventListener("error", (e) => errs.push(String(e.message))); await h.ready(); await h.tick(60);
  const main = h.text(); say(`main page: ${main.slice(0, 1500)}`);
  if (/NaN|undefined|Invalid/.test(main)) say(`   !! main page shows ${main.match(/NaN|undefined|Invalid Date/g)}`);
  for (const it of seed["todo.reptiles"]) {
    await h.click(`[data-open='${it.uid}']`).catch((e) => say(`   ${it.summary}: ${e.message}`));
    const m = h.modal(); say(`\n== ${it.summary} popup: ${m.slice(0, 1400)}`); if (/NaN|undefined|Invalid/.test(m)) say(`   !! popup shows ${m.match(/NaN|undefined|Invalid Date/g)}`);
    if (h.q("#close")) await h.click("#close");
  }
  say(`errors while drawing: ${JSON.stringify(errs)}`);
  for (const pass of ["no changes", "Notes changed"]) {
    say(`\n== Edit Animal on the card, saved with ${pass}`);
    const h2 = R.make({ "todo.reptiles": toItems(S.ANIMALS()), "todo.reptile_log": toItems(S.LOG()), "todo.reptile_freezer": toItems(S.FREEZER()) }); await h2.ready();
    for (const it of h2.data["todo.reptiles"].slice()) {
      const b = JSON.parse(it.description);
      try { await h2.click(`[data-open='${it.uid}']`); await h2.click("#editbtn"); } catch (e) { say(`${it.summary}: ${e.message}`); continue; }
      const shown = Object.fromEntries(h2.qa("input,textarea,select").filter((e) => e.id && e.id.startsWith("ed_") && (e.type === "checkbox" ? e.checked : e.value)).map((e) => [e.id, e.type === "checkbox" ? e.checked : e.value]));
      if (pass !== "no changes") h2.set("ed_notes", (h2.$("ed_notes").value + " Checked.").trim());
      const n0 = h2.toasts.length; await h2.click("#edsave", 40);
      const a = JSON.parse(h2.data["todo.reptiles"].find((x) => x.uid === it.uid).description);
      const d = []; for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) { if (["updated", "v"].includes(k)) continue; if (!(k in a)) d.push(`${k}: ${JSON.stringify(b[k])} → (gone)`); else if (!(k in b)) d.push(`${k}: (new) ${JSON.stringify(a[k])}`); else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) d.push(`${k}: ${JSON.stringify(b[k])} → ${JSON.stringify(a[k])}`); }
      say(`${it.summary}: ${h2.toasts.slice(n0).map((x) => x.message).join(" | ") || "(no toast)"} · ${d.length ? d.join(" · ") : "nothing changed"}`);
      if (pass === "no changes") say(`   the form showed: ${JSON.stringify(shown).slice(0, 600)}`);
      if (h2.q("#close")) await h2.click("#close"); if (h2.q("#close")) await h2.click("#close");
    }
  }
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c4-card.txt"), lines.join("\n") + "\n");
  console.log("done", lines.length);
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c4-card.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
