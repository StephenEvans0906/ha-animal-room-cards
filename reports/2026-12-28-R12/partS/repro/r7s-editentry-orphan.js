// R7 part S (class: saves that change what wasn't touched). Edit Entry from Search (the only place an entry whose tank is gone,
// a General entry or a numeric tank id can be opened), Save with nothing changed.
// Run: REPO=<checkout> node repro/r7s-editentry-orphan.js   (DASH=1: dashboard)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, mk, tank, J } = require(path.join(REPO, "test/r6s-rig.js"));
const T = [tank("u-t1", "Reef 20", { id: "t1", volume: 20 }), tank("u-t5", "Five", { id: "5" })];
const L = (uid, d) => mk(uid, "x", { id: uid, tankId: "t1", sortKey: Date.parse("2026-12-10"), date: "2026-12-10", ...d });
const LOG = [
  L("gone-tank", { tankId: "deleted-tank", type: "wc", pct: 30, note: "zz1" }),
  L("num-id", { tankId: 5, type: "wc", pct: 30, note: "zz2" }),
  L("general", { tankId: "", type: "expense", what: "Salt", price: 12, cat: "Supplies", note: "zz3" }),
  L("no-tank", { type: "expense", what: "Gravel", price: 12, cat: "Supplies", note: "zz4" }),
];
(async () => {
  const DASH = !!process.env.DASH;
  const { h, c, rec } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(LOG) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}: Edit Entry from Search, no change`];
  for (const l of LOG) {
    const before = rec("log", l.uid);
    Object.assign(c()._state, { open: null, modal: "search", editLog: l.uid, editLogEid: "todo.fish_log", fromSearch: true }); await h.render();
    const sel = h.R("#le_tankId");
    const shown = sel ? `${J(sel.value)} (options: ${[...sel.options].map((o) => o.value).join(",")})` : "no tank box";
    h.$("toasttext").textContent = "";
    if (!h.R("#lesave")) { out.push(`${l.uid}: no Save button`); continue; }
    await h.tap("#lesave", 300);
    const after = rec("log", l.uid) || {};
    const ch = Object.keys({ ...before, ...after }).filter((k) => !["updated", "v"].includes(k) && J(before[k]) !== J(after[k]));
    out.push(`${l.uid}: tank box shows ${shown} | ${J(h.toast().trim())} | ${ch.length ? ch.map((k) => `${k}: ${J(before[k])} → ${J(after[k])}`).join("; ") : "(unchanged)"}`);
    Object.assign(c()._state, { editLog: null, modal: null }); await h.render();
  }
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
