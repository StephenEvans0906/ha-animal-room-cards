// R5 part C (from d6-sync-samename.js): after the sync renames one bin "Colony 3 (2)", can the two lines be mixed by Split or
// Purchase between "Colony 3" and "Colony 3 (2)"? (the "(2)" looks like a Line part to the line check)
// D6 Leaflitter: two devices (the phone and the dashboard card) each make a bin with the same name while out of sync
// (each from its own line), then sync. Built on test1201's pretend Home Assistant. Prints both sides' bins and what a
// log on that name does afterwards.
//   REPO=<checkout> node d6-sync-samename.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const { boot, tick, read } = require(path.join(REPO, "test/iso-boot.js"));
const HA = require(path.join(REPO, "test/roomlink-ha.js"));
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
  console.log("after first sync, phone:", lists().tanks.map((x) => x.summary).join(", "));

  // out of sync: the phone splits Dairy Cow into a new bin "Colony 3"; the dashboard splits Rubber Ducky into its own new bin "Colony 3"
  const phoneCard = w.IsoApp.card, dcard = dash.mount(); await tick(80);
  const ph = await phoneCard._split(phoneCard._model().bins.find((b) => b.summary === "Dairy Cow"), "10", "\u0001new", "Colony 3", "", "2026-12-24");
  const da = await dcard._split(dcard._model().bins.find((b) => b.summary === "Rubber Ducky"), "8", "\u0001new", "Colony 3", "", "");
  console.log("phone split ok:", ph, " dashboard split ok:", da);
  const r = await link().sync({ manual: true });
  console.log("sync:", r && r.status, J(r && r.counts));
  await tick(100);
  const show = (arr) => arr.map((x) => `${x.summary} [count ${P(x.description).count}, parent ${P(x.description).parent || "-"}, id ${P(x.description).id}]`).join("; ");
  console.log("phone bins:", show(lists().tanks));
  console.log("HA bins:   ", show(dash.store.lists.tanks));
  const same = lists().tanks.filter((x) => x.summary === "Colony 3");
  console.log(same.length > 1 ? "MIXED  two bins named Colony 3 after the sync (one from Dairy Cow, one from Rubber Ducky): their logs share one name" : "HELD   one Colony 3", `(${same.length})`);
  { const pc = w.IsoApp.card; await tick(60);
    console.log("lineCheck Colony 3 (2) -> Colony 3:", J(pc._lineCheck("Colony 3 (2)", "Colony 3")), "· Colony 3 -> Colony 3 (2):", J(pc._lineCheck("Colony 3", "Colony 3 (2)")));
    console.log("whatCheck Purchase 'Colony 3' into Colony 3 (2):", J(pc._whatCheck("Colony 3 (2)", "Colony 3")), "· 'Rubber Ducky' into Colony 3 (2):", J(pc._whatCheck("Colony 3 (2)", "Rubber Ducky")), "· 'Dairy Cow' into Colony 3:", J(pc._whatCheck("Colony 3", "Dairy Cow")));
    const cnt = (n) => String(P((lists().tanks.find((x) => x.summary === n) || {}).description).count);
    const before = cnt("Colony 3");
    const ok = await pc._split(pc._model().bins.find((b) => b.summary === "Colony 3 (2)"), "3", "Colony 3", "", "", "2026-12-24"); await tick(120);
    console.log(`${cnt("Colony 3") !== before ? "MIXED " : "HELD  "} Split 3 from Colony 3 (2) (Dairy Cow's) into Colony 3 (Rubber Ducky's): ok=${ok} toast='${t.toast()}' Colony 3 ${before} -> ${cnt("Colony 3")}`);
  }
  // what the log now does with that name: the phone logs a Count Update on "Colony 3"
  const rr = await w.IsoScripts.runScript(w.IsoApp.store, "isopod_log", { species: "Colony 3", event: "Count Update", quantity: "99" });
  w.IsoApp.local.notify(); await tick(80);
  console.log("Count Update 99 on Colony 3:", J(rr), "->", show(lists().tanks.filter((x) => x.summary === "Colony 3")));
  const entsC3 = lists().log.map((x) => P(x.description)).filter((d) => d.species === "Colony 3").map((d) => `${d.event} ${d.qty || ""} (${d.note || ""})`);
  console.log("entries filed under Colony 3:", entsC3.join(" | "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
