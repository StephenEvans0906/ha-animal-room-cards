// P / pause and resume around saves and the sync plan.
// 1. resume while a save is being written (slow storage), with an automatic backup due and Home Assistant linked
// 2. the sync plan is on screen waiting for OK; the app is paused, Home Assistant changes, the app resumes
const { boot, fakeHA, rec, tick, J, authFile } = require("./harness");
const P = JSON.parse;
const tank = (id, name) => rec(name, { id, name, group: "Fish", wcDays: 7, livestock: [] });
const auto = (ms) => J({ format: "fish-room-backup", version: 1, exported: new Date(ms).toISOString(), lists: { tanks: [tank("p29", "Planted 29")], log: [], supplies: [], notes: [], deleted: [] } });

(async () => {
  const out = [];
  {
    const ha = fakeHA({}); let slow = false;
    const files = { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([tank("p29", "Planted 29")]) };
    const h = await boot({ owner: true, ha, files, onWrite: async () => { if (slow) await tick(120); } });
    h.$("syncline").click(); h.$("sp_go").click(); await tick(500);
    files["fishroom/auto-backup.json"] = auto(Date.now() - 8 * 864e5);
    h.$("back").click(); await tick();
    h.R().querySelector(".tile[data-open]").click(); await tick();
    slow = true;
    h.R().querySelector('[data-wc="30"]').click(); await tick(30);
    await h.fire("resume", null, 0);
    await tick(3000); slow = false;
    const ab = P(files["fishroom/auto-backup.json"]);
    out.push(`1. resume mid-save: phone log ${h.lists("log").length}, HA log ${ha.lists["todo.fish_log"].length}, automatic backup has ${ab.lists.log.length} log entr${ab.lists.log.length === 1 ? "y" : "ies"} (made ${ab.exported.slice(0, 16)}) · toast "${h.toast()}"`);
    h.w.close();
  }
  {
    const ha = fakeHA({ "todo.fish_tanks": [tank("h1", "From HA")] });
    const h = await boot({ owner: true, ha, files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([tank("p29", "Planted 29")]) } });
    h.$("syncline").click(); await tick();
    const shown = h.$("sp_text").textContent;
    // paused; someone adds 6 tanks on the dashboard meanwhile; resumed
    for (let i = 0; i < 6; i++) ha.lists["todo.fish_tanks"].push({ uid: `x${i}`, summary: `Dash ${i}`, status: "needs_action", description: J({ id: `d${i}`, name: `Dash ${i}`, group: "Fish", wcDays: 7, updated: 5, v: 1 }) });
    await h.fire("resume", null, 600);
    const now = h.$("sp_text").textContent;
    out.push(`2. plan on screen, resume after HA changed:\n   before: ${J(shown.split("\n")[2])}\n   after:  ${J(now.split("\n")[2])}\n   "changed since you looked" warning shown: ${/changed since you looked/.test(now)}`);
    h.$("sp_go").click(); await tick(600);
    out.push(`   tapped Sync (person had read the first plan): phone tanks ${h.lists("tanks").length} · msg "${h.msg()}" · plan now ${J(h.$("sp_text").textContent.split("\n").slice(0, 3).join(" / "))}`);
    h.$("sp_go").click(); await tick(800);
    out.push(`   tapped Sync again on the new plan: phone tanks ${h.lists("tanks").length} · HA tanks ${ha.lists["todo.fish_tanks"].length} · line "${h.$("syncline").textContent}"`);
    await h.fire("resume", null, 600);
    out.push(`   plan gone, resume: line "${h.$("syncline").textContent}"`);
    h.w.close();
  }
  {
    // 3. the plan is waiting; the person goes back to the card and logs something; 4 s later the plan is swapped
    const ha = fakeHA({ "todo.fish_tanks": [tank("h1", "From HA")] });
    const h = await boot({ owner: true, ha, files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([tank("p29", "Planted 29")]) } });
    h.$("syncline").click(); await tick();
    const shown = h.$("sp_text").textContent.split("\n")[1];
    await h.card()._script("fish_log", { tank: "p29", type: "wc", pct: 30 });
    await tick(4800);
    const now = h.$("sp_text").textContent;
    out.push(`3. plan waiting, an entry logged in the card: before ${J(shown)} -> 4.8 s later ${J(now.split("\n")[1])} · warning shown ${/changed since you looked/.test(now)}`);
    h.w.close();
  }
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/lifecycle-save.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
