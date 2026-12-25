// Time Of Day and Graph Overlays on the dashboard (test2002). Entries saved by the Home Assistant script (its own sort
// key, stamped when it ran) are ordered by their `time` on the card (Arizona time), so the latest reading is the one
// taken last; same-day tests sit side by side on the graph. Graph Overlays (the dashboard is always Pro): an Overlay
// row under the graph puts a second value on its own (right) axis, and 🧪 Doses marks doses; each tap toasts. Siphon Free
// (pro_gate, no Pro) keeps the single chart and gets one gentle Pro line that opens the Pro sheet.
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
  let k = 0; const L = (type, date, extra) => ({ uid: `l${++k}`, summary: type, description: J({ id: `e${k}`, tankId: "reef", type, date, sortKey: Date.parse(date + "T23:00:00Z") + k, ...extra }) });
  const data = {
    "todo.fish_tanks": [{ uid: "reef", summary: "Reef", description: J({ id: "reef", group: "Fish", wcDays: 7, waterParams: [{ k: "alk", lo: 7, hi: 11 }, { k: "ca", lo: 380, hi: 450 }, { k: "no3", lo: 0, hi: 20 }], livestock: [] }) }],
    "todo.fish_log": [
      L("test", d(-6), { p_alk: 8.0, p_ca: 420, p_no3: 5 }), L("wc", d(-5), { pct: 20 }), L("dose", d(-4), { what: "All For Reef", amount: 10, unit: "mL" }),
      L("test", d(-3), { p_alk: 8.6, p_ca: 410 }),
      // today: the evening test typed first, the morning one second (the script stamps them in that order)
      L("test", d(0), { p_alk: 9.2, p_ca: 400, time: "19:30" }), L("test", d(0), { p_alk: 7.8, p_ca: 405, time: "06:45" }),
    ],
  };
  const calls = [];
  const hass = { states: {}, services: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async (m) => { calls.push(m); return { response: { ok: true } }; } } };
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const F = w.document.createElement("fish-room-card"); F.setConfig(cfg); w.document.body.appendChild(F); F.hass = hass;
  await new Promise((r) => setTimeout(r, 60));
  return { w, F, today, toasts };
}
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ") : "");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
(async () => {
  {
    const { w, F, today, toasts } = await boot({});
    const t = F._model().tanks[0];
    assert.strictEqual(t.lastTest._d.time, "19:30", "latest = the one taken last, not the one typed last");
    assert.strictEqual(t.latest.alk.v, 9.2);
    assert.strictEqual(t.lastTest._d.sortKey, Date.parse(today + "T00:00:00Z") + 7 * 3600000 + (19 * 60 + 30) * 60000, "Arizona time");
    F._state.open = "reef"; F._state.wparam = "alk"; F._state.wgraph = true; F._render();
    const root = F.shadowRoot, svg = () => root.querySelector("svg.wchart2");
    assert.ok(/Last Tested Today · 7:30 PM/.test(txt(root)), "Last Tested says the time");
    // same day: two dots at their times (morning left of evening)
    const cx = [...svg().querySelectorAll("circle")].map((c) => +c.getAttribute("cx"));
    assert.strictEqual(cx.length, 4); assert.ok(cx[2] < cx[3] && cx[3] - cx[2] > 1, `side by side in time order: ${J(cx)}`);
    // the Overlay row (dashboard: always on)
    assert.ok(!root.querySelector("#wovpro"), "no Pro hint on the dashboard");
    const ovb = [...root.querySelectorAll("[data-wover]")];
    assert.strictEqual(J(ovb.map((b) => b.textContent.trim())), J(["None", "Calcium"]), "values with 2+ readings (Nitrate has 1)");
    assert.strictEqual(ovb[0].getAttribute("aria-pressed"), "true");
    assert.ok(root.querySelector("[data-wdose]"), "Doses toggle (the tank has a dose)");
    ovb[1].click(); await tick();
    assert.strictEqual(toasts.pop(), "📈 Overlay On: Calcium");
    assert.ok(svg().querySelector("polyline.wover"), "the second line");
    assert.strictEqual(svg().querySelectorAll("rect[width='4.8']").length, 4, "square dots for Calcium");
    assert.ok(/With Calcium \(4 Tests, 400 ppm To 420 ppm\)/.test(svg().getAttribute("aria-label")), svg().getAttribute("aria-label"));
    const axR = [...root.querySelectorAll(".wcax.r")].map((x) => x.textContent);
    assert.strictEqual(J(axR), J(["420 ppm", "400 ppm"]), "its own axis on the right");
    assert.ok(/Alkalinity.*Calcium \(Right\).*Water Change/.test(txt(root.querySelector(".wkey"))), txt(root.querySelector(".wkey")));
    assert.strictEqual(root.querySelector('[data-wover="ca"]').getAttribute("aria-pressed"), "true");
    // doses on
    root.querySelector("[data-wdose]").click(); await tick();
    assert.strictEqual(toasts.pop(), "🧪 Doses Marked On The Graph");
    assert.strictEqual(svg().querySelectorAll("path.wdose").length, 1, "one dose marked");
    assert.ok(/1 Dose Marked/.test(svg().getAttribute("aria-label")) && /Dose/.test(txt(root.querySelector(".wkey"))));
    // None: back to the single value (doses still marked)
    root.querySelector('[data-wover=""]').click(); await tick();
    assert.strictEqual(toasts.pop(), "📈 Overlay Off");
    assert.ok(!svg().querySelector("polyline.wover") && !root.querySelector(".wcax.r"), "overlay off");
    root.querySelector("[data-wdose]").click(); await tick();
    assert.ok(!svg().querySelector("path.wdose") && !root.querySelector(".wkey"), "doses off: no key, as before");
    assert.ok(/Dashed Lines: Water Changes/.test(txt(root)), "the plain chart's line under it");
    // the picked value can't overlay itself
    root.querySelector('[data-wp="ca"]').click(); await tick();
    assert.strictEqual(J([...root.querySelectorAll("[data-wover]")].map((b) => b.dataset.wover)), J(["", "alk"]));
  }
  // Siphon Free in the app (pro_gate): single chart, one gentle Pro line
  {
    const { w, F } = await boot({ pro_gate: true }, false);
    let why = null; w.document.addEventListener("siphon-pro", (e) => { why = e.detail.why; });
    F._state.open = "reef"; F._state.wparam = "alk"; F._state.wgraph = true; F._state.wover = "ca"; F._state.wdose = true; F._render();
    const root = F.shadowRoot;
    assert.ok(!root.querySelector("[data-wover]") && !root.querySelector("polyline.wover") && !root.querySelector("path.wdose"), "Free: the single chart");
    const hint = root.querySelector("#wovpro");
    assert.ok(hint && hint.textContent.trim() === "⭐ Compare Two Values With Siphon Pro", hint && hint.textContent);
    hint.click(); await tick();
    assert.strictEqual(why, "overlay", "opens the Pro sheet");
    // Pro turned on: the row appears and the saved pick shows
    w.SiphonPro.active = true; F._render();
    assert.ok(root.querySelector("polyline.wover"), "Pro: the overlay");
  }
  console.log("test2002 ok: dashboard orders tests by their time; Graph Overlays (second value, own axis, doses, None) and the Free Pro hint");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
