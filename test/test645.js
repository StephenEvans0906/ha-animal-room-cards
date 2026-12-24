// Terrarium page: pot in front of the hill, column box, task order, repeated dates, headline styles.
const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path"), assert = require("assert");
const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", pretendToBeVisual: true }).window;
w.eval(fs.readFileSync(path.join(__dirname, "../dist/ha-animal-room-cards.js"), "utf8"));
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const $ = (el, s) => el.shadowRoot.querySelector(s), $$ = (el, s) => [...el.shadowRoot.querySelectorAll(s)];
const day = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x; };
const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
const D = day(9), md = `${D.getMonth() + 1}/${D.getDate()}`;
const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][D.getDay()];
const long = D.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
const other = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][(D.getDay() + 1) % 7];

// [text, expected]; every item is due on day D
const DATES = [
  [`Ann Workshop (Teeth) on ${wd} ${md}`, "Ann Workshop (Teeth)"],
  [`Ben Picture Day (${wd} ${md})`, "Ben Picture Day"],
  [`Ann Book Fair - ${long}`, "Ann Book Fair"],
  [`Ben School resumes ${long}`],
  [`Ann Club begins ${wd} ${md}, 3 pm at the gym`],
  [`Ben Fair ${wd} ${md}`],
  [`Ann Meeting is on ${wd} ${md}`],
  [`Ben Trip on ${other} ${md}`],
  [`Ann Trip on ${D.getMonth() + 1}/${D.getDate() === 1 ? 2 : D.getDate() - 1}`],
  [`Ben Camp 1/2 - ${md}`],
  [`Ann Sale Mon and on ${md}`],
];

(async () => {
  const items = {
    "todo.a": [["Water Plants"], ["\u{1F319} Mist"], ["\u2600\uFE0F Feed", "completed"], ["\u2600\uFE0F Mist"], ["\u{1F319} Feed"], ["\u2600\uFE0F Weigh"]]
      .map(([summary, status], i) => ({ uid: `a${i}`, summary, status: status || "needs_action" })),
    "todo.b": DATES.map(([summary], i) => ({ uid: `b${i}`, summary, status: "needs_action", due: iso(D) })),
  };
  const hass = { states: { "todo.a": { state: "5", attributes: {} }, "todo.b": { state: "9", attributes: {} } }, callWS: async (m) => ({ items: items[m.entity_id] }), callService: async () => {},
    connection: { subscribeMessage: async () => () => {} } };
  const cfg = { theme: "terrarium", hero: {}, sections: [
    { type: "todo", title: "To-Do", entity: "todo.a", max: 10 },
    { type: "rows", title: "Hidden", show_t: "no", rows: [] },
    { type: "todo", title: "School", entity: "todo.b", check: false, max: 20 },
  ] };
  const make = async (c) => { const el = w.document.createElement("home-card"); el.setConfig(c); w.document.body.append(el); el.hass = hass; await wait(120); return el; };
  const el = await make(cfg);
  const texts = (n) => [...$$(el, ".duo > section")[n].querySelectorAll(".what")].map((e) => e.textContent);

  assert.deepStrictEqual(texts(0), ["\u2600\uFE0F Mist", "\u2600\uFE0F Weigh", "\u{1F319} Mist", "\u{1F319} Feed", "Water Plants", "\u2600\uFE0F Feed"], "morning, evening, other, done");
  assert.deepStrictEqual(items["todo.a"].map((i) => i.uid), ["a0", "a1", "a2", "a3", "a4", "a5"], "saved order untouched");
  assert.deepStrictEqual(texts(1), DATES.map(([t, want]) => want || t));
  assert.ok($$(el, ".duo > section")[1].querySelector(".tag").textContent === `${wd} ${md}`);

  // hidden sections come and go inside the column box, in config order
  const titles = () => $$(el, ".duo > section h2").map((h) => h.textContent.replace(/\d+ Left.*|All Done.*/, ""));
  assert.deepStrictEqual(titles(), ["To-Do", "School"]);
  el._tv = (k) => (k === "no" ? "true" : ""); el._truthy = () => true; el._render();
  assert.deepStrictEqual(titles(), ["To-Do", "Hidden", "School"]);
  el._truthy = () => false; el._render(); assert.deepStrictEqual(titles(), ["To-Do", "School"]);
  el._truthy = () => true; el._render(); assert.deepStrictEqual(titles(), ["To-Do", "Hidden", "School"]);
  assert.deepStrictEqual([...$(el, ".wrap").children].map((c) => c.className), ["scene", "card hero", "ask-host", "duo"]);

  const svg = $(el, ".scene svg"), order = [...svg.children];
  const at = (s) => order.indexOf(svg.querySelector(":scope > " + s));
  assert.ok(at(".pot") > at("[data-h='ground']") && at(".pot") > at(".plant") && at(".pot") < at(".iso"), "pot over the ground, under the pets");
  assert.strictEqual(svg.querySelector(".pot").getAttribute("transform"), svg.querySelector(".plant").getAttribute("transform"));

  const css = $(el, "style").textContent;
  for (const rule of [/\.big \{ text-wrap: balance/, /\.big:not\(\.one\) \{ font-size/, /aspect-ratio: 400 \/ 150; min-height: 180px/]) assert.ok(rule.test(css), String(rule));

  // other pages: no column box, saved order, full text
  const plain = await make({ ...cfg, theme: undefined });
  assert.ok(!$(plain, ".duo") && !$(plain, ".scene"));
  assert.strictEqual($(plain, ".li.todo .what").textContent, "Water Plants");
  assert.ok($$(plain, ".what").some((e) => e.textContent === DATES[0][0]));
  console.log("ok terrarium page");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
