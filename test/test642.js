// Who came by (visits-day-card in dist/scene-cards.js): photo, timeline, filters, likely family, here now, failures. Sample data only.
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : ""), tick = () => new Promise((r) => setTimeout(r, 15));
(async () => {
  for (const f of ["../cards/private-photos.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  let now = new w.Date(2027, 0, 14, 15).getTime();
  w.Date.now = () => now;
  w.HTMLElement.prototype.scrollIntoView = () => {};
  const at = (d, h, m = 0) => new Date(2027, 0, d, h, m).getTime() / 1000;
  const V = (t, desc, o) => ({ description: JSON.stringify({ t, m: 0, n: 1, cams: "Front", desc, img: `/media/local/cam_look/visits/${t}.jpg`, ...o }) });
  const items = [V(at(14, 13), "A tall man by a truck", { q: true }), V(at(14, 11), "Courier leaving a package <b>", { m: 12, n: 4 }), V(at(14, 9), "Empty yard, nobody visible"), V(at(14, 8), "A cat on the wall"), V(at(13, 23), "Woman at the door"), { description: "not json" }, {}, V(at(10, 12), "Shadow", { img: "" })];
  let fail = false;
  const signed = [], titles = [], more = [];
  const hass = {
    states: { "todo.v": { state: "1", last_updated: "a" }, "camera.a": { state: "idle", attributes: { entity_picture: "/x" } } },
    callWS: async (m) => {
      if (m.type === "auth/sign_path") { signed.push(m.path); return { path: `${m.path}?sig` }; }
      if (fail) throw new Error("x");
      return { items };
    },
  };
  const cfg = { entity: "todo.v", max: 3, active: "b.on", start: "d.start", last: "d.last", count: "c.n", cams: "t.cams", desc: "t.desc", pic: "t.pic", family: "t.fam", cameras: [{ name: "Front", entity: "camera.a" }] };
  assert.throws(() => w.document.createElement("visits-day-card").setConfig({}));
  const c = w.document.createElement("visits-day-card");
  c.addEventListener("scene-title", (e) => titles.push(e.detail));
  c.addEventListener("hass-more-info", (e) => more.push(e.detail.entityId));
  c.setConfig(cfg);
  w.document.body.appendChild(c);
  c.hass = hass;
  const $ = (q) => c.shadowRoot.querySelector(q), $$ = (q) => [...c.shadowRoot.querySelectorAll(q)];
  assert.ok(txt($("#top")).includes("Loading"));
  await tick();
  assert.ok(txt($("#top")).includes("Courier leaving a package <b>") && !$("#top b b"), "latest that is not likely family");
  assert.ok(txt($("#top")).includes("11:00 AM · Front · 12 min"));
  assert.ok($("#hero img").getAttribute("src").endsWith("?sig") && signed.every((p) => p.startsWith("/media/local/")), "private photos use a signed link");
  assert.strictEqual(titles.pop(), "2 Visits|Today");
  assert.strictEqual($$(".in button").length, 3, "one mark a visit, none for an empty yard");
  assert.ok(txt($(".nav h2")).includes("2 Visits · 1 Delivery"));
  assert.ok(txt($(".hr")).startsWith("6 AM"));
  assert.strictEqual($$(".v").length, 3);
  assert.ok(!txt($("#list")).includes("tall man") && txt($("#list")).includes("1 Likely Family") && txt($("#list")).includes("1 Empty"), "nothing is hidden without saying so");
  $("#bfam").click();
  assert.ok(txt($("#list")).includes("tall man"));
  $("#bfam").click();
  $("#bblank").click();
  assert.ok(txt($("#list")).includes("Empty yard"));
  assert.ok($("#bmore"));
  $("#bmore").click();
  assert.ok(txt($("#list")).includes("Shadow") && !$("#bmore"));
  $(`#m${at(14, 13)}`).click();
  assert.ok(txt($("#top")).includes("Likely Family") && txt($("#top")).includes("tall man"));
  $("#kanimals").click();
  assert.strictEqual($$(".in button").length, 1);
  assert.ok(txt($("#list h2")).startsWith("Animals"));
  $("#kanimals").click();
  assert.ok($("#gn").disabled);
  $("#gp").click();
  assert.ok(txt($(".nav h2")).startsWith("Yesterday") && txt($("#top")).includes("Yesterday 11:00 PM") && txt($(".hr")).startsWith("12 AM"), "a late visit widens the day");
  $("#gp").click();
  assert.ok(txt($("#top")).includes("No Visits"));
  $("#gp").click();
  $("#gp").click();
  assert.ok($("#gp").disabled);
  for (let i = 0; i < 4; i++) $("#gn").click();
  assert.ok(txt($(".nav h2")).startsWith("Today"));
  $("#live").lastChild.shadowRoot.querySelector("button").click();
  assert.deepStrictEqual(more, ["camera.a"]);
  $("#hero img").dispatchEvent(new w.Event("error"));
  assert.ok(!$("#hero img"), "a missing photo shows the placeholder");
  // Tiles say when the picture was taken, and use the event photo when the still fails
  const Real = w.Image, made = [];
  w.Image = function () { const i = {}; made.push(i); return i; };
  const s = w.document.createElement("swipe-cams-card"), chip = () => txt(s.shadowRoot.querySelector("em")), last = () => made[made.length - 1];
  s.setConfig({ grid: true, items: [{ name: "Front", entity: "camera.a", fallback: "image.a" }] });
  s.hass = { states: { "camera.a": { state: "idle", last_changed: new Date(2027, 0, 14, 5, 7).toISOString(), attributes: { entity_picture: "/still?token=1" } }, "image.a": { state: new Date(2027, 0, 13, 9).toISOString(), attributes: { entity_picture: "/event" } } } };
  assert.ok(last().src.startsWith("/still?token=1&t="));
  last().onload();
  assert.strictEqual(chip(), "Last Picture 5:07 AM"); assert.ok(s.shadowRoot.querySelector("button.old"), "an old picture is dimmed and says so");
  last().onerror();
  assert.ok(last().src.startsWith("/event?t="));
  last().onload();
  assert.strictEqual(chip(), "Last Picture Wed, Jan 13");
  last().onerror();
  assert.strictEqual(chip(), "No Picture");
  assert.ok(s.shadowRoot.querySelector("img").hidden);
  assert.ok(!s.shadowRoot.querySelector("button.old"));
  s.hass = { states: { "camera.a": { state: "idle", last_changed: new Date(w.Date.now() - 6e4).toISOString(), attributes: { entity_picture: "/new" } } } }; last().onload();
  assert.ok(/^\d/.test(chip()) && !s.shadowRoot.querySelector("button.old"), "a new picture just shows its time");
  // The newer of the two pictures wins, the other one is the spare; while streaming it is always the live view
  const both = (state, event) => { s.hass = { states: { "camera.a": { state, last_changed: new Date(2027, 0, 14, 5, 7).toISOString(), attributes: { entity_picture: "/still2" } }, "image.a": { state: event, attributes: { entity_picture: `/ev${state}${event.length}` } } } }; };
  both("idle", new Date(w.Date.now() - 12e4).toISOString());
  assert.ok(last().src.startsWith("/evidle"), "a newer motion picture beats an old live still"); last().onload();
  assert.ok(/^\d/.test(chip()) && !s.shadowRoot.querySelector("button.old"));
  last().onerror(); assert.ok(last().src.startsWith("/still2"), "the live still is the spare");
  both("streaming", new Date(w.Date.now() - 12e4).toISOString()); assert.ok(last().src.startsWith("/still2"));
  both("idle", "unknown"); assert.ok(last().src.startsWith("/still2"));
  w.Image = Real;
  // Someone is here
  const S = (o) => { hass.states = { ...hass.states, ...o }; c.hass = { ...hass }; };
  S({
    "b.on": { state: "on" }, "c.n": { state: "3" }, "t.cams": { state: "Side" }, "t.desc": { state: "Someone at the gate" }, "t.fam": { state: "" },
    "d.start": { state: "x", attributes: { timestamp: at(14, 14, 50) } }, "d.last": { state: "x", attributes: { timestamp: at(14, 14, 58) } },
    "t.pic": { state: "/media/local/cam_look/visits/z.jpg" },
  });
  assert.ok(txt($("#top")).startsWith("Here Now") && txt($("#top")).includes("Someone at the gate") && txt($("#top")).includes("Side · 8 min"));
  assert.strictEqual(titles.pop(), "Someone Here Now|Side");
  now += 11 * 60000;
  c.hass = { ...hass };
  assert.ok(!txt($("#top")).includes("Here Now"), "an old visit is not here now");
  // Refresh fails: keep the list and say so. First load fails: say so.
  fail = true;
  S({ "todo.v": { state: "2", last_updated: "b" } });
  await tick();
  assert.ok(txt($("#list")).includes("Courier") && txt($("#list")).includes("Couldn't Refresh"));
  const d = w.document.createElement("visits-day-card");
  d.setConfig({ entity: "todo.v" });
  d.hass = { ...hass };
  await tick();
  assert.ok(d.shadowRoot.textContent.includes("Couldn't Load Visits") && d.shadowRoot.getElementById("live").hidden);
  fail = false;
  const e = w.document.createElement("visits-day-card");
  e.setConfig({ entity: "todo.v", open: at(13, 23) });
  e.hass = { ...hass };
  await tick();
  assert.ok(txt(e.shadowRoot.getElementById("top")).includes("Woman at the door"), "opens the visit from an alert");
  console.log("test642 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
