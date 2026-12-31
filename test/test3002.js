// test3002 (Duet R5 blocker 1): a sync where a bin was RENAMED (not only added) to a name the other side also has ends with
// two names, never two bins with one name and one shared log. The phone renames Dairy Cow → "Colony X" while the dashboard
// renames Rubber Ducky → "Colony X" (or adds a new "Colony X"): the phone's bin becomes "Colony X (2)" with all its entries
// and the sync says so (isopodlogic.js dupRename). A phone bin renamed away from a name the other side then takes is no
// clash. Built on Duet's repro (reports/2026-12-26-R5/partC/repro/d6/r5-sync-rename.js) and test2703.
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
    if (/Another Line Or Morph\?/.test(t.toast())) await t.click("#edsave", 200); // (E5: a rename into another species asks first, test6552)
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
    if (d$("#edsave")) { d$("#edsave").click(); await tick(200); } // (E5: a rename into another species asks first)
    return dash.store.lists.tanks.map((x) => x.summary).join("/");
  };
  let a = "", b = "";
  if (scn === 1) { a = await phoneRename("Dairy Cow", "Colony X"); b = await dashRename("Rubber Ducky", "Colony X"); }
  if (scn === 2) { a = await phoneRename("Dairy Cow", "Colony X"); b = J(await dash.run("isopod_add", { species: "Colony X", count: "7" })); }
  if (scn === 3) { a = J(await w.IsoScripts.runScript(w.IsoApp.store, "isopod_add", { species: "Colony X", count: "7" })); w.IsoApp.local.notify(); await tick(60); b = await dashRename("Rubber Ducky", "Colony X"); }
  if (scn === 4) { a = await phoneRename("Rubber Ducky", "Ducky Bin"); b = await phoneRename("Dairy Cow", "Rubber Ducky"); }
  const r = await link().sync({ manual: true }); await tick(150);
  const show = (arr) => arr.map((x) => `${x.summary}[${P(x.description).count}]`).sort().join("; ");
  const fold = (n) => String(n).toLowerCase().replace(/\s+/g, " ").trim();
  const label = { 1: "phone renames Dairy Cow to Colony X, dashboard renames Rubber Ducky to Colony X", 2: "phone renames Dairy Cow to Colony X, dashboard adds a new Colony X", 3: "phone adds a new Colony X, dashboard renames Rubber Ducky to Colony X", 4: "phone renames Rubber Ducky away and Dairy Cow to Rubber Ducky" }[scn];
  const pn = lists().tanks.map((x) => fold(x.summary)), hn = dash.store.lists.tanks.map((x) => fold(x.summary));
  check(r && r.status === "done" && new Set(pn).size === pn.length && new Set(hn).size === hn.length && show(lists().tanks) === show(dash.store.lists.tanks), `${label}: every name once, both sides alike (${a} · ${b} → phone ${show(lists().tanks)} · HA ${show(dash.store.lists.tanks)})`);
  const ents = (n) => lists().log.map((x) => P(x.description)).filter((d) => d.type === "event" && d.species === n).map((d) => `${d.event} ${d.qty || ""}`.trim());
  if (scn === 1) {
    check(show(lists().tanks) === "Colony X (2)[60]; Colony X[40]", `${label}: the phone's bin is Colony X (2)`);
    check(J(ents("Colony X (2)")) === J(["Added 60"]) && J(ents("Colony X")) === J(["Added 40"]), `${label}: each keeps its own log (${J(ents("Colony X (2)"))} / ${J(ents("Colony X"))})`);
  }
  if (scn === 2) {
    check(show(lists().tanks) === "Colony X (2)[60]; Colony X[7]; Rubber Ducky[40]", `${label}: the phone's renamed bin is Colony X (2)`);
    check(J(ents("Colony X (2)")) === J(["Added 60"]) && J(ents("Colony X")) === J(["Added 7"]), `${label}: each keeps its own log`);
  }
  if (scn === 3) check(show(lists().tanks) === "Colony X (2)[7]; Colony X[40]; Dairy Cow[60]", `${label}: the phone's new bin is Colony X (2)`);
  if (scn === 4) check(show(lists().tanks) === "Ducky Bin[40]; Rubber Ducky[60]" && !(r.pre && r.pre.renamed.length), `${label}: no clash, nothing renamed (${J(r && r.pre)})`);
  if (scn !== 4) {
    check(r.pre && r.pre.renamed.length === 1 && /\(2\)$/.test(r.pre.renamed[0][1]), `${label}: the sync result names the rename (${J(r.pre)})`);
    check(/Renamed Colony X To Colony X \(2\)/.test(link().state.detail || "") || /Renamed Colony X To Colony X \(2\)/.test(t.toast()), `${label}: and says so (${link().state.detail || t.toast()})`);
    // the next entry on "Colony X" is filed under that bin only
    await w.IsoScripts.runScript(w.IsoApp.store, "isopod_log", { species: "Colony X", event: "Count Update", quantity: "99" }); w.IsoApp.local.notify(); await tick(80);
    check(ents("Colony X").includes("Count Update 99") && !ents("Colony X (2)").includes("Count Update 99") && ents("Colony X (2)").length === 1, `${label}: the next entry on Colony X is that bin's alone (${J(ents("Colony X"))} / ${J(ents("Colony X (2)"))})`);
    const r2 = await link().sync({ manual: true }); await tick(150);
    check(r2 && r2.status === "done" && !(r2.pre && r2.pre.renamed.length), `${label}: the next sync has nothing to rename`);
  }
  t.dom.window.close(); dash.w.close();
}
(async () => { for (const s of [1, 2, 3, 4]) await run(s); done("test3002"); })().catch((e) => { console.log("FAIL", e && e.stack); process.exit(1); });
