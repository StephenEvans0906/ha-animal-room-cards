// ZR part B (4): adding a tank with starting animals on the dashboard card (real card in jsdom, dashboard mode:
// FishLogic run by the card, todo actions on a fake Home Assistant), including Z2 K1 (a renamed tank once had that name),
// then the phone syncs (real sync.js / Store / localhass, as in the Z3 harness).
//   REPO=<checkout> node zr-dash-addtank.js
const path = require("path"), fs = require("fs");
const L = require("./z3lib.js"); const { Phone } = require("./devices.js");
const { JSDOM } = require(path.join(L.REPO, "node_modules", "jsdom"));
const { J, P, REAL, EID } = L;
const read = (p) => fs.readFileSync(path.join(L.REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const EIDS = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted", "todo.fish_notes": "notes" };
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// fake Home Assistant for the card (test61's, trimmed): todo lists with live subscriptions
function fakeHA(lists) {
  let n = 0;
  const h = { lists, subs: [] };
  const push = () => { for (const { eid, cb } of h.subs) cb({ items: (h.lists[EIDS[eid]] || []).map((x) => ({ ...x })) }); };
  h.hass = {
    services: { script: {}, todo: {} }, states: {}, user: { name: "T" }, language: "en", locale: { language: "en" }, themes: {}, config: {},
    connection: {
      subscribeMessage(cb, msg) { h.subs.push({ eid: msg.entity_id, cb }); Promise.resolve().then(() => cb({ items: (h.lists[EIDS[msg.entity_id]] || []).map((x) => ({ ...x })) })); return Promise.resolve(() => {}); },
      async sendMessagePromise(m) {
        if (m.domain === "todo" && m.service === "get_items") { const eid = m.target.entity_id; return { response: { [eid]: { items: (h.lists[EIDS[eid]] || []).map((x) => ({ ...x })) } } }; }
        if (m.domain === "script") return { response: { ok: false, error: "script called" } };
        throw new Error(`unexpected ${m.domain}.${m.service}`);
      },
    },
    async callService(domain, service, d) {
      if (h.failWrite && h.failWrite(service, d)) throw new Error("Connection lost");
      const L2 = h.lists[EIDS[d.entity_id]];
      if (service === "add_item") L2.push({ uid: `n${++n}`, summary: d.item, status: "needs_action", description: d.description || "" });
      else {
        const i = L2.findIndex((x) => x.uid === d.item); if (i < 0) throw new Error("Unable to find to-do list item");
        if (service === "remove_item") L2.splice(i, 1);
        else { const it = L2[i]; if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; }
      }
      h.lists[EIDS[d.entity_id]] = L2.slice(); push();
    },
  };
  return h;
}
async function card(h) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(c); c.hass = h.hass; await tick(80);
  const R = c.shadowRoot, $ = (id) => R.getElementById(id);
  const set = (id, v, ev = "input") => { const el = $(id); if (!el) throw new Error(`#${id} missing`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); };
  const addTank = async (name, rows) => {
    $("addtankbtn").click(); await tick(); set("ed_name", name);
    for (const [nm, cnt, paid] of rows) { R.querySelector("[data-addrow=ls]").click(); await tick(); const row = [...R.querySelectorAll("#rows_ls .erow")].at(-1); row.querySelector(".r-name").value = nm; row.querySelector(".r-count").value = String(cnt); if (paid != null) row.querySelector(".r-paid").value = String(paid); }
    $("edsave").click(); await tick(300); return toasts.at(-1);
  };
  const renameTank = async (name, to) => {
    const b = [...R.querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); b.click(); await tick();
    $("editbtn").click(); await tick(); set("ed_name", to); $("edsave").click(); await tick(300);
    const x = $("closebtn") || R.querySelector("[data-close]"); if (x) { x.click(); await tick(); }
    return toasts.at(-1);
  };
  return { w, c, R, $, toasts, addTank, renameTank };
}
const tanksOf = (lists) => lists.tanks.map((x) => P(x.description));
const show = (lists) => tanksOf(lists).map((t) => `${t.name} [${t.id}]: ${(t.livestock || []).map((r) => `${r.name} ${r.count}`).join(", ") || "—"}`).join(" | ");
const addedOn = (lists) => lists.log.map((x) => P(x.description)).filter((d) => d.type === "added").map((d) => `${d.what}×${d.count}→${d.tankId}${d.price != null ? ` $${d.price}` : ""}`).join(", ");
let failed = 0;
const verdict = (name, bad, detail) => { if (bad) failed++; console.log(`${bad ? "FAILS" : "ok   "} ${name}\n      ${detail}`); };

async function phoneSync(lists) {
  REAL.t = Date.now(); const ha = L.makeHA();
  for (const [eid, n] of Object.entries(EIDS)) if (n !== "notes") ha.lists[eid] = (lists[n] || []).map((x) => ({ ...x }));
  const ph = await new Phone("phone", ha, L.rng(3), 0, { syncErrors: {}, recountNotes: [] }).start();
  let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true });
  REAL.t += 60000; const r2 = await ph.haSync({ manual: true });
  return { ph, ha, r, r2 };
}

(async () => {
  // A. plain: a new tank with two starting rows (one with Paid)
  {
    const h = fakeHA({ tanks: [rec("Main", { id: "main", name: "Main", group: "Fish", livestock: [] })], log: [], supplies: [], deleted: [], notes: [] });
    const d = await card(h);
    const t1 = await d.addTank("Nano 5", [["Neon", 5, 12.5], ["Amano Shrimp", 10]]);
    const T = tanksOf(h.lists).find((t) => t.name === "Nano 5") || {};
    const ok = T.id && (T.livestock || []).map((r) => `${r.name} ${r.count}`).join(",") === "Neon 5,Amano Shrimp 10" && h.lists.log.every((x) => P(x.description).tankId === T.id);
    verdict("A new tank with starting animals: animals and Added entries on the new tank", !ok, `toast "${t1}"; ${show(h.lists)}; Added: ${addedOn(h.lists)}`);
    const s = await phoneSync(h.lists);
    const same = J(tanksOf(s.ph.lists()).map((t) => [t.id, t.name, (t.livestock || []).map((r) => [r.name, r.count])])) === J(tanksOf(h.lists).map((t) => [t.id, t.name, (t.livestock || []).map((r) => [r.name, r.count])]));
    verdict("A phone sync after it: phone matches, a second sync plans nothing", !same || s.r.status !== "done" || s.r2.r.plan.haOps.length + s.r2.r.plan.phoneOps.length > 0, `sync ${s.r.status}, then ${s.r2.status} (${s.r2.r.plan.haOps.length} HA ops, ${s.r2.r.plan.phoneOps.length} phone ops); phone: ${show(s.ph.lists())}; recount toast: ${J(s.ph.out && s.ph.out.recountNotes)}`);
  }
  // B. Z2 K1: make "QT" with Guppy 3, rename it "Old QT", make a new "QT" with Neon 5 and Amano 10
  {
    const h = fakeHA({ tanks: [], log: [], supplies: [], deleted: [], notes: [] });
    const d = await card(h);
    const t1 = await d.addTank("QT", [["Guppy", 3]]);
    const t2 = await d.renameTank("QT", "Old QT");
    const t3 = await d.addTank("QT", [["Neon", 5, 20], ["Amano", 10]]);
    const T = tanksOf(h.lists), nq = T.find((t) => t.name === "QT") || {}, oq = T.find((t) => t.name === "Old QT") || {};
    const ok = nq.id && nq.id !== "qt" && (nq.livestock || []).map((r) => `${r.name} ${r.count}`).join(",") === "Neon 5,Amano 10" && (oq.livestock || []).map((r) => `${r.name} ${r.count}`).join(",") === "Guppy 3";
    verdict("B (Z2 K1) new QT after renaming the first QT: animals land on the new tank, not on Old QT", !ok, `toasts "${t1}" / "${t2}" / "${t3}"; ${show(h.lists)}; Added: ${addedOn(h.lists)}`);
    const s = await phoneSync(h.lists);
    const ph = tanksOf(s.ph.lists()), pn = ph.find((t) => t.name === "QT") || {}, po = ph.find((t) => t.name === "Old QT") || {};
    const ok2 = (pn.livestock || []).map((r) => `${r.name} ${r.count}`).join(",") === "Neon 5,Amano 10" && (po.livestock || []).map((r) => `${r.name} ${r.count}`).join(",") === "Guppy 3" && s.r2.r.plan.haOps.length + s.r2.r.plan.phoneOps.length === 0;
    verdict("B then the phone syncs: same tanks and counts, settled", !ok2, `sync ${s.r.status}, then ${s.r2.status} (${s.r2.r.plan.haOps.length} HA ops, ${s.r2.r.plan.phoneOps.length} phone ops); phone: ${show(s.ph.lists())}`);
  }
  // C. a new tank whose name is another tank's id ignoring case ("shrimp-rack" vs Shrimp Rack's id), and one with an
  //    existing tank's name in another case (the card refuses a duplicate name? say what it does)
  {
    const h = fakeHA({ tanks: [rec("Shrimp Rack", { id: "shrimp-rack", name: "Shrimp Rack", group: "Shrimp", livestock: [{ name: "Cherry Shrimp", count: 20 }] })], log: [], supplies: [], deleted: [], notes: [] });
    const d = await card(h);
    const t1 = await d.addTank("Shrimp-Rack", [["Neon", 4]]);
    const T = tanksOf(h.lists), sr = T.find((t) => t.id === "shrimp-rack"), nw = T.find((t) => t.name === "Shrimp-Rack");
    const ok = !nw ? /⚠️/.test(t1 || "") && (sr.livestock || []).length === 1 : (nw.livestock || []).map((r) => `${r.name} ${r.count}`).join(",") === "Neon 4" && (sr.livestock || []).length === 1;
    verdict("C new tank named like another tank's id (Shrimp-Rack vs shrimp-rack)", !ok, `toast "${t1}"; ${show(h.lists)}; Added: ${addedOn(h.lists)}`);
    const s = await phoneSync(h.lists);
    verdict("C then the phone syncs: settled", s.r2.r.plan.haOps.length + s.r2.r.plan.phoneOps.length > 0, `sync ${s.r.status}, then ${s.r2.status}; phone: ${show(s.ph.lists())}`);
  }
  // D. Z2 K1 again, with the first starting Added failing to save (the card's fallback puts the animals on the tank by id)
  {
    const h = fakeHA({ tanks: [], log: [], supplies: [], deleted: [], notes: [] });
    const d = await card(h);
    await d.addTank("QT", [["Guppy", 3]]); await d.renameTank("QT", "Old QT");
    let armed = true; h.failWrite = (svc, x) => { if (armed && svc === "add_item" && x.entity_id === "todo.fish_log") { armed = false; return true; } return false; };
    const t3 = await d.addTank("QT", [["Neon", 5], ["Amano", 10]]); h.failWrite = null;
    const T = tanksOf(h.lists), nq = T.find((t) => t.name === "QT") || {}, oq = T.find((t) => t.name === "Old QT") || {};
    const ok = (oq.livestock || []).map((r) => `${r.name} ${r.count}`).join(",") === "Guppy 3" && ["Neon 5", "Amano 10"].every((x) => (nq.livestock || []).map((r) => `${r.name} ${r.count}`).includes(x));
    verdict("D (K1) new QT whose first Added fails: the animals still land on the new QT only", !ok, `toast "${t3}"; ${show(h.lists)}; Added: ${addedOn(h.lists)}`);
    const s = await phoneSync(h.lists);
    verdict("D then the phone syncs: settled", s.r2.r.plan.haOps.length + s.r2.r.plan.phoneOps.length > 0, `sync ${s.r.status}, then ${s.r2.status}; phone: ${show(s.ph.lists())}`);
  }
  console.log(failed ? `${failed} case(s) FAIL` : "all pass");
  process.exit(0);
})();
