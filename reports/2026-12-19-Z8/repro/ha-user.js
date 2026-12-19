// Z8: a long-time Home Assistant user's first day with the Siphon build.
//  0. History: six months of real taps (WC, Fed, Test, a sale and a purchase a month) made by the app itself in local mode
//     with a moving fake clock, starting from a real build-82 backup (data/backup82.json: old Plants notes, old rows).
//  A. The dashboard card in Home Assistant (default config, no title) over a fake hass holding that history:
//     every screen, Edit Tank, the old-note plant review, Money, Search, Export. HA light theme.
//  B. The phone app, owner link on, signed in to a fake Home Assistant: sign-in, the first-sync plan, Sync, the card,
//     the Phone Data page, the sync line, a failed sync, Sign Out.
// Census strings → out/census-ha-user.json; run census-report.js after. Run: REPO=<checkout> node ha-user.js
const fs = require("fs"), path = require("path");
const L = require("./lib.js"), C = require("./census2.js"), P = require("./phlib.js");
const { JSDOM } = require(path.join(L.REPO, "node_modules/jsdom"));
const { tick, J } = L; const PJ = JSON.parse;
const show = (label, s) => console.log(`    [${label}] ${String(s).replace(/\s+/g, " ").slice(0, 1200)}`);
const T = async (name, fn) => { try { await fn(); } catch (e) { console.log(`  !! ${name}: ${e.message}`); } };
const DAY = 864e5;

async function history() {
  const b = PJ(fs.readFileSync(path.join(__dirname, "data/backup82.json"), "utf8")).lists;
  // a backup carries no uids (the app adds them on import); give each record one, and move build 82's December
  // entries back to mid June so the six months that follow come after them
  const SHIFT = 180 * DAY;
  const withUid = (arr, f) => arr.map((r, i) => { const d = PJ(r.description); if (f) f(d); return { uid: `u-${d.id || i}`, summary: r.summary, status: r.status, description: J(d) }; });
  const back = (d) => { for (const k of ["sortKey", "ts", "updated"]) if (typeof d[k] === "number") d[k] -= SHIFT; if (d.date) { const t = new Date(d.date + "T12:00:00Z").getTime() - SHIFT; d.date = new Date(t).toISOString().slice(0, 10); } };
  const files = { "fishroom/tanks.json": J(withUid(b.tanks)), "fishroom/log.json": J(withUid(b.log, back)), "fishroom/supplies.json": J(withUid(b.supplies)), "fishroom/deleted.json": "[]" };
  const h = await L.boot(files);
  const start = new h.RealDate(2026, 5, 20, 18, 0).getTime(); // Jun 20 2026, 6 PM
  const tanks = () => [...h.R().querySelectorAll("[data-open]")].map((x) => x.textContent);
  const names = ["Planted 40", "Shrimp 10", "Quarantine 5"];
  for (let d = 0; d < 180; d += 3) {
    h.setNow(start + d * DAY); h.card()._render && h.card()._render(); await tick(25);
    for (const n of names) {
      const btn = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(n)); if (!btn) continue;
      btn.click(); await tick(25);
      const q = (sel) => h.R().querySelector(sel);
      if (d % 6 === 0 && q('[data-wc="30"]')) { q('[data-wc="30"]').click(); await tick(25); }
      if (q("[data-feed]")) { q("[data-feed]").click(); await tick(25); }
      if (d % 15 === 0 && q("[data-test]")) {
        q("[data-test]").click(); await tick(25);
        const set = (id, v) => { const el = h.$(id); if (el) { el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); } };
        set("f_p_temp", "77"); set("f_p_ph", "7.0"); set("f_p_nh3", "0"); set("f_p_no2", "0"); set("f_p_no3", String(10 + (d % 30)));
        if (h.$("logbtn")) { h.$("logbtn").click(); await tick(25); }
      }
      if (h.$("close")) { h.$("close").click(); await tick(25); }
    }
    if (d % 30 === 0) {
      // a monthly sale and purchase, through the header buttons
      L.click(h, "saleopen"); await tick(25);
      const sf = [...h.$("sfor").options].find((o) => /Shrimp 10/.test(o.textContent)); if (sf) L.set(h, "sfor", sf.value, "change"); await tick(25);
      if (h.$("swhat_sel")) { const o = [...h.$("swhat_sel").options].find((x) => /Cherry/.test(x.textContent)); if (o) L.set(h, "swhat_sel", o.value, "change"); else L.set(h, "swhat", "Cherry Shrimp"); } else L.set(h, "swhat", "Cherry Shrimp");
      L.set(h, "sqty", "5"); L.set(h, "sprice", "15"); L.set(h, "sbuyer", d % 60 ? "Club Auction" : "Facebook Group"); L.click(h, "ssave"); await tick(40);
      if (h.$("close")) { h.$("close").click(); await tick(25); }
      L.click(h, "buyopen"); await tick(25); L.set(h, "bcat", "Food", "change"); await tick(25); L.set(h, "bwhat", "Repashy Soilent Green"); L.set(h, "bprice", "12"); L.click(h, "bsave"); await tick(40);
      if (h.$("close")) { h.$("close").click(); await tick(25); }
    }
  }
  console.log(`  toasts: ${h.toasts.length}, last: ${h.toasts.slice(-3).join(" / ")}`);
  const lists = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) lists[n] = PJ(h.files[`fishroom/${n}.json`] || "[]");
  // the HA copy keeps the old Plants notes un-reviewed (as on the dashboard before the plant list existed)
  console.log(`  history: ${lists.tanks.length} tanks, ${lists.log.length} log entries, ${lists.supplies.length} supplies; clock now ${new h.RealDate(h.w.Date.now()).toISOString().slice(0, 10)}`);
  return { lists, now: h.w.Date.now() };
}

// ---- A. the dashboard card in Home Assistant ----
function fakeHass(lists, themes) {
  const ENT = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };
  const L2 = {}; for (const [n, e] of Object.entries(ENT)) L2[e] = PJ(J(lists[n] || [])); L2["todo.fish_notes"] = [];
  const subs = {}; let k = 0; const calls = [];
  const push = (e) => (subs[e] || []).forEach((cb) => cb({ items: PJ(J(L2[e])) }));
  const hass = {
    connection: {
      subscribeMessage: (cb, m) => { (subs[m.entity_id] = subs[m.entity_id] || []).push(cb); setTimeout(() => cb({ items: PJ(J(L2[m.entity_id] || [])) }), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => { if (m.type === "call_service" && m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: PJ(J(L2[e] || [])) } } }; } throw new Error("not in fake"); },
    },
    callService: async (dom, s, d) => {
      calls.push(`${dom}.${s}`);
      if (dom !== "todo") throw new Error(`Service ${dom}.${s} not found`);
      const Lx = L2[d.entity_id]; const find = (r) => { const i = Lx.findIndex((x) => x.uid === r || x.summary === r); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
      if (s === "add_item") Lx.push({ uid: `ha-${++k}`, summary: d.item, status: "needs_action", description: d.description || "" });
      else if (s === "update_item") { const i = find(d.item); Lx[i] = { ...Lx[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}) }; }
      else if (s === "remove_item") for (const r of [].concat(d.item)) Lx.splice(find(r), 1);
      setTimeout(() => push(d.entity_id), 0); return {};
    },
    services: { todo: { add_item: {}, update_item: {}, remove_item: {}, get_items: {} } }, states: {}, user: { name: "Stephen" },
    themes: themes || { darkMode: false }, language: "en", locale: { language: "en" },
  };
  return { hass, calls, lists: L2 };
}
async function dashboard(lists, now) {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "outside-only", url: "https://homeassistant.local:8123/fish-room/0" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date, shift = now - RD.now(); w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  // Home Assistant's default LIGHT theme variables on <html> (what a dashboard user on the default theme has)
  w.document.documentElement.setAttribute("style", "--primary-text-color:#212121;--secondary-text-color:#727272;--primary-color:#03a9f4;--card-background-color:#ffffff;--secondary-background-color:#e5e5e5;--divider-color:rgba(0,0,0,.12);--text-primary-color:#ffffff;--error-color:#db4437;--warning-color:#ffa600;--success-color:#43a047");
  for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(L.read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const fk = fakeHass(lists);
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card" });
  const toasts = []; card.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  w.document.body.appendChild(card); card.hass = fk.hass; await tick(150);
  const h = { w, toasts, card: () => card, R: () => card.shadowRoot, $: (id) => card.shadowRoot.getElementById(id), files: {} };
  h.pageText = () => card.shadowRoot.querySelector("ha-card").textContent.replace(/\s+/g, " ").trim();
  h.modalText = () => { const m = card.shadowRoot.querySelector(".modal"); return m ? m.textContent.replace(/\s+/g, " ").trim() : "(no popup)"; };
  return { h, fk };
}
const closeAll = async (h) => { for (let i = 0; i < 4 && h.$("ov"); i++) { const b = h.$("lecancel") || h.$("edcancel") || h.$("mvcancel") || h.$("plhistclose") || h.$("close"); if (!b) break; b.click(); await tick(60); } };

(async () => {
  console.log("=== 0. Six months of history (app, local mode, fake clock) ===");
  const { lists, now } = await history();

  console.log("\n=== A. Dashboard card in Home Assistant (default config, HA light theme) ===");
  const { h, fk } = await dashboard(lists, now);
  const scan = (where) => { C.scan(h, `dashboard: ${where}`); h.toasts.forEach((t) => C.addToast(t, `dashboard: ${where}`)); };
  scan("main"); show("dashboard main", h.pageText());
  for (const b of [...h.R().querySelectorAll("[data-open]")]) {
    const name = b.textContent.trim().split(/\s{2,}|\n/)[0];
    await T(`tank ${name}`, async () => {
      b.click(); await tick(80); scan(`${name} popup`); show(`${name} popup`, h.modalText().slice(0, 900));
      for (const ev of ["wc", "test", "feed", "loss", "sale", "expense", "count", "added", "note", "trim", "treat", "dose"]) { const s = h.$("ev"); if (!s) break; s.value = ev; s.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(20); scan(`${name} log form ${ev}`); }
      if (h.$("plreview")) { h.$("plreview").click(); await tick(60); scan(`${name} plant review`); show(`${name} plant review`, h.modalText().slice(0, 900)); await closeAll(h); b.click(); await tick(60); }
      if (h.$("editbtn")) { h.$("editbtn").click(); await tick(60); scan(`${name} Edit Tank`); show(`${name} Edit Tank`, h.modalText().slice(0, 700)); }
      await closeAll(h);
    });
  }
  for (const id of ["moneyopen", "buyopen", "saleopen", "searchbtn", "supadd", "exportopen", "addtankbtn"]) await T(id, async () => {
    if (!h.$(id)) { console.log(`  (no #${id} on the dashboard)`); return; }
    h.$(id).click(); await tick(80);
    if (id === "searchbtn" && h.$("sq")) { h.$("sq").value = "cherry"; h.$("sq").dispatchEvent(new h.w.Event("input", { bubbles: true })); await tick(80); }
    scan(id); show(id, h.modalText().slice(0, 700)); await closeAll(h);
  });
  await T("dashboard WC tap", async () => { const b = h.R().querySelector("[data-open]"); b.click(); await tick(60); h.R().querySelector('[data-wc="30"]').click(); await tick(200); scan("after a WC tap"); show("toast", h.toasts.slice(-1)[0]); await closeAll(h); });
  console.log(`  services called: ${[...new Set(fk.calls)].join(", ")}`);

  console.log("\n=== B. Phone app, owner link on, signed in to a fake Home Assistant ===");
  const ha = P.fakeHA({ "todo.fish_tanks": lists.tanks, "todo.fish_log": lists.log, "todo.fish_supplies": lists.supplies, "todo.fish_deleted": lists.deleted });
  const http = async (r) => (/auth\/token/.test(r.url) ? { status: 200, data: { access_token: "A", refresh_token: "R", expires_in: 1800 } } : { status: 404, data: "" });
  const files = {};
  const p = await P.boot({ files, owner: true, ha, http, now });
  const ps = (where) => { C.scan(p, `phone: ${where}`); };
  ps("first open (owner, empty phone)"); show("phone first open", p.w.document.body.textContent);
  await T("sign in", async () => {
    p.$("dataopen").click(); await tick(80); ps("Phone Data, signed out");
    p.$("ha_url").value = "abcd1234.ui.nabu.casa"; p.$("ha_signin").click();
    for (let i = 0; i < 40 && !files["fishroom/ha-auth-pending.json"]; i++) await tick(50);
    ps("signing in (browser opened)"); show("ha_wait", p.$("hacard").textContent);
    const st = PJ(files["fishroom/ha-auth-pending.json"]).state;
    await p.fire("appUrlOpen", { url: `app.siphon.tanks://auth-callback?code=C&state=${st}` }, 1200);
    ps("after sign-in"); show("plan shown", p.shown("sync_plan")); show("plan text", p.$("sp_text").textContent); show("ha_status", p.$("ha_status").textContent); show("ha_detail", p.$("ha_detail").textContent); show("msg", p.msg());
    if (p.shown("sync_plan")) { p.$("sp_go").click(); for (let i = 0; i < 30 && p.shown("sync_plan"); i++) await tick(60); await tick(300); }
    ps("after the first Sync"); show("ha_status", p.$("ha_status").textContent); show("ha_detail", p.$("ha_detail").textContent); show("msg", p.msg()); show("syncline", p.$("syncline").textContent);
  });
  await T("card", async () => {
    p.$("back").click(); await tick(150); ps("card after sync"); show("phone card", p.R().querySelector("ha-card").textContent);
    show("syncline", `${p.$("syncline").className} | ${p.$("syncline").textContent}`);
    for (const b of [...p.R().querySelectorAll("[data-open]")]) { b.click(); await tick(60); ps("phone tank popup"); if (p.R().getElementById("plreview")) { p.R().getElementById("plreview").click(); await tick(60); ps("phone plant review"); } for (let i = 0; i < 3 && p.R().getElementById("close"); i++) { (p.R().getElementById("lecancel") || p.R().getElementById("edcancel") || p.R().getElementById("close")).click(); await tick(40); } }
    // a WC on the phone, then a sync
    const b = p.R().querySelector("[data-open]"); b.click(); await tick(60); p.R().querySelector('[data-wc="30"]').click(); await tick(300);
    ps("phone after WC"); show("toast", p.toast());
    if (p.R().getElementById("close")) p.R().getElementById("close").click(); await tick(60);
  });
  await T("sync down", async () => {
    ha.hooks.connect = () => "error";
    p.$("dataopen").click(); await tick(60); p.$("ha_check").click(); await tick(1500);
    ps("sync failed"); show("ha_status", p.$("ha_status").textContent); show("ha_detail", p.$("ha_detail").textContent); show("msg", p.msg()); show("syncline", p.$("syncline").textContent);
    ha.hooks.connect = null;
    p.$("back").click(); await tick(100); ps("card after failed sync"); show("syncline", `${p.$("syncline").className} | ${p.$("syncline").textContent}`);
  });
  await T("sign out", async () => {
    p.$("dataopen").click(); await tick(60);
    p.$("ha_signout").click(); await tick(100); ps("sign out armed"); show("ha out armed", `${p.$("ha_signout").textContent} | ${p.msg()}`);
    p.$("ha_signout").click(); await tick(600); ps("signed out"); show("after sign out", `${p.msg()} | ${p.$("hacard").textContent}`);
  });
  const out = path.join(__dirname, "..", "out", "census-ha-user.json");
  fs.writeFileSync(out, J([...C.seen.values()].map((v) => ({ ...v, where: [...v.where] }))));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
