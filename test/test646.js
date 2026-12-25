// Home sections that open in place: Today and Tomorrow, weather days, packages, animals. Sample names only.
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : ""), tick = () => new Promise((r) => setTimeout(r, 45));
(async () => {
  for (const f of ["../dist/scene-cards.js", "../cards/home-card.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  const now = new w.Date(2027, 0, 14, 12).getTime(); w.Date.now = () => now;
  const D = (summary, a, b, o) => ({ summary, start: { date: a }, end: { date: b }, ...o }), T = (summary, day, h, o) => ({ summary, start: { dateTime: new Date(2027, 0, day, h).toISOString() }, end: { dateTime: new Date(2027, 0, day, h + 1).toISOString() }, ...o });
  const data = { "calendar.a": [D("Ann - Break", "2027-01-11", "2027-01-20"), D("Ben - Break", "2027-01-11", "2027-01-20"), T("Early Walk", 14, 8), T("Dentist <b>", 14, 16, { location: "1 A St", description: "Bring card" }), T("Swim", 15, 9), T("Lunch", 15, 12), T("Later", 16, 12)],
    "calendar.b": [T("Dentist <b>", 14, 17), D("Essay [ABC 1]", "2027-01-15", "2027-01-16"), D("Begin Ch. 2", "2027-01-15", "2027-01-16")] };
  const asked = [], titles = [], callApi = async (m, p) => { asked.push(decodeURIComponent(p)); const l = data[p.split("/")[1].split("?")[0]]; if (!l) throw new Error("x"); return JSON.parse(JSON.stringify(l)); };
  const cfg = { brief: true, max: 2, link: "/x/calendar", calendars: [{ entity: "calendar.a", name: "House" }, { entity: "calendar.b", name: "Class", skip: "^begin ", before: "Due: " }] };
  const c = w.document.createElement("month-card"); c.addEventListener("scene-title", (e) => titles.push(e.detail)); c.setConfig(cfg); w.document.body.appendChild(c); c.hass = { states: {}, callApi }; await tick();
  const $ = (q) => c.shadowRoot.querySelector(q), rows = () => [...c.shadowRoot.querySelectorAll(".r")].map(txt), tap = (q) => $(q).click();
  assert.ok(!$(".g") && !titles.length, "no month, and the page headline is left alone");
  assert.deepStrictEqual(rows(), ["Thru Jan 19Break · Ann, Ben", "4:00 PMDentist <b>Until 5:00 PM · 1 A St", "All DayDue: Essay", "9:00 AMSwimUntil 10:00 AM"], "ended, skipped, repeated and still running events are left out");
  assert.strictEqual(txt($("h3")), "Tomorrow"); assert.strictEqual(c.shadowRoot.querySelectorAll("section").length, 1);
  assert.strictEqual(txt($("#m1")), "+1 More"); assert.ok(!$("#m0"));
  tap("#m1"); assert.strictEqual(rows().length, 5); assert.strictEqual(txt($("#m1")), "Show Less"); assert.strictEqual(c.shadowRoot.activeElement.id, "m1");
  tap("#m1"); assert.strictEqual(rows().length, 4);
  const dent = [...c.shadowRoot.querySelectorAll(".r")][1]; dent.click();
  const open = c.shadowRoot.querySelector('.r[aria-expanded="true"]');
  assert.ok(/Thu, Jan 14 · 4:00 PM To 5:00 PM · House Calendar/.test(txt(open)) && txt(open).includes("Bring card") && !open.querySelector("b b"));
  c.shadowRoot.querySelector(".r").click();
  assert.strictEqual(c.shadowRoot.querySelectorAll('.r[aria-expanded="true"]').length, 2, "the same event tomorrow stays shut");
  let moved = 0; w.addEventListener("location-changed", () => moved++); tap("#go"); assert.ok(moved === 1 && w.location.pathname === "/x/calendar");
  delete data["calendar.b"]; await c._load(); assert.ok(txt($(".err")).includes("Couldn't Load Class"));
  data["calendar.a"] = []; await c._load(); assert.ok(txt($("section")).includes("Nothing Left Today") && txt($("section")).includes("Nothing Scheduled"));
  // The page's own sections
  const h = w.document.createElement("scene-home-card"), info = [], calls = []; h.addEventListener("hass-more-info", (e) => info.push(e.detail.entityId));
  h.setConfig({ look: "ember", templates: { p: "x", s: "x", f: "x", l: "x", at: "x" }, scene: {}, sheets: { pets: { title: "Habitats", lines_t: "l" } }, hero: { weather: "weather.x", attention_t: "at", taps: [{ match: "Habitat", tap: { action: "navigate", path: "sheet:pets" } }] }, sections: [{ type: "weather", title: "Weather", entity: "weather.x" }, { type: "packages", title: "Packages", entity: "todo.p", max: 1 }, { type: "animals", title: "Animals", problems_t: "p", summary_t: "s", tag_t: "f", summary_tap: { action: "sheet", sheet: "pets" }, tag_tap: { action: "navigate", path: "/feed" }, max: 1, tap: { action: "navigate", path: "/y" }, chips: [{ label: "Bins", text: "ok" }] }] });
  w.document.body.appendChild(h);
  h.hass = { user: { id: "u" }, states: { "weather.x": { state: "sunny", attributes: { temperature: 60, wind_speed_unit: "mph" } } }, callApi, callService: async (...a) => { calls.push(a); }, connection: { subscribeMessage: async () => () => {}, addEventListener() {}, removeEventListener() {} } };
  Object.assign(h._tplVals, { s: "One Off", f: "Next Sat", l: "Rex <b>|70|Off|/r|bad\nMoe|90|OK|sensor.moe|good", at: "1 Habitat Off" }); h._tplVals.p = "Rex | 70 | /r\nIvy | 80\nMoe | 90";
  h._forecasts["weather.x"] = [{ datetime: "2027-01-14T19:00:00+00:00", condition: "sunny", temperature: 60, templow: 40, wind_speed: 6.9, humidity: 22, precipitation: 0, uv_index: 1.2 }, { datetime: "2027-01-15T19:00:00+00:00", condition: "partlycloudy", temperature: 65, templow: 41, precipitation_probability: 40 }];
  h._pkgItems["todo.p"] = [{ uid: "1", summary: "Socks", status: "needs_action", due: "2027-01-15", description: "Shipped · UPS\nStatus: Shipped\nSeller: A|B\nCarrier: UPS\nTracking: 1Z9\"x" }, { uid: "2", summary: "Lamp", status: "needs_action", due: "2027-01-16" }];
  h._requestRender(true);
  const r = h.shadowRoot, btn = (t) => [...r.querySelectorAll(".morebtn")].find((x) => txt(x).startsWith(t)), days = () => r.querySelectorAll(".wd > div");
  assert.strictEqual(days().length, 2); assert.ok(!r.querySelector(".wx1"));
  days()[0].click(); assert.strictEqual(txt(r.querySelector(".wx1")), "Thursday · SunnyNo Rain · Wind 7 mph · Humidity 22% · UV 1"); assert.ok(days()[0].classList.contains("on"));
  days()[1].click(); assert.strictEqual(txt(r.querySelector(".wx1")), "Friday · Partly CloudyRain 40%");
  btn("Full Forecast").click(); assert.deepStrictEqual(info, ["weather.x"]);
  days()[1].click(); assert.ok(!r.querySelector(".wx1"));
  assert.ok(!txt(r).includes("Moe")); btn("+2 More").click(); assert.ok(txt(r).includes("Moe") && w.location.pathname === "/x/calendar", "opens in place"); btn("Show Less").click(); assert.ok(!txt(r).includes("Moe"));
  // Packages: more rows open in place, each opens a pop-up that can check it off
  const li = (s) => [...r.querySelectorAll(".li")].find((x) => txt(x).includes(s)), so = (s) => [...r.querySelectorAll(".sheet .so")].find((x) => txt(x) === s), shelf = r.querySelector(".pkg-expand");
  assert.ok(!li("Lamp")); btn("+1 More").click(); assert.ok(li("Lamp")); assert.ok(/^Tomorrow/.test(txt(li("Socks"))) && /^Saturday/.test(txt(li("Lamp"))));
  li("Socks").click(); assert.ok(txt(r.querySelector(".sheet")).includes("StatusShipped") && txt(r.querySelector(".sheet")).includes("Friday, Jan 15"));
  assert.strictEqual(r.querySelector(".sheet a").href, "https://www.ups.com/track?tracknum=1Z9%22x"); assert.ok(so("Not Coming"));
  so("Got It").click(); await tick();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(calls.pop().slice(0, 3))), ["todo", "update_item", { entity_id: "todo.p", item: "1", status: "completed", description: "Delivered · UPS\nStatus: Delivered\nSeller: A|B\nCarrier: UPS\nTracking: 1Z9\"x" }]);
  h._pkgItems["todo.p"][0].status = "completed"; h._requestRender(true); assert.ok(so("Put It Back") && !li("Socks"));
  r.querySelector(".sx").click(); assert.ok(shelf.hidden); [...r.querySelectorAll("h2")].find((x) => txt(x).startsWith("Packages")).click(); assert.ok(!shelf.hidden, "the header opens the full list");
  // Same name and no date: one line until tapped
  const keep = h._pkgItems["todo.p"]; h._pkgItems["todo.p"] = [5, 6, 7].map((n) => ({ uid: String(n), summary: "Box From Shop", status: "needs_action" })); h._requestRender(true);
  const boxes = () => [...r.querySelectorAll(".li")].filter((x) => txt(x).includes("Box From Shop"));
  assert.strictEqual(boxes().length, 1); assert.ok(txt(boxes()[0]).endsWith("3 ›")); boxes()[0].click(); assert.strictEqual(boxes().length, 3);
  boxes()[1].click(); assert.ok(so("Got It")); r.querySelector(".sx").click(); h._pkgItems["todo.p"] = keep; h._requestRender(true);
  // Summary row, feeding note, headline and list lines
  li("One Off").click(); assert.strictEqual(txt(r.querySelector(".sheet h2")), "Habitats"); assert.strictEqual(r.querySelectorAll(".sr > *").length, 2); assert.ok(r.querySelector(".sr em.bad"));
  r.querySelectorAll(".sr > *")[1].click(); assert.strictEqual(info.pop(), "sensor.moe"); assert.ok(!r.querySelector(".sheet"));
  r.querySelector(".li .tag[data-act]").click(); assert.strictEqual(w.location.pathname, "/feed");
  r.querySelector("h1").click(); assert.strictEqual(txt(r.querySelector(".sheet h2")), "Habitats"); r.querySelector(".sx").click();
  h._tplVals.at = "1 Habitat Off\n**Printer** stopped"; h._requestRender(true); assert.strictEqual(txt(r.querySelector("h1")), "2 Things Need You"); r.querySelector("h1").click();
  assert.deepStrictEqual([...r.querySelectorAll(".sr > *")].map(txt), ["1 Habitat Off", "Printer stopped"]); r.querySelector(".sr [data-act]").click(); assert.strictEqual(txt(r.querySelector(".sheet h2")), "Habitats");
  console.log("ok home sections open in place"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
