// R6 #11 (shared Edit Entry, cards/shared.js; Reptiles card and Isopods card / Leaflitter): an entry dated in another shape
// ("12/20/2026", "Dec 21, 2026", "2026-12-7") shows the day it reads as, and a save with nothing changed says "No Changes"
// (never "⚠️ Pick A Date") and writes nothing; a Note change keeps the stored date text exactly; a date that can't be read
// ("Spring") shows as typed in a text box and is kept; a changed date is read (12/22/2026 too) and moves the entry.
const R = require("./reptile-rig.js");
const { app, tick, check, done } = require("./d9leaf.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
(async () => {
  // ---- the Reptiles card ----
  const DATES = { w1: "12/20/2026", w2: "Dec 21, 2026", w3: "2026-12-7", w4: "Spring", w5: "2026-12-19" };
  const h = R.make({
    "todo.reptiles": [{ uid: "a1", summary: "Loki", description: { id: "loki", name: "Loki", species: "Ball Python" } }],
    "todo.reptile_log": Object.entries(DATES).map(([id, date], i) => ({ uid: id, summary: `${date} · Loki · Weighed · 1500 g`, description: { id, type: "weight", animalId: "loki", grams: 1500 + i, date, sortKey: i + 1 } })),
  });
  await h.ready();
  const edit = async (uid) => { if (!h.q("[data-open='a1']") && h.q("#close")) await h.click("#close"); if (h.q("[data-open='a1']")) await h.click("[data-open='a1']"); await h.click(`[data-editlog='${uid}']`); };
  const SHOWN = { w1: "2026-12-20", w2: "2026-12-21", w3: "2026-12-07", w4: "Spring", w5: "2026-12-19" };
  for (const uid of Object.keys(DATES)) {
    await edit(uid);
    const box = h.$("le_date");
    ok(box && box.value === SHOWN[uid] && (uid === "w4" ? box.type !== "date" : box.type === "date"), `reptile ${uid}: date box shows ${box && box.value} (${box && box.type})`);
    const before = h.data["todo.reptile_log"].find((x) => x.uid === uid).description, n0 = h.toasts.length;
    await h.click("#lesave", 40);
    const t = h.toasts.slice(n0).map((x) => x.message).join(" | ");
    ok(h.data["todo.reptile_log"].find((x) => x.uid === uid).description === before && t === "No Changes", `reptile ${uid} (${DATES[uid]}): no-change save → "${t}"`);
    h.advance(3000);
    await edit(uid); h.set("le_note", "checked"); await h.click("#lesave", 40);
    const d = JSON.parse(h.data["todo.reptile_log"].find((x) => x.uid === uid).description);
    ok(d.date === DATES[uid] && d.note === "checked", `reptile ${uid}: a Note save keeps date ${J(DATES[uid])}: ${J(d.date)} · ${h.last()}`);
    h.advance(3000);
  }
  // a changed date, typed in the text box as 12/18/2026, is read and moves the entry
  await edit("w4"); h.set("le_date", "12/18/2026"); await h.click("#lesave", 40);
  ok(JSON.parse(h.data["todo.reptile_log"].find((x) => x.uid === "w4").description).date === "2026-12-18", `reptile w4: typed 12/18/2026 → ${h.last()}`);
  h.advance(3000);
  await edit("w1"); h.set("le_date", "2026-12-17"); await h.click("#lesave", 40);
  ok(JSON.parse(h.data["todo.reptile_log"].find((x) => x.uid === "w1").description).date === "2026-12-17", `reptile w1: picked Dec 17 → ${h.last()}`);
  h.advance(3000);
  await edit("w2"); h.set("le_date", ""); await h.click("#lesave", 40);
  ok(/Pick A Date/.test(h.last()) && JSON.parse(h.data["todo.reptile_log"].find((x) => x.uid === "w2").description).date === "Dec 21, 2026", `reptile w2: a cleared date is refused: ${h.last()}`);

  // ---- the Isopods card (Leaflitter) ----
  const a = await app({ freeColonies: 100 });
  const LD = { e1: "12/20/2026", e2: "2026-12-7", e3: "2026-12-19" };
  await a.seed({ tanks: [{ summary: "Zebra", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: Object.entries(LD).map(([id, date], i) => ({ summary: `${date} · Zebra · Note`, d: { type: "event", id, date, sortKey: i + 1, species: "Zebra", event: "Note", note: "old" } })), supplies: [] });
  const editOf = async (id) => { await a.closeAll(); await a.tab("log"); const it = a.lists().log.find((x) => JSON.parse(x.description).id === id); a.card._state.editLog = it.uid; a.card._state.editLogEid = "todo.isopod_log"; a.card._render(); await tick(60); return it; };
  const ISHOWN = { e1: "2026-12-20", e2: "2026-12-07", e3: "2026-12-19" };
  for (const id of Object.keys(LD)) {
    const it = await editOf(id);
    const box = a.doc("le_date");
    check(box && box.value === ISHOWN[id], `isopod ${id}: date box shows ${box && box.value}`);
    await a.click(a.doc("lesave"), 300);
    const said = a.toast();
    const now = a.lists().log.find((x) => x.uid === it.uid);
    check(now.description === it.description && now.summary === it.summary, `isopod ${id} (${LD[id]}): a no-change save wrote ${now.description}`);
    check(/No Changes/.test(said), `isopod ${id}: toast "${said}"`);
    const it2 = await editOf(id); a.put("le_note", "new note"); await a.click(a.doc("lesave"), 300);
    const d = JSON.parse(a.lists().log.find((x) => x.uid === it2.uid).description);
    check(d.date === LD[id] && d.note === "new note", `isopod ${id}: a Note save keeps date ${J(LD[id])}: ${J(d)}`);
  }
  if (fails) console.log(`test3293: ${fails} reptile FAILED`);
  done("test3293", fails);
})().catch((e) => { console.error(e); process.exit(1); });
