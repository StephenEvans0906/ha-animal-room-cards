// A Count in Log Something (test109): it is listed under Recent (with ✏️ / ✕), in Search, on the row and in the Estimate.
// The owner's case: a shrimp tank whose first row is an emptied "Shrimp" (0) and the real one "Fire Red Shrimp": the
// picker used to pick the first row, so the Count went to "Shrimp" and only the Estimate moved. Now rows still there come
// first (a row at 0 last, marked "(0)") and the first of them is picked.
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

const TANK = rec("Test Tank 1 Shrimps", { id: "tt1", name: "Test Tank 1 Shrimps", group: "Shrimp", livestock: [{ name: "Shrimp", count: 0 }, { name: "Fire Red Shrimp", count: 300 }] });
// an entry as Home Assistant's script.fish_log writes it (source ha, fx)
const HA = rec("2026-12-17 · Test Tank 1 Shrimps · Count · Fire Red Shrimp · 300", { id: "ha-1", tankId: "tt1", type: "count", what: "Fire Red Shrimp", count: 300, date: "2026-12-17", sortKey: Date.parse("2026-12-17T12:00:00Z"), ts: Date.parse("2026-12-17T12:00:00Z"), source: "ha", fx: { row: "Fire Red Shrimp", to: 300, from: 0, tank: "tt1" } });
const row = (h, n) => (P(h.st.lists.tanks[0].description).livestock.find((x) => x.name === n) || {}).count;

(async () => {
  const h = await boot({ tanks: [TANK], log: [HA] });
  const open = async () => { h.R.querySelector("[data-open]").click(); await tick(); };
  const recent = () => [...h.R.querySelectorAll("#ov .logline")].map((x) => sq(x.textContent));
  await open();
  assert.ok(recent()[0].startsWith("Dec 17 · Count · Fire Red Shrimp · 300") && recent()[0].endsWith("✏️✕"), "an entry written by Home Assistant is listed: " + recent()[0]);
  h.set("ev", "count"); await tick();
  const opts = [...h.$("f_what_sel").options];
  assert.deepStrictEqual(opts.map((o) => sq(o.textContent)), ["Fire Red Shrimp", "Shrimp (0)", "➕ New Kind"], "the row still there first, the emptied one last");
  assert.strictEqual(h.$("f_what_sel").value, "Fire Red Shrimp", "and it is picked");
  h.$("f_count").value = "250"; await h.tap("#logbtn"); await tick(200);
  assert.strictEqual(h.last(), "✅ Logged: Mon, Dec 21 · Test Tank 1 Shrimps · Count · Fire Red Shrimp · 250");
  assert.strictEqual(row(h, "Fire Red Shrimp"), 250, "the row"); assert.strictEqual(row(h, "Shrimp"), 0, "not the emptied row");
  assert.ok(recent()[0].startsWith("Dec 21 · Count · Fire Red Shrimp · 250"), "Recent: " + recent()[0]);
  assert.ok(h.R.querySelector("#ov .logline [data-editlog]") && h.R.querySelector("#ov .logline [data-del]"), "with ✏️ and ✕");
  assert.ok(/Estimate≈250 \(from recount Mon, Dec 21/.test(sq(h.R.querySelector("#ov").textContent)), "the Estimate");
  // a Count with no name is the whole tank: listed too
  h.set("ev", "count"); await tick(); h.set("f_what_sel", "__other__"); await tick(); h.$("f_what").value = ""; h.$("f_count").value = "260"; await h.tap("#logbtn"); await tick(200);
  assert.ok(recent()[0].startsWith("Dec 21 · Count · 260"), recent()[0]);
  h.$("close").click(); await tick();
  assert.ok(sq(h.R.querySelector("[data-open]").textContent).includes("≈260 Shrimp"), "the tile");
  // Search finds it
  h.$("searchbtn").click(); await tick(); h.set("sq", "fire red 250", "input"); await tick(); h.set("sq", "fire red 250"); await tick();
  assert.ok(sq(h.$("sres").textContent).includes("Count · Fire Red Shrimp · 250"), "Search: " + sq(h.$("sres").textContent).slice(0, 200));
  console.log("test109 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
