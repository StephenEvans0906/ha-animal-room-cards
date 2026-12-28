// R6 part S (class: saves that change what wasn't touched). Siphon Edit Entry on log entries in the shapes older versions
// and the HA chat wrote: open each in Edit Entry (the ✏️ on the tank's Log tab) and tap Save without touching anything.
// Expected: "No Changes" and the stored entry unchanged. Prints what the form showed, the toast, and every stored field
// that changed.
// Run: REPO=<checkout> node repro/r6s-editentry-old.js     (DASH=1 for the dashboard card without the app layout)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const tank = { uid: "u-t1", summary: "Old Tank", status: "needs_action", description: J({ id: "t1", name: "Old Tank", group: "Fish", size: "40 gal", volume: 40, wcDays: 7, started: "2026-01-01", updated: 1, v: 1,
  livestock: [{ name: "Cherry Shrimp", count: 20 }], waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6.5, hi: 7.5 }, { k: "no3", hi: 20 }] }) };
const mkL = (id, d) => ({ uid: "u-" + id, summary: d.summary || `${d.date} · Old Tank · ${d.type}`, status: "needs_action", description: J({ id, tankId: "t1", v: 1, updated: 1, ...d }) });
const CASES = [
  ["wc-usdate", { type: "wc", date: "12/19/2026", pct: 30 }],
  ["wc-pcttext", { type: "wc", date: "2026-12-18", pct: "30%" }],
  ["wc-pctstr", { type: "wc", date: "2026-12-17", pct: "30" }],
  ["wc-shortdate", { type: "wc", date: "2026-12-5", pct: 25 }],
  ["sale-dollar", { type: "sale", date: "2026-12-12", what: "Cherry Shrimp", count: 2, price: "$12", cat: "Shrimp" }],
  ["sale-pricestr", { type: "sale", date: "2026-12-13", what: "Cherry Shrimp", count: "1", price: "12.50", cat: "Shrimp" }],
  ["test-text", { type: "test", date: "2026-12-19", sortKey: 1797724800000, p_temp: "78°F", p_ph: "7.2-7.4", p_no3: "<5" }],
  ["test-strnum", { type: "test", date: "2026-12-16", sortKey: 1797465600000, p_temp: "78", p_ph: "7.2" }],
  ["topoff-galstr", { type: "topoff", date: "2026-12-15", gal: "2" }],
  ["dose-amtstr", { type: "dose", date: "2026-12-14", what: "Prime", amount: "2", unit: "mL" }],
  ["added-countstr", { type: "added", date: "2026-12-10", what: "Cherry Shrimp", count: "12" }],
  ["expense-dollar", { type: "expense", date: "2026-12-09", what: "Food", price: "$8.99", cat: "Food" }],
  ["note-old", { type: "note", date: "Dec 8, 2026", note: "old note" }],
  ["feed-iso-time", { type: "feed", date: "2026-12-07T10:00:00", what: "Flakes" }],
];
(async () => {
  const out = [];
  const h = await boot({ layout: !process.env.DASH, files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J(CASES.map(([id, d]) => mkL(id, d))) } });
  const c = () => h.card();
  out.push("case | stored before | Edit Entry shows | toast | stored fields changed by a no-change save");
  for (const [id] of CASES) {
    const uid = "u-" + id;
    const before = h.recs("log").find((x) => x.uid === uid);
    if (!before) { out.push(`${id} | (gone)`); continue; }
    const t = c()._model().tanks.find((x) => x.id === "t1");
    Object.assign(c()._state, { open: t.uid, ttab: "log", modal: null, editing: null, editLog: null, confirmDel: null }); await h.render();
    let btn = h.R(`[data-editlog="${uid}"]`);
    for (let k = 0; !btn && k < 5; k++) { const more = h.RA("button").find((b) => /Show More|Older/i.test(b.textContent)); if (!more) break; more.click(); await h.tick(60); btn = h.R(`[data-editlog="${uid}"]`); }
    if (!btn) { Object.assign(c()._state, { editLog: uid, editLogEid: "todo.fish_log" }); await h.render(); }
    else { btn.click(); await h.tick(60); }
    const boxes = h.RA(".logedit input, .logedit select").map((e) => `${e.id.replace(/^le_/, "")}=${J(e.value)}`).join(" ");
    if (!h.R("#lesave")) { out.push(`${id} | ${J(before.d)} | (no editor: ${J(c()._state.editLogEid)})`); continue; }
    h.$("toasttext").textContent = "";
    await h.tap("#lesave", 300);
    const after = h.recs("log").find((x) => x.uid === uid);
    const a = after ? after.d : {}, b = before.d;
    const ch = Object.keys({ ...a, ...b }).filter((k) => !["updated", "v", "fat"].includes(k) && J(a[k]) !== J(b[k])).map((k) => `${k}: ${J(b[k])} → ${J(a[k])}`);
    out.push([id, J(Object.fromEntries(Object.entries(b).filter(([k]) => !["id", "tankId", "v", "updated"].includes(k)))), boxes, J(h.toast().trim()), ch.length ? ch.join("; ") : "(unchanged)"].join(" | "));
    Object.assign(c()._state, { editLog: null }); await h.render();
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
