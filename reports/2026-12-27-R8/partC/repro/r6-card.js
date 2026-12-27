// R6 part C, the Reptiles dashboard card: saves that change what wasn't touched, and two readers for one list.
//  1. Edit Entry (✏️ on a log line) saved with nothing typed, on entries in the shapes Home Assistant's chat and older
//     builds stored (oldseed.js, D9).
//  2. Supplies: an item saved by Corkbark (level ok / low / out) and one with text On Hand / Expires, read and saved.
// Run: REPO=<checkout> node r6-card.js   (output out/r6-card.txt)
const fs = require("fs"), path = require("path");
const CR = require("./card-rig.js");
const S = require("./oldseed.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const toItems = (a) => a.map((x) => ({ uid: x.uid, summary: x.summary, description: x.description }));
const IGN = new Set(["updated", "v"]);
const fdiff = (b, a) => { const o = []; for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) { if (IGN.has(k)) continue; if (!(k in a)) o.push(`${k}: ${JSON.stringify(b[k])} → (gone)`); else if (!(k in b)) o.push(`${k}: (new) ${JSON.stringify(a[k])}`); else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) o.push(`${k}: ${JSON.stringify(b[k])} → ${JSON.stringify(a[k])}`); } return o; };
(async () => {
  say("== 1. Edit Entry on the card, saved with nothing typed (old-shape entries)");
  for (const e of S.LOG()) {
    const d0 = JSON.parse(e.description);
    if (!d0.animalId) continue; // (general entries are edited from Money; the animal ones from the popup)
    const h = CR.make({ "todo.reptiles": toItems(S.ANIMALS()), "todo.reptile_log": toItems(S.LOG()), "todo.reptile_freezer": toItems(S.FREEZER()) }); await h.ready();
    const an = h.data["todo.reptiles"].find((x) => { const d = JSON.parse(x.description); return d.id === d0.animalId || (!d.id && "uid:" + x.uid === d0.animalId); });
    if (!an) { say(`${e.summary}: (its animal isn't listed under that id: skipped)`); continue; }
    await h.click(`[data-open='${an.uid}']`).catch(() => {});
    const btn = h.qa("[data-editlog]").find((b) => b.dataset.editlog === e.uid);
    if (!btn) { say(`${e.summary}: no ✏️ for it in ${an.summary}'s popup`); continue; }
    btn.click(); await h.tick(30);
    const shown = Object.fromEntries(h.qa("input,select").filter((x) => x.id && x.id.startsWith("le_")).map((x) => [x.id, x.value]));
    const n0 = h.toasts.length; await h.click("#lesave", 40);
    const after = JSON.parse(h.data["todo.reptile_log"].find((x) => x.uid === e.uid).description);
    const ch = fdiff(d0, after);
    say(`${e.summary}: ${h.toasts.slice(n0).map((x) => x.message).join(" | ") || "(no toast)"} · ${ch.length ? "WROTE " + ch.join(" · ") : "nothing changed"}\n     shown ${JSON.stringify(shown)}`);
  }
  say("\n== 2. Supplies on the card");
  const sup = [
    { uid: "s1", summary: "Cypress Mulch", description: { id: "mulch", name: "Cypress Mulch", level: "ok", expires: "2027-06-30" } },
    { uid: "s2", summary: "Calcium", description: { id: "calc", name: "Calcium", level: "out" } },
    { uid: "s3", summary: "Sphagnum", description: { id: "sph", name: "Sphagnum", qty: "2 bags", low: 1, expires: "06/2027" } },
    { uid: "s4", summary: "Paper Towels", description: { id: "pt", name: "Paper Towels", qty: 6, unit: "rolls", low: 2 } },
  ];
  const h = CR.make({ "todo.reptile_supplies": sup }); await h.ready();
  say(`   card reads: ${JSON.stringify(h.card._supplies().map((x) => ({ name: x.name, qty: x.qty, low: x.lowAt, isLow: x.isLow, expires: x.expires })))}`);
  say(`   main page: ${(h.text().match(/Supplies[^📦]*📦/) || [""])[0]}`);
  // Corkbark reads the same items
  const L = require("./lib.js");
  const T = await L.boot({ store: L.seedStore({ supplies: sup.map((x) => ({ ...x, description: JSON.stringify(x.description) })), settings: { pro: true } }) });
  say(`   Corkbark reads: ${JSON.stringify(T.R.model.supplies.map((x) => ({ name: x.name, level: x.level, expires: x.expires, qty: x.qty })))} · Today rows ${JSON.stringify(T.R.model.todayRows.filter((r) => r.kind === "supply").map((r) => r.text))}`);
  for (const uid of ["s1", "s3"]) {
    const h2 = CR.make({ "todo.reptile_supplies": sup }); await h2.ready();
    await h2.click("#supopen").catch(() => {}); await h2.tick(20);
    const b = h2.qa("[data-supedit]").find((x) => x.dataset.supedit === uid); if (!b) { say(`   ${uid}: no Edit button`); continue; }
    b.click(); await h2.tick(20);
    const shown = ["sup_name", "sup_qty", "sup_unit", "sup_low", "sup_expires", "sup_note"].map((id) => `${id}=${h2.$(id) ? JSON.stringify(h2.$(id).value) : "-"}`).join(" ");
    const before = sup.find((x) => x.uid === uid).description;
    await h2.click("#supsave", 40);
    const after = JSON.parse(h2.data["todo.reptile_supplies"].find((x) => x.uid === uid).description);
    say(`   Edit ${before.name} → Save with nothing typed: toast "${h2.last()}" · ${fdiff(before, after).join(" · ") || "nothing changed"}\n        form showed ${shown}`);
  }
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r6-card.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r6-card.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
