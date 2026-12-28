// R6 part U (2): the dashboard cards' Edit screens saved with no change on records the apps carried over.
// - Reptiles card (cards/reptile-room-card.js): Edit Supply on a supply as the card/Corkbark saved it ({qty: 2, unit:
//   "bags"}) and as older data / the HA chat did ("2 bags", Expires "06/2027"); Edit Entry and Edit Animal on Corkbark's
//   carried-over records (out/state-cork-old-room.json: build 3541799, the same items Home Assistant holds after a sync).
// Every save is checked: the list is byte for byte the same and the toast says No Changes.
// Run: REPO=<checkout> node cards-nochange.js
const fs = require("fs"), path = require("path");
const rig = require("./card-rig.js");
const OUT = path.resolve(__dirname, "..");
const J = JSON.stringify, P = JSON.parse;
const out = [], say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = [];
const check = (ok, what, more) => { say(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) { fails.push(what); if (more) say("     " + String(more).slice(0, 900)); } };
(async () => {
  const TAG = process.env.TAG || "old-room"; // (R9: TAG=<old build> reads out/state-cork-<TAG>.json; the output says which)
  const st = P(fs.readFileSync(path.join(OUT, "out", `state-cork-${TAG}.json`), "utf8"));
  say(`# Reptiles card no-change saves on out/state-cork-${TAG}.json`);
  const L = (k) => P(st[`reptileroom/${k}.json`] || "[]");
  const sup = [{ uid: "s1", summary: "Repti Bark", status: "needs_action", description: J({ id: "sup-1", qty: 2, unit: "bags", updated: 1, v: 1 }) },
    { uid: "s2", summary: "Calcium", status: "needs_action", description: J({ id: "sup-2", qty: "2 bags", expires: "06/2027", updated: 1, v: 1 }) }];
  const r = rig.make({ "todo.reptiles": L("animals"), "todo.reptile_log": L("log"), "todo.reptile_freezer": L("freezer"), "todo.reptile_supplies": sup });
  await r.ready();
  const c = r.card, s = c._state;
  const snap = () => J(r.data);
  const last = () => r.last();
  // Edit Supply
  for (const x of sup) {
    Object.assign(s, { modal: "supplies", supEdit: null, open: null, editing: null, editLog: null }); c._render(); await r.tick(30);
    const b = c.shadowRoot.querySelector(`[data-supedit="${x.uid}"]`); if (!b) { say(`(no edit button for ${x.summary})`); continue; }
    b.click(); await r.tick(30);
    const shown = ["sup_name", "sup_qty", "sup_unit", "sup_low", "sup_expires", "sup_note"].map((id) => `${id}=${J((r.$(id) || {}).value)}`).join(" ");
    r.advance(5000); const before = snap(); await r.click("#supsave", 80);
    const after = r.data["todo.reptile_supplies"].find((y) => y.uid === x.uid);
    check(snap() === before && /No Changes/.test(last()), `Reptiles card Edit Supply ${x.summary} → Save, no change (${last()})`, `form ${shown}\n     ${x.description}\n  -> ${after && after.description}`);
  }
  // Edit Animal and Edit Entry on Corkbark's carried-over records
  for (const it of r.data["todo.reptiles"].slice()) {
    Object.assign(s, { modal: null, open: it.uid, editing: it.uid, editLog: null }); c._render(); await r.tick(30);
    if (!r.$("edsave")) { say(`(no Edit Animal for ${it.summary})`); continue; }
    r.advance(5000); const before = snap(); await r.click("#edsave", 80);
    check(snap() === before && /No Changes/.test(last()), `Reptiles card Edit Animal ${it.summary} → Save, no change (${last()})`, before === snap() ? "" : `${it.description.slice(0, 300)}\n  -> ${(r.data["todo.reptiles"].find((y) => y.uid === it.uid) || {}).description.slice(0, 300)}`);
  }
  for (const it of r.data["todo.reptile_log"].slice()) {
    const d = P(it.description), an = r.data["todo.reptiles"].find((a) => P(a.description).id === d.animalId);
    Object.assign(s, { modal: an ? null : "money", open: an ? an.uid : null, editing: null, editLog: it.uid, editLogEid: "todo.reptile_log" }); c._render(); await r.tick(30);
    if (!r.$("lesave")) { say(`(no Edit Entry for ${it.summary})`); continue; }
    r.advance(5000); const before = snap(); await r.click("#lesave", 80);
    check(snap() === before && /No Changes/.test(last()), `Reptiles card Edit Entry ${it.summary} → Save, no change (${last()})`, before === snap() ? "" : `${it.description.slice(0, 300)}\n  -> ${(r.data["todo.reptile_log"].find((y) => y.uid === it.uid) || {}).description.slice(0, 300)}`);
  }
  say(""); say("FAILS:"); say(fails.length ? fails.join("\n") : "(none)");
  fs.writeFileSync(path.join(OUT, "out", TAG === "old-room" ? "cards-nochange.txt" : `cards-nochange-${TAG}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
