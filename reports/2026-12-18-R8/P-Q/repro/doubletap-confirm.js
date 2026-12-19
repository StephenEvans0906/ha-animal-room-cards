// R3 / the new double-tap guards must still let a real confirmation through (a second tap 0.7 s later),
// and a slow triple tap. Also Preview Free Version tapped twice.
const { boot, fakeHA, rec, tick, J, authFile } = require("./harness");
const day = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const tank = rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] });
const entry = (id, n) => rec(`${day(n)} · Planted 29 · Fed`, { id, tankId: "p29", type: "feed", date: day(n), sortKey: Date.parse(day(n)) });
const taps = async (el, gaps) => { el.click(); for (const g of gaps) { await tick(g); el.click(); } };
(async () => {
  const out = [];
  for (const gaps of [[700], [300, 300]]) {
    const tag = gaps.join("+") + " ms";
    {
      const snap = { at: Date.now() - 3600e3, phone: { tanks: [tank], log: [], supplies: [], deleted: [] } };
      const h = await boot({ files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J([entry("e1", 1), entry("e2", 0)]), "fishroom/before-last-sync.json": J(snap) } });
      h.$("dataopen").click(); await tick();
      await taps(h.$("restore"), gaps); await tick(400);
      out.push(`Undo Last Sync, taps ${tag}: log entries 2 -> ${h.lists("log").length} · msg "${h.msg()}"`);
      h.w.close();
    }
    {
      const auto = { format: "fish-room-backup", version: 1, exported: new Date(Date.now() - 2 * 864e5).toISOString(), lists: { tanks: [tank], log: [], supplies: [], notes: [], deleted: [] } };
      const h = await boot({ files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J([entry("e1", 1), entry("e2", 0)]), "fishroom/auto-backup.json": J(auto) } });
      h.$("dataopen").click(); await tick(100);
      await taps(h.$("autorestore"), gaps); await tick(500);
      out.push(`Restore Automatic Backup, taps ${tag}: log entries 2 -> ${h.lists("log").length} · msg "${h.msg()}"`);
      h.w.close();
    }
    {
      const ha = fakeHA({});
      const h = await boot({ owner: true, ha, http: async () => ({ status: 200, data: {} }), files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([tank]) } });
      h.$("syncline").click(); h.$("sp_go").click(); await tick(400);
      h.$("dataopen").click();
      await taps(h.$("ha_signout"), gaps); await tick(400);
      out.push(`Sign Out, taps ${tag}: signed in = ${!!(h.files["fishroom/ha-auth.json"] || "").trim()} · button "${h.$("ha_signout").textContent}" · msg "${h.msg()}"`);
      h.w.close();
    }
    {
      const h = await boot({ files: { "fishroom/tanks.json": J([tank]) } });
      h.$("dataopen").click();
      await taps(h.$("tempunit"), gaps); await tick(100);
      out.push(`Temperature, taps ${tag}: "${h.$("tempunit").textContent}"`);
      h.w.close();
    }
  }
  {
    const h = await boot({ buildJson: { number: 90, commit: "abcdef0", date: "2026-12-18" }, files: { "fishroom/tanks.json": J([tank]) } });
    await tick(300); h.$("dataopen").click();
    const was = h.$("propreview").textContent;
    h.$("propreview").click(); h.$("propreview").click(); await tick(100);
    out.push(`Preview Free x2 (gap 0): "${was}" -> "${h.$("propreview").textContent}" · toast "${h.toast()}" · hidden ${h.$("propreview").classList.contains("hidden")}`);
    h.w.close();
  }
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/doubletap-confirm.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
