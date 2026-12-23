// Water-test warnings and insights (test124): Falling (KH/pH/GH three tests in a row), Swing (pH 0.5 / temperature 4 °F
// between two tests a week apart), and Siphon Pro insights for values that build up (rate since the last water change,
// when it reaches the upper target, how often to change water). Free (pro_gate, no Pro) sees how many insights there are.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const J = JSON.stringify;

async function boot(cfg, pro) {
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
  const w = dom.window;
  if (pro != null) w.SiphonPro = { active: pro };
  w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));
  const { todayStr, addDays } = w.ARC, today = todayStr(), d = (n) => addDays(today, n);
  const T = (id, name, wp) => ({ uid: id, summary: name, description: J({ id, group: "Fish", wcDays: 30, waterParams: wp, livestock: [] }) });
  let k = 0; const L = (tankId, type, date, extra) => ({ uid: `l${++k}`, summary: type, description: J({ id: `e${k}`, tankId, type, date, sortKey: k, ...extra }) });
  const data = {
    "todo.fish_tanks": [
      T("kh", "Kh Tank", [{ k: "kh", lo: 3, hi: 8 }, { k: "ph", lo: 6.5, hi: 8 }, { k: "temp", lo: 70, hi: 80 }]),
      T("no3", "Nitrate Tank", [{ k: "no3", lo: 0, hi: 40 }]),
      T("calm", "Calm Tank", [{ k: "kh", lo: 3, hi: 8 }, { k: "no3", lo: 0, hi: 40 }]),
      T("over", "Over Tank", [{ k: "no3", lo: 0, hi: 40 }]),
      { uid: "fast", summary: "Fast Tank", description: J({ id: "fast", group: "Fish", wcDays: 30, feedDays: 1, fastDays: [["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(today + "T00:00:00Z").getUTCDay()]], livestock: [] }) },
    ],
    "todo.fish_log": [
      // KH 6 → 5 → 4 (falling), pH 7.6 → 7.0 two days apart (swing), temperature 74 → 79 (swing)
      L("kh", "test", d(-10), { p_kh: 6, p_ph: 7.6, p_temp: 74 }), L("kh", "test", d(-6), { p_kh: 5, p_ph: 7.6, p_temp: 74 }), L("kh", "test", d(-2), { p_kh: 4, p_ph: 7.0, p_temp: 79 }),
      // nitrate: a water change 9 days ago, then 10 → 26 over 8 days (2 a day): reaches 40 in 7 days, minus the 1 since; change every 15 days
      L("no3", "wc", d(-9), { pct: 30 }), L("no3", "test", d(-9), { p_no3: 10 }), L("no3", "test", d(-1), { p_no3: 26 }),
      // calm: a water change after the climb clears the insight; KH up and down is no trend
      // over: already past the target since the water change: no "every 1d" advice
      L("over", "wc", d(-6), { pct: 20 }), L("over", "test", d(-5), { p_no3: 50 }), L("over", "test", d(-1), { p_no3: 60 }),
      // a treatment course started yesterday, not dosed today: a widget row that opens the tank
      L("calm", "treat", d(-1), { what: "ich medicine", days: 7 }),
      L("calm", "test", d(-12), { p_kh: 6, p_no3: 10 }), L("calm", "test", d(-8), { p_kh: 5, p_no3: 30 }), L("calm", "wc", d(-6), { pct: 50 }), L("calm", "test", d(-3), { p_kh: 6 }),
    ],
  };
  const hass = { states: {}, services: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
  const F = w.document.createElement("fish-room-card"); F.setConfig(cfg); w.document.body.appendChild(F); F.hass = hass;
  await new Promise((r) => setTimeout(r, 60));
  return { w, F };
}
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ") : "");

(async () => {
  {
    const { F } = await boot({});
    const m = F._model().tanks, by = (id) => m.find((t) => t.id === id);
    assert.strictEqual(J(by("kh").falling.map((p) => p.k)), J(["kh"]), "KH falling three tests in a row");
    const sw = by("kh").swings;
    assert.strictEqual(J(sw.map((x) => x.p.k)), J(["ph", "temp"]), "pH and temperature swings");
    assert.ok(Math.abs(sw[0].d + 0.6) < 1e-9 && sw[1].d === 5, J(sw.map((x) => x.d)));
    const ins = by("no3").insights;
    assert.strictEqual(ins.length, 1); assert.strictEqual(ins[0].rate, 2); assert.strictEqual(ins[0].left, 6); assert.strictEqual(ins[0].every, 15);
    assert.strictEqual(J([by("calm").falling.length, by("calm").swings.length, by("calm").insights.length]), J([0, 0, 0]), "no trend, no insight after a water change");
    assert.strictEqual(by("over").insights[0].every, 0, "over the target: no interval");
    // a tank never fed, on its fast day: Fast Day, not Feeding Due (test round 2026-12-23)
    assert.strictEqual(by("fast").feedStatus, "ok"); assert.strictEqual(by("fast").feedText, "Fast Day");
    // the header counts tanks with a Falling or Swing warning
    assert.ok(/1 Water Warning\b/.test(txt(F.shadowRoot.querySelector(".head"))), txt(F.shadowRoot.querySelector(".head")).slice(0, 200));
    const tr = F.widgetRows().find((x) => x.key.startsWith("treat|calm"));
    assert.ok(tr && tr.open === "tank" && /^Treat: Ich Medicine · Day 2$/.test(tr.title) && tr.sub === "Calm Tank", `treatment row: ${J(F.widgetRows())}`);
    // the popup (dashboard: always Pro) and the tile
    F._state.open = "kh"; F._render();
    const pop = txt(F.shadowRoot.querySelector("#ov") || F.shadowRoot);
    assert.ok(pop.includes("📉 KH Falling") && /⚡ pH Swung -0\.6 Since The Test Before/.test(pop) && /⚡ Temp Swung \+5°F/.test(pop), pop.slice(0, 400));
    F._state.open = "no3"; F._render();
    const pn = txt(F.shadowRoot.querySelector("#ov") || F.shadowRoot);
    assert.ok(/💡 Nitrate Is Up About 2 ppm A Day Since The Last Water Change\. It Reaches 40 ppm In About 6d\. A Water Change Every 15d Keeps It Below 40 ppm\./.test(pn), pn.slice(0, 600));
    F._state.open = "over"; F._render();
    const po = txt(F.shadowRoot.querySelector("#ov") || F.shadowRoot);
    assert.ok(/💡 Nitrate Is Up About 2\.5 ppm A Day Since The Last Water Change\. It's Over 40 ppm: A Water Change Brings It Down\./.test(po) && !/Every 1d/.test(po), po.slice(0, 500));
    F._state.open = null; F._render();
    const tiles = txt(F.shadowRoot);
    assert.ok(tiles.includes("📉 KH Falling") && tiles.includes("⚡ pH Swing"), "tile badges");
  }
  {
    // Siphon Free in the app: warnings stay, insights become a count
    const { F } = await boot({ pro_gate: true, free_tanks: 3 }, false);
    F._state.open = "no3"; F._render();
    const pn = txt(F.shadowRoot.querySelector("#ov") || F.shadowRoot);
    assert.ok(pn.includes("💡 1 Water Insight With Siphon Pro") && !pn.includes("Is Up About"), pn.slice(0, 400));
    F._state.open = "kh"; F._render();
    assert.ok(txt(F.shadowRoot).includes("📉 KH Falling"), "warnings are free");
  }
  console.log("test124 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
