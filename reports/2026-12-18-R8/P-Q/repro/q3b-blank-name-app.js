// R3 / Q3 in the real app: a log item Home Assistant still has, renamed to spaces. Two Sync Nows.
const { boot, fakeHA, rec, tick, J, authFile } = require("./harness");
const tank = rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] });
(async () => {
  const ha = fakeHA({});
  const h = await boot({ owner: true, ha, files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([tank]) } });
  h.$("syncline").click(); h.$("sp_go").click(); await tick(500);
  await h.card()._script("fish_log", { tank: "p29", type: "sale", what: "Neon", count: 2, price: 20 });
  h.$("dataopen").click(); h.$("ha_check").click(); await tick(800);
  const it = ha.lists["todo.fish_log"].find((x) => /Sale/.test(x.summary)); it.summary = "   ";
  const out = [];
  for (let i = 1; i <= 2; i++) {
    h.$("ha_check").click(); await tick(800);
    out.push(`Sync Now ${i}: phone log ${h.lists("log").length} · HA log ${ha.lists["todo.fish_log"].length} · line "${h.$("syncline").textContent}" · plan shown ${h.shown("sync_plan")} · detail "${h.$("ha_detail").textContent}"`);
  }
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/q3b.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
