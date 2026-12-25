// Room apps sync (test1201): Leaflitter (apps/isopod) and the Isopod Grove dashboard card, through a pretend Home Assistant
// (test/roomlink-ha.js). The owner unlock (7 taps on the build line), sign-in, the first sync's plan, edits both ways
// (the card's own scripts on both sides), deletions both ways with the card's "bins" / "log" deletion records, a
// conflict, app-only fields (guide link, breeder notes) kept through a card edit, offline, token expiry, and the card
// drawing the synced lists.
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const { boot, tick, check, done, read } = require("./iso-boot.js");
const HA = require("./roomlink-ha.js");
const J = JSON.stringify;
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const LINK = ["app/www/haauth.js", "app/www/sync.js", "apps/shared/roomlink.js", "apps/isopod/link/isolink.js"].map(read).join("\n;\n"); // what scripts/build.js puts in www/link.js
const E = { tanks: "todo.isopods", log: "todo.isopod_log", supplies: "todo.isopod_supplies", deleted: "todo.isopod_deleted" };
const until = async (fn, what, ms = 4000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await tick(20); } };

// the dashboard: the Isopod Grove card on Home Assistant's lists (here a Store holding todo items, run by the same
// scripts as HA's script.isopod_log / script.isopod_add: IsoScripts)
async function dashboard() {
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const w = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const toasts = []; w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const mount = () => { const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false }; return c; };
  const name = { [E.tanks]: "tanks", [E.log]: "log", [E.supplies]: "supplies", [E.deleted]: "deleted" };
  const lists = { get: (e) => (name[e] ? store.lists[name[e]] : null), put: (e, a) => { store.lists[name[e]] = a; local.notify(); } };
  return { w, store, local, mount, lists, toasts, run: (s, d) => w.IsoScripts.runScript(store, s, d) };
}

(async () => {
  // ---- Home Assistant: the sample grove (the app's own samples, made by HA's scripts), as the card keeps it ----
  const dash = await dashboard();
  for (const [n, c] of [["Rubber Ducky", "24"], ["Dairy Cow", "60"], ["Powder Orange", "20-30"]]) check((await dash.run("isopod_add", { species: n, count: c })).ok, `HA: ${n} added`);
  for (const d of [{ species: "Dairy Cow", event: "Mancae Spotted" }, { species: "Dairy Cow", event: "Protein" }, { species: "Powder Orange", event: "Calcium" }, { species: "", event: "Bought", what: "Leaf Litter", price: "12.99", cat: "Supplies" }, { species: "Dairy Cow", event: "Sold", quantity: "10", price: "35", buyer: "Local Expo", cat: "Isopods" }]) await dash.run("isopod_log", d);
  const ha = HA.make(dash.lists, { redirect: "app.onemoretank.isopods://auth-callback", pagesUp: true });
  const plug = HA.plugins(ha);

  const t = await boot();
  const { w } = t;
  // the phone's plugins for the sign-in, then the link (on a phone: link.js, loaded by isoapp.js on a test build)
  const P0 = w.Capacitor.Plugins, add0 = P0.App.addListener;
  P0.App.addListener = (ev, fn) => { plug.App.addListener(ev, fn); return add0.call(P0.App, ev, fn); };
  P0.App.getLaunchUrl = async () => null;
  Object.assign(P0, { Browser: plug.Browser, CapacitorHttp: plug.CapacitorHttp, SecureStoragePlugin: plug.SecureStoragePlugin });
  w.WebSocket = ha.WS;
  w.eval(LINK);
  w.IsoApp.loadLink();
  await tick(80);
  const link = () => w.IsoApp.link;
  check(!!link() && link().app.appName === "Leaflitter", "a test build has the link");
  const lists = () => w.IsoApp.store.lists;
  const bins = () => lists().tanks.map((x) => x.summary).sort();

  // ---- hidden until 7 taps on the build line (More) ----
  await t.tab("more");
  check(!t.$("#rl_card"), "no Home Assistant section before the taps");
  for (let i = 0; i < 6; i++) await t.click("#isover", 20);
  check(!link().isOwner(), "6 taps do nothing");
  await t.click("#isover");
  await until(() => link().isOwner() && t.$("#rl_card"), "the link shows on More");
  check(/Home Assistant Link Shown/.test(t.toast()), `toast: ${t.toast()}`);

  // ---- sign in (Pages is up: its page is the client_id) ----
  const u = t.$("#rl_url"); u.value = "https://stephen.ui.nabu.casa/lovelace/isopods"; u.dispatchEvent(new w.Event("input", { bubbles: true, composed: true }));
  await t.click('[data-link="signin"]');
  await tick(40);
  const au = new URL(plug.opened[0]);
  check(au.origin === "https://stephen.ui.nabu.casa" && au.searchParams.get("client_id") === "https://stephenevans0906.github.io/ha-animal-room-cards/link/leaflitter/", "the address is cleaned and the Pages client_id is used");
  check(au.searchParams.get("redirect_uri") === "app.onemoretank.isopods://auth-callback", "Leaflitter's own redirect");
  await plug.callback(`app.onemoretank.isopods://auth-callback?code=${ha.code()}&state=${au.searchParams.get("state")}`);
  await until(() => link().state.plan, "the first sync waits for OK");
  check(/First sync/.test(link().state.plan) && /3 colonies added/.test(link().state.plan), `plan: ${link().state.plan}`);
  check(lists().tanks.length === 0, "nothing changed before OK");
  await t.tab("more");
  check(!!t.$("#rl_plan"), "the plan is on More");
  await t.click('[data-link="plango"]');
  await until(() => !link().state.busy && !link().state.plan && lists().tanks.length === 3, "first sync done");
  check(J(bins()) === J(["Dairy Cow", "Powder Orange", "Rubber Ducky"]), `colonies on the phone: ${bins()}`);
  check(lists().log.length === dash.store.lists.log.length, "every log entry came across");
  check(t.$$("[data-open]").length >= 0 && /✅ Synced/.test(t.toast()), `toast: ${t.toast()}`);
  check(/3 Colonies/.test(t.$("#rl_last").textContent), t.$("#rl_last").textContent);

  // ---- the phone logs (the card in the app, its isopod_log), and adds a field only the app uses ----
  await w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Misted & Fed" } });
  const rd = lists().tanks.find((x) => x.summary === "Rubber Ducky");
  await w.IsoApp.local.hass.callService("todo", "update_item", { entity_id: E.tanks, item: rd.uid, description: J({ ...P(rd.description), guide: "cubaris-murina-rubber-ducky", breeder: { lineage: "Expo 2026" }, updated: Date.now(), v: 2 }) });
  let r = await link().sync({ manual: true });
  check(r && r.status === "done", `phone → HA: ${r && r.status}`);
  const rdHA = () => P(dash.store.lists.tanks.find((x) => x.summary === "Rubber Ducky").description);
  check(rdHA().guide === "cubaris-murina-rubber-ducky" && rdHA().breeder && rdHA().breeder.lineage === "Expo 2026", "app-only fields are in Home Assistant's record");
  check(dash.store.lists.log.some((x) => P(x.description).event === "Misted & Fed" && P(x.description).species === "Rubber Ducky"), "the phone's misting is in Home Assistant");

  // ---- the dashboard card logs a count on Rubber Ducky (HA's script): the bin's other fields stay ----
  const card = dash.mount(); await tick(60);
  await card._script("isopod_log", { species: "Rubber Ducky", event: "Count Update", quantity: "40" });
  check(rdHA().guide === "cubaris-murina-rubber-ducky", "the card's count kept the guide link");
  r = await link().sync({ manual: true });
  const rdPh = () => P(lists().tanks.find((x) => x.summary === "Rubber Ducky").description);
  check(String(rdPh().count) === "40" && rdPh().breeder && rdPh().breeder.lineage === "Expo 2026", `the card's count is on the phone and the app's fields stay: ${J(rdPh())}`);

  // ---- deletions: the card deletes a log entry (its "log" record); the phone deletes one (its card, same code) ----
  const mancae = dash.store.lists.log.find((x) => P(x.description).event === "Mancae Spotted");
  await card._removeLog(E.log, mancae.uid, "Mancae Spotted");
  check(dash.store.lists.deleted.some((x) => P(x.description).list === "log"), "the card left its deletion record");
  const prot = lists().log.find((x) => P(x.description).event === "Protein");
  await w.IsoApp.card._removeLog(E.log, prot.uid, "Protein");
  check(lists().deleted.length >= 1, "the app's card left one on the phone");
  r = await link().sync({ manual: true });
  check(r.status === "done", `deletions synced: ${r.status} ${J(r.counts)}`);
  check(!lists().log.some((x) => P(x.description).event === "Mancae Spotted"), "the card's deletion reached the phone");
  check(!dash.store.lists.log.some((x) => P(x.description).event === "Protein"), "the phone's deletion reached Home Assistant");
  // a deletion record that names todo.isopods "bins" (as the card does) removes the bin on the other side
  const po = dash.store.lists.tanks.find((x) => x.summary === "Powder Orange");
  await dash.store.applyOps([{ op: "remove", list: "tanks", uid: po.uid }, { op: "add", list: "deleted", summary: String(P(po.description).id), description: J({ id: P(po.description).id, list: "bins", deleted: Date.now(), summary: "Powder Orange", v: 1 }) }]);
  r = await link().sync({ manual: true });
  check(!lists().tanks.some((x) => x.summary === "Powder Orange"), "a bins deletion record removes the colony on the phone");

  // ---- a conflict: Dairy Cow edited on both sides, the newer edit wins ----
  const dcH = dash.store.lists.tanks.find((x) => x.summary === "Dairy Cow");
  await dash.store.applyOps([{ op: "update", list: "tanks", uid: dcH.uid, description: J({ ...P(dcH.description), notes: "older (dashboard)", updated: Date.now() - 60000 }) }]);
  const dcP = lists().tanks.find((x) => x.summary === "Dairy Cow");
  await w.IsoApp.store.applyOps([{ op: "update", list: "tanks", uid: dcP.uid, description: J({ ...P(dcP.description), notes: "newer (phone)", updated: Date.now() }) }]);
  r = await link().sync({ manual: true });
  check(r.counts.conflicts === 1, "one conflict");
  check(P(dash.store.lists.tanks.find((x) => x.summary === "Dairy Cow").description).notes === "newer (phone)", "the newer edit won in Home Assistant");

  // ---- offline, then token expiry ----
  ha.down = true; const keep = J(lists());
  r = await link().sync({ manual: true });
  check(r === null && /Couldn't Sync/.test(t.toast()) && J(lists()) === keep, "offline: nothing changed, it says so");
  ha.down = false;
  ha.refresh.clear(); link().state.auth.expiresAt = 0;
  await link().sync({ manual: true });
  check(!link().signedIn && link().state.view === "out" && /Sign in again/i.test(t.toast()), `expired: signed out (${t.toast()})`);
  check(J(lists()) === keep, "phone data kept");

  // ---- the dashboard card draws the synced lists ----
  const c2 = dash.mount(); await tick(80);
  const txt = c2.shadowRoot.textContent;
  check(/Rubber Ducky/.test(txt) && /Dairy Cow/.test(txt) && !/Can't Show/.test(txt), "the card draws Home Assistant's synced lists");
  // and the phone's lists, put where the card reads them, draw the same colonies
  const d2 = await dashboard();
  for (const n of ["tanks", "log", "supplies", "deleted"]) d2.store.lists[n] = JSON.parse(J(lists()[n]));
  const c3 = d2.mount(); await tick(80);
  check(/Rubber Ducky/.test(c3.shadowRoot.textContent) && /Dairy Cow/.test(c3.shadowRoot.textContent) && !/Can't Show/.test(c3.shadowRoot.textContent), "the card draws the phone's lists");
  done("test1201");
})().catch((e) => { console.error(e); process.exit(1); });
