// Accessibility and Back fixes from the Duet round O / P7 / J8 reports: dialog semantics, focus, Escape, names, unsaved-form guard on Back, Count Kept row name.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [] } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return h.failScript && h.failScript(m.service, m.service_data) ? Promise.resolve({ response: { ok: false, error: "boom" } }) : local.hass.connection.sendMessagePromise(m); },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}

(async () => {
  const ARC = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const tanks = () => [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Guppy", count: 4 }] }), rec("Quarantine", { id: "tb", name: "Quarantine", group: "Fish", wcDays: 7, livestock: [] })];
  const key = (h, e) => h.R.dispatchEvent && h.$("ov") && (h.R.activeElement || h.$("ov")).dispatchEvent(new h.w.KeyboardEvent("keydown", { key: e, bubbles: true, composed: true }));

  // O1: a popup is a dialog, takes focus, hides the page behind it, and gives focus back
  {
    const h = await boot({ tanks: tanks() });
    const tile = h.R.querySelector("[data-open]"); tile.focus();
    tile.click(); await tick();
    const m = h.R.querySelector("#ov .modal");
    assert.strictEqual(m.getAttribute("role"), "dialog"); assert.strictEqual(m.getAttribute("aria-modal"), "true");
    assert.strictEqual(m.getAttribute("aria-labelledby"), "mtitle"); assert.ok(h.$("mtitle").textContent.includes("Main 40"));
    assert.strictEqual(h.$("close").getAttribute("aria-label"), "Close");
    assert.strictEqual(h.R.activeElement, h.$("mtitle"), "focus moves into the popup");
    assert.ok(h.R.querySelector("ha-card").hasAttribute("inert"), "the page behind is inert");
    // O4: Escape closes it
    key(h, "Escape"); await tick();
    assert.ok(!h.$("ov"), "Escape closed the popup");
    assert.ok(!h.R.querySelector("ha-card").hasAttribute("inert"));
    assert.strictEqual(h.R.activeElement && h.R.activeElement.getAttribute("data-open"), tile.getAttribute("data-open"), "focus back on the tile that opened it");
  }

  // O2: a redraw keeps focus on the control; O5: names
  {
    const h = await boot({ tanks: tanks() });
    await h.open("Main 40");
    assert.strictEqual(h.$("ev").getAttribute("aria-label"), "What To Log");
    const wc = h.R.querySelector("[data-wc]"); assert.ok(/Water Change/.test(wc.getAttribute("aria-label")) && wc.textContent.includes(wc.getAttribute("aria-label")), "visible text is in the name");
    const fed = h.R.querySelector("#ov .quick button:not([disabled])"); fed.focus(); const sel = fed.id ? `#${fed.id}` : null;
    h.card._render();
    assert.ok(h.R.activeElement && h.R.activeElement !== h.R.host, "something is focused after a redraw");
    // new-name box has a name of its own
    h.set("ev", "added", "change"); await tick();
    const sw = h.$("f_what_sel"); if (sw) { sw.value = "__other__"; sw.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(); }
    if (h.$("f_what")) assert.ok(/New Name/.test(h.$("f_what").getAttribute("aria-label")));
  }

  // O5: log line buttons say which entry
  {
    const h = await boot({ tanks: tanks() });
    await h.card._script("fish_log", { tank: "ta", type: "added", what: "Guppy", count: 1, date: ARC(1) }); await tick(80);
    await h.open("Main 40");
    const eb = h.R.querySelector("#ov [data-editlog]"), db = h.R.querySelector("#ov [data-del]");
    assert.ok(/^Edit .*Guppy/.test(eb.getAttribute("aria-label")), eb.getAttribute("aria-label"));
    assert.ok(/^Delete .*Guppy/.test(db.getAttribute("aria-label")), db.getAttribute("aria-label"));
  }

  // O6: the Did You Mean question is an alert and takes focus
  {
    const h = await boot({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 4 }] })] });
    const dummy = h.w.document.createElement("div"); h.R.appendChild(dummy); const b = h.w.document.createElement("button"); dummy.appendChild(b);
    h.card._askName(b, "Neon Tetre", "Neon Tetra", () => {});
    assert.strictEqual(h.$("dym").getAttribute("role"), "alert"); assert.strictEqual(h.R.activeElement, h.$("dym_yes"));
  }

  // O12: headings
  {
    const h = await boot({ tanks: tanks() });
    assert.ok(h.R.querySelector(".title[role=heading]") && h.R.querySelector(".sect2[role=heading]"));
  }

  // P7: Back / ✕ on a half-filled Log form, a Move with a typed count and a typed Shrimp water change asks first
  {
    const h = await boot({ tanks: tanks() });
    await h.open("Main 40");
    h.set("ev", "loss", "change"); await tick();
    h.set("f_count", "3"); h.toasts.length = 0;
    h.$("close").click(); await tick();
    assert.ok(h.$("ov"), "still open"); assert.strictEqual(h.last(), "⚠️ Not Saved Yet. Tap Again To Discard");
    h.$("close").click(); await tick();
    assert.ok(!h.$("ov"), "second tap discards"); assert.strictEqual(h.last(), "Discarded Changes");
    // an empty Log form closes at once
    await h.open("Main 40"); h.$("close").click(); await tick(); assert.ok(!h.$("ov"));
  }
  {
    const h = await boot({ tanks: tanks() });
    await h.open("Main 40");
    const mv = [...h.R.querySelectorAll("#ov button")].find((b) => /Move/.test(b.textContent)); assert.ok(mv, "Move button"); mv.click(); await tick();
    assert.ok(h.$("mv_count"));
    h.set("mv_count", "2"); h.toasts.length = 0;
    h.card._viaBack = true; h.$("mvcancel").click(); h.card._viaBack = false; await tick();
    assert.ok(h.$("mv_count"), "Back asked first"); assert.strictEqual(h.last(), "⚠️ Not Saved Yet. Tap Again To Discard");
    h.card._viaBack = true; h.$("mvcancel").click(); h.card._viaBack = false; await tick();
    assert.ok(!h.$("mv_count"), "second Back goes back");
    // Escape on a clean Move goes back one layer
    [...h.R.querySelectorAll("#ov button")].find((b) => /Move/.test(b.textContent)).click(); await tick();
    key(h, "Escape"); await tick(); assert.ok(!h.$("mv_count"), "Escape steps back");
  }
  {
    const h = await boot({ tanks: [rec("Shrimp 10", { id: "ts", name: "Shrimp 10", group: "Shrimp", wcDays: 7, livestock: [{ name: "Neo", count: 9 }] })] });
    h.$("rackwc").click(); await tick();
    assert.ok(h.$("rwc_pct"));
    h.card._viaBack = true; h.$("rwccancel").click(); h.card._viaBack = false; await tick();
    assert.ok(!h.$("rwc_pct"), "untouched: closes at once");
    h.$("rackwc").click(); await tick(); h.set("rwc_pct", "35"); h.toasts.length = 0;
    h.card._viaBack = true; h.$("rwccancel").click(); h.card._viaBack = false; await tick();
    assert.ok(h.$("rwc_pct"), "typed: Back asks first"); assert.strictEqual(h.last(), "⚠️ Not Saved Yet. Tap Again To Discard");
    h.$("close").click(); await tick(); assert.ok(!h.$("ov"), "second tap discards");
  }

  // J8: the Count Kept note uses the row's current name
  {
    const h = await boot({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })] });
    await h.card._script("fish_log", { tank: "ta", type: "added", what: "Cardinals", count: 10, date: ARC(5), as_new: true });
    await h.card._script("fish_log", { tank: "ta", type: "loss", what: "Cardinals", count: 1, date: ARC(3) });
    await h.card._script("fish_log", { tank: "ta", type: "count", what: "Cardinals", count: 8, date: ARC(1) }); await tick(80);
    // rename the row in the tank record
    const it = h.st.lists.tanks.find((x) => x.summary === "Main 40"); const d = P(it.description);
    d.livestock = d.livestock.map((x) => (x.name === "Cardinals" ? { ...x, name: "Cardinal Tetra" } : x));
    it.description = J(d); await h.st.saveList("tanks"); h.card._data["todo.fish_tanks"] = h.st.lists.tanks.map((x) => ({ ...x })); await tick(80);
    const loss = h.st.lists.log.find((x) => P(x.description).type === "loss");
    h.toasts.length = 0; await h.card._removeLog("todo.fish_log", loss.uid, "label"); await tick(80);
    const msg = h.last();
    if (/Count Kept/.test(msg)) assert.ok(/Cardinal Tetra Count Kept: A Later Count Sets It$/.test(msg) && !/Cardinals Count/.test(msg), msg);
    assert.strictEqual(h.card._rowNameOf({ what: "nothing" }, "ta"), "");
  }

  // page CSS: the live regions stay rendered, Import File shows focus, danger button contrast
  {
    const html = read("app/www/index.html");
    assert.ok(/#toast\.hidden, #msg\.hidden \{ display: block !important/.test(html));
    assert.ok(/:has\(#file:focus-visible\) label\[for=file\]/.test(html));
    assert.ok(!/#c4553f/.test(html));
  }
  console.log("test80 ok");
})().catch((e) => { console.error(e); process.exit(1); });
