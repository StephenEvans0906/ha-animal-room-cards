// R5 part C: a sync where a RENAME (not a new bin) meets a bin of the same name on the other side. D6 B3's fix
// (dupRename) covers a new phone bin; this tries the rename paths. Built on d6-sync-samename.js.  REPO=<checkout> node r5-sync-rename.js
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

async function run(scn) {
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
  const phoneRename = async (from, to) => {
    if (t.$("#close")) await t.click("#close");
    await t.tab("colonies"); await t.click(`[data-open="${from}"]`, 80);
    const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn");
    await t.click(eb, 80); t.type("#ed_name", to); await t.click("#edsave", 200);
    const m = t.toast(); if (t.$("#close")) await t.click("#close"); return m;
  };
  const dcard = dash.mount(); await tick(80);
  const dsr = () => dcard.shadowRoot, d$ = (s) => dsr().querySelector(s);
  const dashRename = async (from, to) => {
    if (d$("#close")) { d$("#close").click(); await tick(60); }
    d$(`[data-open="${from}"]`).click(); await tick(80);
    const eb = [...dsr().querySelectorAll("button")].find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn");
    eb.click(); await tick(80);
    const n = d$("#ed_name"); n.value = to; n.dispatchEvent(new dash.w.Event("input", { bubbles: true }));
    d$("#edsave").click(); await tick(200);
    return dash.store.lists.tanks.map((x) => x.summary).join("/");
  };
  let a = "", b = "";
  if (scn === 1) { a = await phoneRename("Dairy Cow", "Colony X"); b = await dashRename("Rubber Ducky", "Colony X"); }
  if (scn === 2) { a = await phoneRename("Dairy Cow", "Colony X"); b = J(await dash.run("isopod_add", { species: "Colony X", count: "7" })); }
  if (scn === 3) { a = J(await w.IsoScripts.runScript(w.IsoApp.store, "isopod_add", { species: "Colony X", count: "7" })); w.IsoApp.local.notify(); await tick(60); b = await dashRename("Rubber Ducky", "Colony X"); }
  const r = await link().sync({ manual: true }); await tick(150);
  const show = (arr) => arr.map((x) => `${x.summary}[${P(x.description).count}]`).join("; ");
  const fold = (n) => String(n).toLowerCase().replace(/\s+/g, " ").trim();
  const dupP = lists().tanks.filter((x) => fold(x.summary) === "colony x").length, dupH = dash.store.lists.tanks.filter((x) => fold(x.summary) === "colony x").length;
  const label = { 1: "phone renames Dairy Cow to Colony X, dashboard renames Rubber Ducky to Colony X (both bins were in the last sync)", 2: "phone renames Dairy Cow to Colony X, dashboard adds a new Colony X", 3: "phone adds a new Colony X, dashboard renames Rubber Ducky to Colony X" }[scn];
  console.log(`${dupP > 1 || dupH > 1 ? "MIXED " : "HELD  "} ${label} :: phone '${a}' · dash '${b}' · sync ${r && r.status} · phone bins: ${show(lists().tanks)} · HA bins: ${show(dash.store.lists.tanks)}`);
  if (dupP > 1) {
    const ents = lists().log.map((x) => P(x.description)).filter((d) => fold(d.species) === "colony x").map((d) => d.event + " " + (d.qty || ""));
    console.log(`        entries filed under Colony X on the phone: ${ents.join(" | ")}`);
    const rr = await w.IsoScripts.runScript(w.IsoApp.store, "isopod_log", { species: "Colony X", event: "Count Update", quantity: "99" }); w.IsoApp.local.notify(); await tick(80);
    console.log(`        a Count Update 99 on "Colony X": ${J(rr)} -> phone bins ${show(lists().tanks)}`);
  }
  t.dom.window.close(); dash.w.close();
}
(async () => { for (const s of [1, 2, 3]) { try { await run(s); } catch (e) { console.log("ERROR scenario", s, e.message); } } process.exit(0); })();
