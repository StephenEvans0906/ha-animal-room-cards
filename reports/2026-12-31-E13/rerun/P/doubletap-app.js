// P / double taps on the app's own buttons (Phone Data page): Sync Now, Sync (plan OK), Undo Last Sync,
// Restore Automatic Backup, Sign Out, Replace Everything / Import, phone reminders, temperature unit.
// The card guards "tap twice" confirms against a double tap (shared.js _armFresh: a second tap within 0.5 s is the
// same tap); the app's own "tap twice" buttons are checked here the same way.
const { boot, fakeHA, rec, tick, J, authFile } = require("./harness");
const day = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const tank = rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] });
const entry = (id, n) => rec(`${day(n)} · Planted 29 · Fed`, { id, tankId: "p29", type: "feed", date: day(n), sortKey: Date.parse(day(n)) });
const dbl = async (el, gap) => { el.click(); if (gap) await tick(gap); el.click(); };

(async () => {
  const out = [];
  for (const gap of [0, 150]) {
    // 1. Sync Now twice
    {
      const ha = fakeHA({});
      const h = await boot({ owner: true, ha, files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([tank]) } });
      h.$("syncline").click(); h.$("sp_go").click(); await tick(400); // first sync OK'd
      ha.log.length = 0;
      h.$("dataopen").click();
      await dbl(h.$("ha_check"), gap); await tick(500);
      out.push(`Sync Now x2 (gap ${gap}): syncs run = ${ha.log.filter((x) => x === "auth/current_user").length} · msg "${h.msg()}"`);
      // 2. Sign Out twice: the first tap only arms "Tap Again To Sign Out"
      await dbl(h.$("ha_signout"), gap); await tick(300);
      out.push(`Sign Out x2 (gap ${gap}): signed in = ${!!(h.files["fishroom/ha-auth.json"] || "").trim()} · msg "${h.msg()}"`);
      h.w.close();
    }
    // 3. first-sync plan: Sync tapped twice
    {
      const ha = fakeHA({});
      const h = await boot({ owner: true, ha, files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([tank]), "fishroom/log.json": J([entry("e1", 1)]) } });
      h.$("syncline").click(); ha.log.length = 0;
      await dbl(h.$("sp_go"), gap); await tick(600);
      out.push(`Plan "Sync" x2 (gap ${gap}): syncs run = ${ha.log.filter((x) => x === "auth/current_user").length}, HA tanks ${ha.lists["todo.fish_tanks"].length}, HA log ${ha.lists["todo.fish_log"].length}`);
      h.w.close();
    }
    // 4. Undo Last Sync On This Phone twice
    {
      const snap = { at: Date.now() - 3600e3, phone: { tanks: [tank], log: [], supplies: [], deleted: [] } };
      const h = await boot({ files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J([entry("e1", 1), entry("e2", 0)]), "fishroom/before-last-sync.json": J(snap) } });
      h.$("dataopen").click(); await tick();
      const before = h.lists("log").length;
      await dbl(h.$("restore"), gap); await tick(400);
      out.push(`Undo Last Sync x2 (gap ${gap}): log entries ${before} -> ${h.lists("log").length} · msg "${h.msg()}"`);
      h.w.close();
    }
    // 5. Restore Automatic Backup twice
    {
      const auto = { format: "fish-room-backup", version: 1, exported: new Date(Date.now() - 2 * 864e5).toISOString(), lists: { tanks: [tank], log: [], supplies: [], notes: [], deleted: [] } };
      const h = await boot({ files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J([entry("e1", 1), entry("e2", 0)]), "fishroom/auto-backup.json": J(auto) } });
      h.$("dataopen").click(); await tick(100);
      const before = h.lists("log").length;
      await dbl(h.$("autorestore"), gap); await tick(500);
      out.push(`Restore Automatic Backup x2 (gap ${gap}): log entries ${before} -> ${h.lists("log").length} · msg "${h.msg()}"`);
      h.w.close();
    }
    // 6. Import / Replace Everything twice
    {
      const h = await boot({ files: { "fishroom/tanks.json": J([tank]) } });
      h.$("dataopen").click();
      const bk = { format: "fish-room-backup", version: 1, exported: new Date().toISOString(), lists: { tanks: [rec("Other", { id: "o1", name: "Other", group: "Fish", wcDays: 7 })], log: [], supplies: [], notes: [], deleted: [] } };
      h.$("pasteopen").click(); h.$("pastetext").value = J(bk); h.$("pastego").click(); await tick();
      let writes = 0; const w0 = h.writes.length;
      await dbl(h.$("pgo"), gap); await tick(500);
      writes = h.writes.slice(w0).filter((p) => /tanks\.json$/.test(p)).length;
      out.push(`Replace Everything x2 (gap ${gap}): tanks.json written ${writes} time(s) · msg "${h.msg()}"`);
      h.w.close();
    }
    // 7. Phone reminders: Turn Off tapped twice (Pro test build, notifications allowed)
    {
      let pend = [];
      const ln = { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async getPending() { return { notifications: pend }; }, async cancel() { pend = []; }, async schedule({ notifications }) { pend = notifications; } };
      const h = await boot({ ln, buildJson: { number: 90, commit: "abcdef0", date: "2026-12-18" }, files: { "fishroom/tanks.json": J([tank]) }, beforeScripts: (w) => w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "09:00" })) });
      await tick(2800);
      h.$("dataopen").click();
      const was = h.$("remtoggle").textContent;
      await dbl(h.$("remtoggle"), gap); await tick(400);
      out.push(`Reminders "${was}" x2 (gap ${gap}): pref now ${h.w.localStorage.getItem("fishroom/pref.reminders")} · button "${h.$("remtoggle").textContent}" · toast "${h.toast()}"`);
      h.w.close();
    }
    // 8. Temperature unit twice
    {
      const h = await boot({ files: { "fishroom/tanks.json": J([tank]) } });
      h.$("dataopen").click();
      await dbl(h.$("tempunit"), gap); await tick(100);
      out.push(`Temperature x2 (gap ${gap}): "${h.$("tempunit").textContent}" · toast "${h.toast()}"`);
      h.w.close();
    }
  }
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/doubletap-app.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
