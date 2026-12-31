// Purchase after Added (test6404, Duet E3 #8): Livestock › Added 1 Betta, then a Purchase of that Betta to record its price,
// asks once ("Already Added 1 Betta Today"): Just Record The Price saves the money and leaves the count at 1; Add Another
// adds to the count as before. No Added that day (or one that already has its price): no question.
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
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

async function boot(lists, { now = "2026-12-21T12:00:00", pro = null, gate = false } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  // the same clock in Node too: the log rules (LocalHass + FishLogic) run here and date new entries by it
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [], pro: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  w.document.addEventListener("siphon-pro", (e) => h.pro.push(e.detail.why));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(gate ? { pro_gate: true } : {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), M: w.ARC.MONEY,
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    set: (id, v, ev = "change") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    tap: async (sel) => { const el = R.querySelector(sel); assert.ok(el, `${sel} is there`); el.click(); await tick(); },
    label: () => sq(R.querySelector(".mlabel").textContent),
    sum: () => (R.querySelector(".msum") ? R.querySelector(".msum").textContent.replace(/\s+/g, "") : null),
    count: () => sq(R.querySelector(".mcount") && R.querySelector(".mcount").textContent),
    rows: () => [...R.querySelectorAll(".mbody .mtable .mrow:not(.mthead)")].map((r) => [...r.children].map((c) => sq((c.querySelector(".ma-x") || c).textContent))),
    lines: () => [...R.querySelectorAll("#ov .logline")].map((l) => sq(l.textContent)),
  });
  return h;
}

const tank = (lv) => rec("Finn's Tank", { id: "ft", name: "Finn's Tank", group: "Fish", livestock: lv || [{ name: "Betta", count: 1 }] });
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const row = (h, name) => ((h.st.lists.tanks.map((x) => P(x.description)).find((t) => t.id === "ft").livestock || []).find((x) => x.name === name) || {}).count;
const added = (date, extra = {}) => rec("added", { id: "a1", type: "added", date, tankId: "ft", what: "Betta", count: 1, sortKey: Date.parse(date), fx: { tank: "ft" }, ...extra });
const buy = async (h) => { await h.tap("#buyopen"); h.set("bfor", "ft"); await tick(); h.set("bwhat_sel", "Betta"); await tick(); h.$("bqty").value = "1"; h.$("bprice").value = "12.99"; await h.tap("#bsave"); await tick(150); };
(async () => {
  // 1. Added 1 Betta today (no price), then a Purchase of 1 Betta: asked once; Just Record The Price keeps one betta
  {
    const h = await boot({ tanks: [tank()], log: [added("2026-12-21")] });
    await buy(h);
    const q = h.$("dym");
    assert.ok(q && /Already Added 1 Betta Today/.test(sq(q.textContent)), q && q.textContent);
    assert.strictEqual(logs(h).length, 1, "nothing saved yet");
    h.$("dym_yes").click(); await tick(200);
    const e = logs(h).find((x) => x.type === "expense");
    assert.ok(e && e.price === 12.99 && e.what === "Betta" && e.tankId === "ft", JSON.stringify(logs(h)));
    assert.strictEqual(row(h, "Betta"), 1, "still one betta");
    assert.strictEqual(logs(h).filter((x) => x.type === "added").length, 1);
  }
  // 2. Add Another: two bettas, as before
  {
    const h = await boot({ tanks: [tank()], log: [added("2026-12-21")] });
    await buy(h);
    h.$("dym_no").click(); await tick(200);
    assert.strictEqual(logs(h).filter((x) => x.type === "added").length, 2);
    assert.strictEqual(row(h, "Betta"), 2);
  }
  // 3. no Added today (yesterday's, or one with its price): no question
  for (const lg of [added("2026-12-20"), added("2026-12-21", { price: 12.99 })]) {
    const h = await boot({ tanks: [tank()], log: [lg] });
    await buy(h);
    assert.ok(!h.$("dym"), "not asked");
    assert.strictEqual(logs(h).filter((x) => x.type === "added").length, 2);
  }
  console.log("test6404 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
