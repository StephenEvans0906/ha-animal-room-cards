// DATA repro: Restore -> Undo Last Import -> Restore the same backup again -> Undo Last Import. The phone's own data
// should come back; it doesn't: the second Undo puts the restored backup back, and the phone's own data is gone.
//   REPO=<checkout> node siphon-undo-twice.js
const S = require("./sip.js");
const { tick, J, P } = S;
async function restore(h, text) { S.pickBackupFile(h, "backup.json", text); await tick(300); h.$a("pgo").click(); await tick(900); return h.$a("msg").textContent; }
async function undo(h) { const b = h.$a("restore"); const label = b.textContent; b.click(); await tick(650); b.click(); await tick(900); return `${label} -> ${h.$a("msg").textContent}`; }
const names = (h) => P(h.files["fishroom/tanks.json"]).map((x) => x.summary).join(", ");
const ifile = (h) => { const t = h.files["fishroom/before-import.json"]; if (!t) return "(none)"; const d = P(t); return `why=${d.why} undoOf=${!!d.undoOf} result=${!!d.result} tanks=[${((d.phone || {}).tanks || []).map((x) => x.summary).join(", ")}]`; };
(async () => {
  S.setClock("2026-12-20T10:00:00");
  const A = await S.boot({ read: S.newReader(), label: "A" });
  await S.call(A, "fish_tank_update", { add: true, tank: "Backup Tank", changes: { wcDays: 7, livestock: [] } });
  const bk = A.card()._exportData("json").text;
  const B = await S.boot({ read: S.newReader(), label: "B" });
  await S.call(B, "fish_tank_update", { add: true, tank: "My Own Tank", changes: { wcDays: 7, livestock: [] } });
  await S.call(B, "fish_log", { tank: "My Own Tank", type: "feed", date: "2026-12-20" });
  console.log("0. phone:", names(B));
  console.log("1. restore:", await restore(B, bk), "| phone:", names(B), "| copy:", ifile(B));
  console.log("2. undo:", await undo(B), "| phone:", names(B), "| copy:", ifile(B));
  console.log("3. restore again:", await restore(B, bk), "| phone:", names(B), "| copy:", ifile(B));
  console.log("   Phone Data button now:", B.$a("restore").textContent);
  console.log("4. undo:", await undo(B), "| phone:", names(B), "| copy:", ifile(B));
  const ok = /My Own Tank/.test(names(B));
  console.log(ok ? "ok: the phone's own data is back" : "FAIL: the phone's own tank (and its log) is gone; the copy holds only the backup's data");
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
