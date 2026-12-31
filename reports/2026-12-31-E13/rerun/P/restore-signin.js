// P / Android's own app-data backup (allowBackup=true) brings back sync-state.json but never the sign-in
// (backup_rules.xml / data_extraction_rules.xml exclude only ha-auth*.json). Signing in again then syncs against the
// old "last sync" memory, without the first-sync plan, even when it is a different or rebuilt Home Assistant.
const { boot, fakeHA, rec, tick, J } = require("./harness");
(async () => {
  const S = require(require("path").join(require("./harness").REPO, "app/www/sync.js"));
  const out = [];
  for (const nTanks of [1, 3]) {
    const tanks = Array.from({ length: nTanks }, (_, i) => rec(`Tank ${i}`, { id: `t${i}`, name: `Tank ${i}`, group: "Fish", wcDays: 7, livestock: [] }));
    const lists = { tanks, log: [], supplies: [], deleted: [] };
    // what the phone kept: its lists, owner.json and sync-state.json (from the old Home Assistant); no ha-auth.json
    const files = { "fishroom/tanks.json": J(tanks), "fishroom/sync-state.json": J({ base: S.baseOf(lists), lastSync: Date.now() - 864e5 }) };
    const ha = fakeHA({}); // a new, empty Home Assistant
    const http = async (r) => (/auth\/token/.test(r.url) ? { status: 200, data: { access_token: "A", refresh_token: "R", expires_in: 1800 } } : { status: 404, data: "" });
    const h = await boot({ files, owner: true, ha, http });
    h.$("dataopen").click(); h.$("ha_url").value = "new-ha.ui.nabu.casa"; h.$("ha_signin").click();
    for (let i = 0; i < 40 && !files["fishroom/ha-auth-pending.json"]; i++) await tick(50);
    const st = JSON.parse(files["fishroom/ha-auth-pending.json"]).state;
    await h.fire("appUrlOpen", { url: `app.siphon.tanks://auth-callback?code=C&state=${st}` }, 900);
    out.push(`${nTanks} tank(s) on the phone, signed in to an empty Home Assistant: plan asked first ${h.shown("sync_plan")} · phone tanks now ${h.lists("tanks").length} · HA tanks ${ha.lists["todo.fish_tanks"].length} · msg "${h.msg()}" · ha_detail "${h.$("ha_detail").textContent.slice(0, 90)}"`);
    h.w.close();
  }
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/restore-signin.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
