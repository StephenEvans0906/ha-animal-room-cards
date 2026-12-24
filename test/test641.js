// Month calendar (dist/scene-cards.js): marks, shaded days, filters, month arrows, failures. Sample names only.
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : ""), tick = () => new Promise((r) => setTimeout(r, 15));
(async () => {
  w.eval(fs.readFileSync(path.join(__dirname, "../dist/scene-cards.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(__dirname, "../cards/home-card.js"), "utf8")); await tick();
  let now = new w.Date(2027, 0, 14, 12).getTime(); w.Date.now = () => now;
  const D = (summary, a, b, o) => ({ summary, start: { date: a }, end: { date: b }, ...o }), T = (summary, a, b, o) => ({ summary, start: { dateTime: a }, end: { dateTime: b }, ...o }), iso = (...x) => new Date(...x).toISOString();
  const A = [D("Pay Day", "2027-01-08", "2027-01-09"), D("Pay Day", "2027-01-22", "2027-01-23"), T("Early Walk", iso(2027, 0, 14, 8), iso(2027, 0, 14, 9)),
    T("Dentist <b>", iso(2027, 0, 14, 16, 30), iso(2027, 0, 14, 17), { location: "Main Office, 1 A St", description: "Bring <b>card</b><script>x()</script>" }),
    D("Ann - Break", "2027-01-11", "2027-01-20"), D("Ben - Break", "2027-01-11", "2027-01-20"), D("No Kid", "2027-01-21", "2027-01-22"), D("Yes Kid", "2027-01-26", "2027-01-27"), T("Late Party", iso(2027, 0, 16, 20), iso(2027, 0, 17, 0))];
  const B = [D("Pay Day", "2027-01-22", "2027-01-23"), D("Sam's Birthday", "2027-01-20", "2027-01-21"), ...[...Array(8)].map((_, i) => T(`Class ${i}`, iso(2027, 0, 18 + i, 10), iso(2027, 0, 18 + i, 11)))];
  let data = { "calendar.a": A, "calendar.b": B }; const asked = [], titles = [];
  const hass = { states: {}, callApi: async (m, p) => { asked.push(p); const l = data[p.split("/")[1].split("?")[0]]; if (!l) throw new Error("x"); return JSON.parse(JSON.stringify(l)); } };
  const cfg = { calendars: [{ entity: "calendar.a", name: "House", color: "#62bb7e" }, { entity: "calendar.b", name: "Mine", color: "red;x" }], max: 5,
    marks: [{ match: "^pay ?day$", text: "$" }, { match: "birthday", text: "🎂" }, { date: "01-01", text: "🎉" }],
    shade: { name: "Kid Here", from: "2027-01-04", yes: "^yes kid", no: "^no kid", rules: [{ days: [4] }, { days: [5, 6, 0], unless: "^pay ?day$", check: 5 }] } };
  const c = w.document.createElement("month-card"); c.setConfig(cfg); c.addEventListener("scene-title", (e) => titles.push(e.detail)); w.document.body.appendChild(c);
  assert.ok(txt(c.shadowRoot).includes("Loading"));
  c.hass = hass; await tick();
  const $ = (q) => c.shadowRoot.querySelector(q), day = (k) => $(`[data-day="2027-01-${k}"]`), sec = (n) => c.shadowRoot.querySelectorAll("section")[n];
  assert.strictEqual(txt($(".nav h2")), "January"); assert.strictEqual(c.shadowRoot.querySelectorAll("[data-day]").length, 31);
  const sh = [...c.shadowRoot.querySelectorAll(".d.sh")].map((x) => +x.dataset.day.slice(8));
  assert.deepStrictEqual(sh, [7, 14, 15, 16, 17, 26, 28, 29, 30, 31], "Thursdays, non-payday weekends, yes and no days; nothing before the start date");
  assert.strictEqual(txt(day("22").querySelector("em")), "$", "same payday on two calendars is one mark");
  assert.strictEqual(txt(day("20").querySelector("em")), "🎂"); assert.strictEqual(txt(day("01").querySelector("em")), "🎉");
  assert.ok(day("14").classList.contains("now")); assert.ok(/14, Kid Here, 2 events/.test(day("14").getAttribute("aria-label")));
  assert.strictEqual(day("17").querySelectorAll(".dots u").length, 0, "ends at midnight: not on the next day");
  assert.ok(!$(".key").innerHTML.includes("red;x"));
  assert.deepStrictEqual([...c.shadowRoot.querySelectorAll(".d:has(.lg)")].map((x) => +x.dataset.day.slice(8)), [11, 12, 13, 14, 15, 16, 17, 18, 19], "a long event runs along all its days");
  assert.strictEqual(day("14").querySelectorAll(".lg u").length, 1, "the same break for two people is one line"); assert.ok(day("17").querySelector(".names").textContent.includes("Break"), "named again each week"); assert.ok(!day("17").querySelector(".names").textContent.includes("Ann")); assert.ok(day("15").getAttribute("aria-label").includes(", Break"));
  let t = txt(sec(1)); assert.ok(t.includes("Break · Ann, Ben") && t.includes("Thru Jan 19") && t.includes("4:30 PMDentist <b>"), t); assert.ok(sec(1).querySelector(".past") && !sec(1).querySelector("b b"));
  assert.strictEqual(titles.pop(), "Dentist <b>|Today · 4:30 PM");
  const det = [...sec(1).querySelectorAll("[data-ev]")].find((x) => txt(x).includes("Dentist")); assert.ok(txt(det).includes("Main Office") && !txt(det).includes("1 A St")); det.click();
  t = txt(sec(1)); assert.ok(t.includes("1 A St") && t.includes("Bring card") && !t.includes("x()"));
  t = txt(sec(2)); assert.ok(t.startsWith("Coming Up") && t.includes("Sat 16") && t.includes("Late Party") && !t.includes("Break") && /\+\d+ More/.test(t)); $("#more").click(); assert.ok(txt(sec(2)).includes("Class 7") && txt(sec(2)).includes("Show Less"));
  day("20").click(); assert.ok(txt(sec(1)).startsWith("Wednesday, Jan 20") && txt(sec(1)).includes("Sam's Birthday")); day("20").click(); assert.ok(txt(sec(1)).startsWith("Today"));
  $('[data-cal="1"]').click(); assert.ok(!txt(sec(2)).includes("Class") && txt(day("22").querySelector("em")) === "$", "hidden calendar; the shared payday stays"); assert.strictEqual(c.shadowRoot.querySelectorAll(".d.sh").length, 10); $('[data-cal="1"]').click();
  $('[data-go="1"]').click(); await tick(); assert.strictEqual(txt($(".nav h2")), "February"); assert.ok(txt(sec(1)).startsWith("Today") && asked.length === 4);
  for (let i = 0; i < 11; i++) { $('[data-go="1"]').click(); } await tick(); assert.strictEqual(txt($(".nav h2")), "January 2028"); $('[data-go="0"]').click(); await tick(); assert.strictEqual(txt($(".nav h2")), "January");
  data = { "calendar.a": A }; await c._load(); assert.ok(txt($(".err")).includes("Couldn't Load Mine") && txt(sec(1)).includes("Dentist"));
  data = {}; await c._load(); assert.ok(txt($(".err")).includes("Couldn't Load Calendars") && txt(sec(1)).includes("Dentist"), "keeps what it had");
  const e = w.document.createElement("month-card"); e.setConfig(cfg); w.document.body.appendChild(e); e.hass = hass; await tick(); assert.ok(txt(e.shadowRoot).includes("Couldn't Load Calendars") && !e.shadowRoot.querySelector(".sh"));
  data = { "calendar.a": [], "calendar.b": [] }; await e._load(); assert.strictEqual((txt(e.shadowRoot).match(/Nothing Planned/g) || []).length, 2);
  now = new w.Date(2027, 0, 15, 0, 1).getTime(); const n = asked.length; c.hass = hass; assert.ok(asked.length > n, "a new day reloads"); e.remove(); c.remove(); assert.ok(!c._timer);
  assert.throws(() => w.document.createElement("month-card").setConfig({}));

  // In a page: the sky shows the next event
  const p = w.document.createElement("scene-home-card"); p.setConfig({ templates: {}, scene: { short: true }, hero: {}, sections: [{ type: "card", span: 12, card: { type: "custom:month-card", ...cfg } }] }); w.document.body.appendChild(p);
  p.hass = { ...hass, user: { id: "u" }, connection: { subscribeMessage: async () => () => {} } }; await tick();
  p.shadowRoot.querySelector(".wrap").dispatchEvent(new w.CustomEvent("scene-title", { detail: "Dentist|Today · 4:30 PM", bubbles: true, composed: true })); p._render();
  assert.ok(p.shadowRoot.querySelector(".stage.short")); assert.strictEqual(txt(p.shadowRoot.querySelector("h1")), "Dentist"); assert.ok(txt(p.shadowRoot.querySelector(".stage")).includes("Today · 4:30 PM"));
  console.log("test641 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
