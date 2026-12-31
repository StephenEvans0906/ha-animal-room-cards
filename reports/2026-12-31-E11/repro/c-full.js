// E11 Corkbark: storage near full. The store's backend (rstore.js: Capacitor Filesystem on a phone, localStorage here;
// both throw from write when the phone is full) takes writes until what is stored would pass a cap (now + SLACK), then
// throws as a full phone does (QuotaExceededError / "No space left on device"). Every save path is tried: it must fail
// loudly and keep the data (the stored lists unchanged, the screen not showing the change as saved, a restart reading
// everything back). TORN=1: a refused write leaves the part that fitted.   REPO=<checkout> node c-full.js
const L = require("./c-boot.js"); const C = require("./c-data.js");
const { hr, settle, until, recorder, sleep } = require("./s-lib.js");
const R = recorder(process.env.TORN ? "c-full-torn" : "c-full");
const SLACK = +(process.env.SLACK || 2048);
const NOW = Date.parse("2026-12-30T18:30:00");
(async () => {
  const d = C.data({ animals: 50, years: 1, sensors: 2 });
  let T = await L.boot({ store: C.files(d), now: NOW });
  const { w } = T, RR = T.R;
  const LS = w.localStorage; const P = "reptileroom/";
  const total = () => { let n = 0; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); n += k.length + LS.getItem(k).length; } return n; };
  const snap = () => ["animals", "log", "freezer", "supplies", "deleted"].map((n) => LS.getItem(P + n + ".json")).join("\u0001") + (LS.getItem(P + "settings.json") || "");
  let cap = Infinity, refused = 0;
  const be = RR.db.backend, owr = be.write.bind(be);
  be.write = async (n, t) => { const old = (LS.getItem(P + n) || "").length, nw = String(t).length; if (total() - old + nw > cap) { refused++; if (process.env.TORN) LS.setItem(P + n, String(t).slice(0, Math.max(0, cap - (total() - old)))); const e = new Error("The quota has been exceeded."); e.name = "QuotaExceededError"; throw e; } return owr(n, t); };
  const act = (a, data = {}) => w.document.querySelector(`#sheethost [data-act="${a}"]${Object.entries(data).map(([k, v]) => `[data-${k}="${v}"]`).join("")}`) || w.document.querySelector(`[data-act="${a}"]${Object.entries(data).map(([k, v]) => `[data-${k}="${v}"]`).join("")}`);
  let tb = ""; const clr = () => { tb = T.toast(); const t = w.document.getElementById("toastmsg"); if (t) t.textContent = ""; };
  const closeSheet = async () => { for (let i = 0; i < 3; i++) { const b = w.document.querySelector('#sheethost [data-act="close"]'); if (!b) break; b.click(); await settle(w); } };
  const shownN = () => RR.model.logs.length + RR.model.animals.length * 100000;
  const paths = [];
  const tryPath = async (label, setup, go) => {
    await closeSheet(); await setup(); await settle(w);
    const s0 = snap(), n0 = shownN(); refused = 0; cap = total() + SLACK; clr();
    const t0 = hr(); await go(); await until(() => { const t = T.toast(); return t && t !== tb; }, 3000); await sleep(300); await settle(w);
    const said = T.toast() + (L.sherr(T) ? ` | sheet: ${L.sherr(T)}` : ""); const kept = process.env.TORN ? true : snap() === s0; const n1 = shownN();
    cap = Infinity;
    const r = { label, ms: Math.round(hr() - t0), refused, said: said.slice(0, 140), kept, screenSame: n0 === n1, loud: /⚠️|not saved|couldn|full|storage|space/i.test(said) && !/^✅/.test(said) };
    paths.push(r); R.rec(label, r.ms, { loud: r.loud, kept, refused, screenSame: r.screenSame, said: r.said.slice(0, 90) });
  };
  const a = RR.model.active.find((x) => !x.govee);
  const page = async () => { act("tab", { t: "animals" }).click(); await settle(w); act("animal", { id: a.id }).click(); await settle(w); };
  await tryPath("✓ Fed (one tap)", page, async () => act("quickfeed", { id: a.id }).click());
  await tryPath("Shed (one tap)", page, async () => act("quickshed", { id: a.id }).click());
  await tryPath("Weigh → Save", async () => { await page(); [...w.document.querySelectorAll(`[data-act="log"][data-id="${a.id}"]`)].find((b) => /Weigh/.test(b.textContent)).click(); await settle(w); const gi = w.document.querySelector("#sheethost input[inputmode=decimal]") || w.document.querySelector("#sheethost input"); gi.value = "640"; gi.dispatchEvent(new w.Event("input", { bubbles: true })); }, async () => act("save").click());
  await tryPath("Add An Animal → Save", async () => { act("tab", { t: "animals" }).click(); await settle(w); act("addanimal").click(); await settle(w); T.fill("a_name", "Full Phone Snake"); }, async () => act("save").click());
  await tryPath("Edit Details → Save", async () => { await page(); act("atab", {}) && [...w.document.querySelectorAll('[data-act="atab"]')].find((b) => /Details/.test(b.textContent)).click(); await settle(w); act("editanimal", { id: a.id }).click(); await settle(w); const n = w.document.getElementById("a_notes") || w.document.querySelector("#sheethost textarea"); if (n) { n.value = "full"; n.dispatchEvent(new w.Event("input", { bubbles: true })); } }, async () => act("save").click());
  await tryPath("Today: Done For All → Save", async () => { act("tab", { t: "today" }).click(); await settle(w); const b = act("bulk"); if (b) { b.click(); await settle(w); } }, async () => act("save").click());
  await tryPath("Freezer: add a feeder → Save", async () => { act("tab", { t: "more" }).click(); await settle(w); act("more:freezer").click(); await settle(w); const b = w.document.querySelector('.appbar [data-act="fzadd"]'); if (b) { b.click(); await settle(w); } T.fill("z_name", "Rat Pups"); T.fill("z_qty", "20"); }, async () => act("save").click());
  await tryPath("Log tab: delete an entry (2 taps)", async () => { act("tab", { t: "log" }).click(); await settle(w); }, async () => { const b = w.document.querySelector('#app [data-act="dellog"], #app [data-act="delentry"], #app [data-act="ldel"]'); if (!b) { R.note("no delete button on the Log tab: " + [...new Set([...w.document.querySelectorAll("#app [data-act]")].map((x) => x.dataset.act))].join(",")); return; } b.click(); await sleep(400); (w.document.querySelector(`#app [data-act="${b.dataset.act}"][data-uid="${b.dataset.uid}"]`) || b).click(); });
  const text = await RR.db.exportBackup(new Date(NOW));
  await tryPath("Restore → Restore", async () => { RR.importText(text.replace(/"Rack 1"/, '"Rack 1 Restored"')); await until(() => act("save"), 5000); }, async () => act("save").click());
  await tryPath("Import a spreadsheet → Add", async () => { await RR.addFileBytes("f.csv", new TextEncoder().encode("Name,Species,Feed Every,Last Fed\n" + Array.from({ length: 5 }, (_, i) => `Imp ${i},Corn Snake,7,2026-12-01`).join("\n") + "\n")); await sleep(300); }, async () => act("save").click());
  // Govee history save on a full phone (quiet: no toast expected while listening; the points must stay in memory, not lost)
  R.note(`refused writes leave journal.json? ${LS.getItem(P + "journal.json") ? (LS.getItem(P + "journal.json").length + " chars") : "empty"}`);
  // restart from what's stored: everything as before the first refused save
  const s0 = snap(); const store = {}; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); store[k] = LS.getItem(k); }
  const nLogs = RR.db.lists.log.length, nAn = RR.db.lists.animals.length;
  try { w.close(); } catch (e) {}
  T = await L.boot({ store, now: NOW + 60000 });
  R.note(`restart after the refused saves: lists ${T.R.db.lists.log.length === nLogs && T.R.db.lists.animals.length === nAn ? "read back unchanged" : `CHANGED (log ${nLogs}→${T.R.db.lists.log.length}, animals ${nAn}→${T.R.db.lists.animals.length})`}; errors ${T.errors.length}; toast "${T.toast().slice(0, 80)}"`);
  R.note(`files on the phone: ${Object.keys(store).filter((k) => store[k].length > 1000).map((k) => `${k.replace(P, "")} ${(store[k].length / 1024).toFixed(0)}K`).join(", ")}`);
  R.save({ paths });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
