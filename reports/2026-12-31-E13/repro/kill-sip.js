// E13: Siphon killed mid-save, on every write of each save path (kill-lib.js), then a cold start.
// Paths: a water change (log + tank), Add Tank, deleting a log entry (log + deleted + tank), Replace Everything from a pasted
// backup (Undo copy, lists, sync memory, side files), Maintenance Days (its own file), and Log All (one save of many entries).
//   REPO=<checkout> node kill-sip.js
const fs = require("fs"), path = require("path");
const { boot, tick, setNow } = require("./sip-boot");
const { killMatrix, canon } = require("./kill-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const L4 = ["tanks", "log", "supplies", "deleted"];
const listsOf = (files) => Object.fromEntries(L4.map((n) => { try { return [n, JSON.parse(files[`fishroom/${n}.json`] || "[]")]; } catch (e) { return [n, ["(unreadable)"]]; } }));
const open = async (phone) => { const h = await boot(phone); await tick(250); return h; };
// what the phone holds after the cold start: the list files (load() writes back what it fixed) and Maintenance Days
const state = async (h) => { await tick(150); let m = "off"; try { const v = JSON.parse(h.files["fishroom/maintdays.json"] || ""); m = JSON.stringify(v.days); } catch (e) { m = "off (" + (h.files["fishroom/maintdays.json"] ? "unreadable" : "none") + ")"; } return canon(listsOf(h.files)) + "|maint:" + m; };
const said = async (h) => h.toast();
(async () => {
  setNow("2027-01-04T08:00:00");
  const base = {}; const h = await boot(base);
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", wcDays: 7, livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Beta", changes: { group: "Fish", wcDays: 7, livestock: [] } }));
  ok(await h.send("fish_log", { tank: "Beta", type: "added", what: "Neon", count: 5, date: "2027-01-02", extra: { cat: "Fish" } }));
  ok(await h.send("fish_log", { tank: "Alpha", type: "wc", pct: 25, date: "2027-01-03" }));
  const backupText = h.w.document.getElementById("exportbtn") ? null : null;
  await tick(200); await h.close();
  const phone0 = { files: { ...base.files }, ls: { ...base.ls } };
  const delId = JSON.parse(JSON.parse(phone0.files["fishroom/log.json"]).find((x) => /Neon/.test(x.summary)).description).id;
  // a backup to paste: the same phone with one more tank
  const bk = { format: "fish-room-backup", version: 1, exported: "2027-01-04T07:00:00Z", lists: listsOf(phone0.files) };
  bk.lists.tanks = bk.lists.tanks.concat([{ uid: "x1", summary: "Gamma", status: "needs_action", description: JSON.stringify({ id: "tank-gamma", name: "Gamma", group: "Fish", wcDays: 7, livestock: [] }) }]);
  const filt = (p) => /^fishroom\//.test(p);
  const runs = [
    ["Water change on Alpha", async (a) => a.send("fish_log", { tank: "Alpha", type: "wc", pct: 30, date: "2027-01-04" })],
    ["Add Tank Gamma", async (a) => a.send("fish_tank_update", { add: true, tank: "Gamma", changes: { group: "Fish", wcDays: 5, livestock: [] } })],
    ["Delete the Added 5 Neon entry", async (a) => a.send("fish_log_remove", { id: delId })],
    ["Log All (3 entries in one save)", async (a) => a.send("fish_batch", { calls: [{ service: "fish_log", data: { tank: "Alpha", type: "feed", date: "2027-01-04" } }, { service: "fish_log", data: { tank: "Beta", type: "feed", date: "2027-01-04" } }, { service: "fish_log", data: { tank: "Beta", type: "wc", pct: 20, date: "2027-01-04" } }] })],
    ["Maintenance Days on", async (a) => a.w.ARC.maintSave({ days: [1, 4] })],
    ["Replace Everything from a pasted backup", async (a) => {
      a.w.document.getElementById("pastetext").value = JSON.stringify(bk); a.w.document.getElementById("pastego").click(); await tick(200);
      for (let i = 0; i < 2; i++) { const b = a.w.document.getElementById("pgo"); if (b && !(a.w.document.getElementById("preview").classList.contains("hidden"))) { b.click(); await tick(400); } }
      return a.$("msg") ? a.sq(a.$("msg").textContent) : "";
    }],
  ];
  const all = [];
  for (const [label, act] of runs) all.push(await killMatrix({ label, phone0, open, act, state, said, filter: filt, say }));
  const mixed = all.flatMap((r) => r.rows.filter((x) => x.cls === "MIXED").map((x) => `${r.label} · write ${x.k + 1} ${x.path} ${x.mode}`));
  say(`\nMIXED results: ${mixed.length ? mixed.join("; ") : "none"}`);
  fs.writeFileSync(path.join(OUT, "kill-sip.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
