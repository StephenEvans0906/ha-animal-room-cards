// test2703 (Duet D6 B3 sync): two bins with one name after a sync. While out of sync the phone splits Dairy Cow into a new
// bin "Colony 3" and the dashboard splits Rubber Ducky into its own "Colony 3". The log files entries by a bin's name, so
// the sync renames the phone's new one "Colony 3 (2)" first (isopodlogic.js dupRename, sync.js beforePlan), with its
// own entries and its Split's "To …" note, and says so. Built on test1201's pretend Home Assistant (as Duet's repro).
const path = require("path");
const { JSDOM } = require("jsdom");
const { boot, tick, read, check, done } = require("./iso-boot.js");
const HA = require("./roomlink-ha.js");
const J = JSON.stringify, P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const LINK = ["app/www/haauth.js", "app/www/sync.js", "apps/shared/roomlink.js", "apps/isopod/link/isolink.js"].map(read).join("\n;\n");
const E = { tanks: "todo.isopods", log: "todo.isopod_log", supplies: "todo.isopod_supplies", deleted: "todo.isopod_deleted" };
const until = async (fn, what, ms = 4000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await tick(20); } };
async function dashboard() {
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const w = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const mount = () => { const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false }; return c; };
  const name = { [E.tanks]: "tanks", [E.log]: "log", [E.supplies]: "supplies", [E.deleted]: "deleted" };
  const lists = { get: (e) => (name[e] ? store.lists[name[e]] : null), put: (e, a) => { store.lists[name[e]] = a; local.notify(); } };
  return { w, store, local, mount, lists, run: (s, d) => w.IsoScripts.runScript(store, s, d) };
}
(async () => {
  const dash = await dashboard();
  await dash.run("isopod_add", { species: "Dairy Cow", count: "60" });
  await dash.run("isopod_add", { species: "Rubber Ducky", count: "40" });
  const ha = HA.make(dash.lists, { redirect: "app.onemoretank.isopods://auth-callback", pagesUp: true });
  const plug = HA.plugins(ha);
  const t = await boot({ freeColonies: 50 });
  const { w } = t;
  const P0 = w.Capacitor.Plugins, add0 = P0.App.addListener;
  P0.App.addListener = (ev, fn) => { plug.App.addListener(ev, fn); return add0.call(P0.App, ev, fn); };
  P0.App.getLaunchUrl = async () => null;
  Object.assign(P0, { Browser: plug.Browser, CapacitorHttp: plug.CapacitorHttp, SecureStoragePlugin: plug.SecureStoragePlugin });
  w.WebSocket = ha.WS; w.eval(LINK); w.IsoApp.loadLink(); await tick(80);
  const link = () => w.IsoApp.link, lists = () => w.IsoApp.store.lists;
  await t.tab("more"); for (let i = 0; i < 7; i++) await t.click("#isover", 20);
  await until(() => link().isOwner() && t.$("#rl_card"), "link shown");
  const u = t.$("#rl_url"); u.value = "https://stephen.ui.nabu.casa/lovelace/isopods"; u.dispatchEvent(new w.Event("input", { bubbles: true, composed: true }));
  await t.click('[data-link="signin"]'); await tick(40);
  const au = new URL(plug.opened[0]);
  await plug.callback(`app.onemoretank.isopods://auth-callback?code=${ha.code()}&state=${au.searchParams.get("state")}`);
  await until(() => link().state.plan, "plan"); await t.tab("more"); await t.click('[data-link="plango"]');
  await until(() => !link().state.busy && !link().state.plan && lists().tanks.length === 2, "first sync");

  // out of sync: the phone splits Dairy Cow into a new bin "Colony 3"; the dashboard splits Rubber Ducky into its own new bin "Colony 3"
  const phoneCard = w.IsoApp.card, dcard = dash.mount(); await tick(80);
  const ph = await phoneCard._split(phoneCard._model().bins.find((b) => b.summary === "Dairy Cow"), "10", "\u0001new", "Colony 3", "", "2026-12-24");
  const da = await dcard._split(dcard._model().bins.find((b) => b.summary === "Rubber Ducky"), "8", "\u0001new", "Colony 3", "", "");
  check(ph && da, "each side split into its own new Colony 3");
  const r = await link().sync({ manual: true });
  check(r && r.status === "done" && r.pre && r.pre.renamed.length === 1 && r.pre.renamed[0][1] === "Colony 3 (2)", `the sync renamed the phone's new bin (${JSON.stringify(r && r.pre)})`);
  await tick(100);
  const names = (arr) => arr.map((x) => x.summary).sort();
  check(JSON.stringify(names(lists().tanks)) === JSON.stringify(names(dash.store.lists.tanks)) && names(lists().tanks).filter((n) => /^colony 3/i.test(n)).length === 2 && new Set(names(lists().tanks).map((n) => n.toLowerCase())).size === lists().tanks.length, `no two bins share a name, on both sides (${names(lists().tanks).join(", ")})`);
  const binOf = (n) => P((lists().tanks.find((x) => x.summary === n) || {}).description);
  check(binOf("Colony 3 (2)").parent === "Dairy Cow" && binOf("Colony 3 (2)").count === 10 && binOf("Colony 3").parent === "Rubber Ducky" && binOf("Colony 3").count === 8, "each keeps its own parent and count");
  const E3 = (n) => lists().log.map((x) => P(x.description)).filter((d) => d.species === n).map((d) => d.event + (d.note ? ` ${d.note}` : ""));
  check(E3("Colony 3 (2)").some((e) => /Split In From Dairy Cow/.test(e)) && !E3("Colony 3").some((e) => /Dairy Cow/.test(e)), `the logs are apart (${E3("Colony 3 (2)").join(" | ")} // ${E3("Colony 3").join(" | ")})`);
  check(lists().log.some((x) => { const d = P(x.description); return d.species === "Dairy Cow" && d.event === "Split" && /^To Colony 3 \(2\)/.test(d.note || ""); }), "the Dairy Cow Split says where its animals went");
  check(/Renamed Colony 3 To Colony 3 \(2\)/.test(link().state.detail || "") || /Renamed Colony 3 To Colony 3 \(2\)/.test(t.toast()), `said after the sync (${link().state.detail || t.toast()})`);
  const r2 = await link().sync({ manual: true });
  check(r2 && r2.status === "done" && !(r2.pre && r2.pre.renamed.length), "the next sync has nothing to rename");
  done("test2703");
})().catch((e) => { console.log("FAIL -", (e && e.stack) || e); process.exit(1); });
