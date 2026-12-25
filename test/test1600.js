// Calendar card: an event that is only a maybe is dimmed and says so (cards/scene-cards.js)
"use strict";
const assert = require("assert"), { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", pretendToBeVisual: true, url: "http://x/" }), w = dom.window;
const NOW = new Date(2026, 11, 28, 9).getTime(), Real = w.Date;
w.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
w.eval(fs.readFileSync(path.join(__dirname, "../dist/scene-cards.js"), "utf8"));
const tick = () => new Promise((r) => setTimeout(r, 20)), txt = (e) => e.textContent.replace(/\s+/g, " ").trim();
const day = (summary, description, n = 28) => ({ summary, description, start: { date: `2026-12-${n}` }, end: { date: `2026-12-${n + 1}` } });
const show = async (events, cal, more) => {
  const c = w.document.createElement("month-card"); c.setConfig({ calendars: [{ entity: "calendar.a", name: "House", ...cal }], ...more });
  w.document.body.appendChild(c); c.hass = { callApi: async () => events }; await tick(); return c.shadowRoot;
};
(async () => {
  const evs = [day("Home Show", "Maybe going \u2014 Home Show"), day("Beach Trip?"), day("Dentist", "We may be late, maybe"), day("Market", "<p>maybe</p>")];
  for (const more of [{}, { brief: true, max: 9 }]) {
    const r = await show(evs, { maybe: true }, more), rows = [...r.querySelectorAll(".r")], get = (n) => rows.find((x) => txt(x).includes(n));
    for (const n of ["Home Show", "Beach Trip", "Market"]) { assert.ok(get(n).classList.contains("mb"), n); assert.ok(/Maybe/.test(txt(get(n))), n); }
    assert.ok(!txt(get("Beach Trip")).includes("?"), "the label says it, not the question mark");
    assert.ok(!get("Dentist").classList.contains("mb") && !/Maybe/.test(txt(get("Dentist"))), "a maybe later in the notes is not a maybe event");
  }
  const g = await show(evs, { maybe: true });
  assert.strictEqual(g.querySelectorAll('[data-day="2026-12-28"] .names s.mb').length, 1, "two names fit: Beach Trip and Dentist");
  assert.ok(g.querySelector('[data-day="2026-12-28"]').getAttribute("aria-label").includes("4 events, 3 maybe"));
  const off = await show(evs, {});
  assert.strictEqual(off.querySelectorAll(".mb").length, 0, "only for calendars that ask for it"); assert.ok(txt(off).includes("Beach Trip?"));
  console.log("test1600 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
