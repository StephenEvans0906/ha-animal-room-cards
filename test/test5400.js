// The Ask box (the "Claude text box": log or ask in your own words) on the main tab of all three Home Assistant app-look
// pages (test5400; Stephen, Dec 30 2026: the app look had it only under More). On the dashboard (layout: "app",
// host: "dashboard"), each page's main tab shows the card's own Ask box under its stat strip, in the app kit's look:
//   - Fish Room (Siphon's look): Tanks, #alkask, script.fish_assistant through the card's own _ask / _bindCommon
//   - Isopod Grove (Leaflitter's look): Colonies, .al-askm, script.isopod_assistant
//   - Reptiles (Corkbark's look, in its frame): Animals, #cbask, script.reptile_assistant (the same box moves to More)
// Every outcome gets a toast: nothing typed, logged, answered with nothing logged, Gemini not reached. ask: false leaves
// it off. The phone apps never get it: the host: "app" card, a Fish Room card with the app layout but without the
// dashboard look (as the Siphon app draws it), and none of the phone apps' file lists hold the dashboard files.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;

// ---------- Fish Room ----------
async function fish() {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://ha.local/fish-room/0" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.customElements.define("ha-card", class extends w.HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<slot></slot>"; } });
  w.eval(read("dist/ha-animal-room-cards.js"));
  const list = JSON.parse(read("build/applook-fish.json"));
  // first the app layout alone, as the Siphon app has it (no dashboard look file): no Ask box on Tanks
  for (const f of list.filter((f) => f !== "apps/dashboard/applook-fish.js")) w.eval(read(f));
  w.eval(read("dist/ha-animal-room-cards.extras.js"));
  const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
  const LocalHass = require(path.join(ROOT, "app/www/localhass.js"));
  const st = await new Store(memoryBackend({})).load();
  const local = LocalHass.createLocalHass(st, w.FishLogic);
  await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { add: true, tank: "Planted Community", changes: { group: "Fish", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, livestock: [{ name: "Ember Tetras", count: 12 }] } }, return_response: true });
  const getItems = (m) => { const eid = m.target && m.target.entity_id, n = LocalHass.ENTITY[eid]; return Promise.resolve({ context: {}, response: { [eid]: { items: st.lists[n].map((x) => ({ ...x })) } } }); };
  const hass = { ...local.hass, local: false, user: { name: "Test", is_admin: true }, states: {},
    connection: { ...local.hass.connection, sendMessagePromise: (m) => (m && m.type === "call_service" && m.domain === "todo" && m.service === "get_items" ? getItems(m) : local.hass.connection.sendMessagePromise(m)) } };
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const mount = (cfg) => { const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ...cfg }); w.document.body.appendChild(c); c.hass = hass; return c; };
  const siphon = mount({ layout: "app" }); await tick(150);
  assert.ok(siphon.shadowRoot.querySelector("ha-card.app"), "fish: the app layout without the dashboard look");
  assert.ok(!siphon.shadowRoot.getElementById("alkask"), "fish: no Ask box on Tanks without the dashboard look (the Siphon app)");
  siphon.remove();
  // now the dashboard look
  w.eval(read("apps/dashboard/applook-fish.js"));
  const card = mount({ layout: "app", host: "dashboard" }), plain = mount({});
  await tick(150);
  const R = card.shadowRoot, s = card._state;
  const box = R.getElementById("alkask");
  assert.ok(box, "fish: the Ask box on Tanks");
  const stats = R.querySelector("#tanks > .kmain > .k-stats");
  assert.ok(stats && stats.parentElement.nextElementSibling === box, "fish: right under the stat strip");
  assert.ok(box.querySelector("h2.k-sect") && box.querySelector(".al-ask #asktext") && box.querySelector("#askbtn"), "fish: in the kit's look (a kit heading, the card's box)");
  assert.strictEqual(R.querySelectorAll("#asktext").length, 1, "fish: one box");
  assert.ok(!plain.shadowRoot.getElementById("alkask") && plain.shadowRoot.getElementById("asktext"), "fish: the classic card keeps its own box");
  const asked = [];
  let answer = { reply: "Done.", done: ["Fed Planted Community"], failed: [] };
  card._script = async (svc, data) => { asked.push([svc, data && data.text]); return typeof answer === "function" ? answer() : answer; };
  // nothing typed
  R.getElementById("askbtn").click(); await tick(60);
  assert.strictEqual(asked.length, 0, "fish: nothing typed sends nothing");
  assert.strictEqual(toasts[toasts.length - 1], "Type What To Log Or Ask First", "fish: and says so");
  // logged
  R.getElementById("asktext").value = "fed planted community";
  R.getElementById("askbtn").click(); await tick(120);
  assert.deepStrictEqual(asked, [["fish_assistant", "fed planted community"]], "fish: Send asks script.fish_assistant (the card's _ask)");
  assert.ok(/Logged 1 thing/.test(toasts[toasts.length - 1]), `fish: a toast for what was logged: ${toasts[toasts.length - 1]}`);
  assert.ok(/Fed Planted Community/.test(R.getElementById("alkask").textContent), "fish: the answer shows in the box");
  // answered, nothing logged (Enter sends)
  answer = { reply: "Your tetras are fine.", done: [], failed: [] };
  const ta = R.getElementById("asktext"); ta.value = "how are the tetras";
  ta.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await tick(120);
  assert.strictEqual(asked.length, 2, "fish: Enter sends too");
  assert.strictEqual(toasts[toasts.length - 1], "✅ Gemini Answered", "fish: an answer that logged nothing still gets a toast");
  // not reached
  answer = { error: "script.fish_assistant not found" };
  R.getElementById("asktext").value = "hello"; R.getElementById("askbtn").click(); await tick(120);
  assert.ok(/^⚠️ Couldn't Reach Gemini: script\.fish_assistant not found$/.test(toasts[toasts.length - 1]), `fish: a failure toast: ${toasts[toasts.length - 1]}`);
  // More draws its own box; Tanks' is gone meanwhile (one #asktext)
  R.getElementById("alk_more").click(); await tick(80);
  assert.ok(R.getElementById("alkmore").contains(R.getElementById("asktext")) && !R.getElementById("alkask"), "fish: on More, More's box only");
  R.getElementById("alk_tanks").click(); await tick(80);
  assert.ok(R.getElementById("alkask") && R.querySelectorAll("#asktext").length === 1, "fish: back on Tanks, the box is back");
  assert.strictEqual(s.appTab, "tanks");
  // other tabs: not there
  R.getElementById("alk_today").click(); await tick(80);
  assert.ok(!R.getElementById("alkask"), "fish: only on Tanks");
  card.remove();
  const off = mount({ layout: "app", host: "dashboard", ask: false }); await tick(150);
  assert.ok(off.shadowRoot.querySelector("ha-card.app") && !off.shadowRoot.getElementById("asktext"), "fish: ask: false leaves it off");
  off.remove(); plain.remove();
  w.close();
}

// ---------- Isopod Grove ----------
async function iso() {
  const LIST = JSON.parse(read("build/applook-iso.json"));
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.scrollTo = () => {};
  w.eval(read("dist/ha-animal-room-cards.js"));
  for (const f of LIST) w.eval(read(f));
  const toasts = [];
  w.document.body.addEventListener("hass-notification", (e) => toasts.push(String(e.detail.message)));
  const bin = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ id: `ha-${uid}`, care: { looks: "ok" }, added: "2026-10-01", ...d }) });
  const data = { "todo.isopods": [bin("b1", "Dairy Cow", { count: "60", last_care: "2026-12-01" })], "todo.isopod_log": [], "todo.isopod_supplies": [], "todo.isopod_notes": [] };
  const calls = [];
  let answer = { reply: "Noted.", done: ["Dairy Cow Misted"], failed: [] };
  const hass = {
    states: {}, services: { script: { isopod_log: {}, isopod_add: {}, isopod_assistant: {} } },
    connection: {
      subscribeMessage: (cb, msg) => { setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => {
        if (m.domain === "todo" && m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: (data[e] || []).map((x) => ({ ...x })) } } }; }
        calls.push(JSON.parse(J(m)));
        if (m.domain === "script" && m.service === "isopod_assistant") { if (answer instanceof Error) throw answer; return { response: answer }; }
        return { response: { ok: true } };
      },
    },
    callService: async () => {},
  };
  const mount = (cfg) => { const c = w.document.createElement("isopod-room-card"); c.setConfig({ type: "custom:isopod-room-card", ...cfg }); w.document.body.appendChild(c); c.hass = hass; return c; };
  // the phone app's own card (host: "app"): no Ask box on Colonies
  const app = mount({ layout: "app", host: "app" }); await tick(80);
  assert.ok(app.shadowRoot.querySelector('.iso-app[data-page="colonies"]') && !app.shadowRoot.getElementById("asktext"), "iso: host: app has no Ask box");
  app.remove();
  const card = mount({ layout: "app", host: "dashboard", title: "Isopod Grove" }); await tick(80);
  const R = card.shadowRoot;
  const stats = R.querySelector('.iso-app[data-page="colonies"] > .iso-wrap > .k-stats');
  assert.ok(stats, "iso: Colonies' stat strip");
  const h = stats.nextElementSibling, grp = h && h.nextElementSibling;
  assert.ok(h && h.matches("h2.k-sect") && /Ask/.test(h.textContent) && grp && grp.matches(".al-askm") && grp.querySelector("#asktext") && grp.querySelector("#askbtn"), "iso: the Ask box right under the stat strip, in the kit's look");
  assert.strictEqual(R.querySelectorAll("#asktext").length, 1, "iso: one box");
  R.getElementById("askbtn").click(); await tick(60);
  assert.ok(!calls.some((c) => c.service === "isopod_assistant") && toasts[toasts.length - 1] === "Type What To Log Or Ask First", "iso: nothing typed: a toast, nothing sent");
  R.getElementById("asktext").value = "misted the dairy cows"; R.getElementById("askbtn").click(); await tick(80);
  const c0 = calls.find((c) => c.domain === "script" && c.service === "isopod_assistant");
  assert.ok(c0 && c0.service_data.text === "misted the dairy cows", `iso: Send asks script.isopod_assistant: ${J(calls)}`);
  assert.ok(/Logged 1 thing/.test(toasts[toasts.length - 1]), `iso: a toast for what was logged: ${toasts[toasts.length - 1]}`);
  assert.ok(/Dairy Cow Misted/.test(R.querySelector(".al-askm").textContent), "iso: the answer shows in the box");
  answer = { reply: "They like cuttlebone.", done: [], failed: [] };
  R.getElementById("asktext").value = "calcium?"; R.getElementById("askbtn").click(); await tick(80);
  assert.strictEqual(toasts[toasts.length - 1], "✅ Gemini Answered", "iso: an answer that logged nothing gets a toast");
  answer = new Error("Service script.isopod_assistant not found");
  R.getElementById("asktext").value = "hello"; R.getElementById("askbtn").click(); await tick(80);
  assert.ok(/^⚠️ Couldn't Reach Gemini/.test(toasts[toasts.length - 1]), `iso: a failure toast: ${toasts[toasts.length - 1]}`);
  // other tabs: only More has it (its own); Today none
  R.querySelector('.iso-nav [data-tab="today"]').click(); await tick(40);
  assert.ok(!R.getElementById("asktext"), "iso: not on Today");
  R.querySelector('.iso-nav [data-tab="more"]').click(); await tick(40);
  assert.ok(R.getElementById("asktext") && !R.querySelector(".al-askm"), "iso: More keeps its own");
  card.remove();
  const off = mount({ layout: "app", host: "dashboard", ask: false }); await tick(80);
  assert.ok(off.shadowRoot.querySelector(".iso-app") && !off.shadowRoot.getElementById("asktext"), "iso: ask: false leaves it off");
  off.remove();
  w.close();
}

// ---------- Reptiles (Corkbark, in its frame) ----------
async function rep() {
  const RG = require("./applook-rep-rig");
  const NOW = Date.parse("2026-12-24T17:00:00Z");
  const data = await RG.fixtures(NOW);
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented: window\.scrollTo/.test(e.message)) errors.push(e.message); });
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "http://localhost/reptile-room/animals", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window; w.Date.now = () => NOW;
  w.eval(read("dist/ha-animal-room-cards.js")); w.eval(RG.bundle());
  const H = RG.fakeHass(data), calls = [];
  let answer = { reply: "Pip is due Saturday.", done: [], failed: [] };
  const send0 = H.hass.connection.sendMessagePromise;
  H.hass.connection.sendMessagePromise = H.hass.callWS = async (m) => { if (m.type === "call_service" && m.domain === "script") { calls.push(m); return { response: answer }; } return send0(m); };
  const c = w.document.createElement("reptile-room-card");
  c.setConfig({ type: "custom:reptile-room-card", layout: "app", host: "dashboard", app_base: "file://" + RG.ROOT + "/apps/reptile/www/" });
  w.document.body.appendChild(c); c.hass = H.hass;
  await tick(600);
  const f = c.querySelector("iframe[data-corkbark]"), d = f.contentDocument, fw = f.contentWindow;
  const $ = (s) => d.querySelector(s), toast = () => d.getElementById("toastmsg").textContent;
  assert.strictEqual(fw.__reptile.ui.tab, "animals", "rep: starts on Animals");
  const stats = $("#app main > .k-stats");
  assert.ok(stats && stats.nextElementSibling && stats.nextElementSibling.id === "cbask", "rep: the Ask box right under Animals' stat strip");
  assert.ok($("#cbask .k-sect") && $("#cbask #cbask_t") && $("#cbask #cbask_go.k-btn"), "rep: in the kit's look");
  $("#cbask_go").click(); await tick(80);
  assert.strictEqual(toast(), "Type What To Log Or Ask First", "rep: nothing typed: a toast");
  $("#cbask_t").value = "how is pip"; $("#cbask_go").click(); await tick(300);
  assert.ok(calls.length === 1 && calls[0].service === "reptile_assistant" && calls[0].service_data.text === "how is pip", "rep: Send asks script.reptile_assistant");
  assert.strictEqual(toast(), "✅ Gemini Answered", "rep: with a toast");
  // the same box on More (what's typed and the answer go with it)
  $("#cbask_t").value = "half typed";
  $('[data-act="tab"][data-t="more"]').click(); await tick(120);
  const box = $("#cbask");
  assert.ok(box && box.nextElementSibling && /\bfoot\b/.test(box.nextElementSibling.className), "rep: on More, above its foot line");
  assert.strictEqual(d.querySelectorAll("#cbask_t").length, 1, "rep: one box");
  $('[data-act="tab"][data-t="animals"]').click(); await tick(120);
  assert.ok($("#app main > .k-stats + #cbask") && $("#cbask_t").value === "half typed" && /Pip is due Saturday/.test($("#cbask_out").textContent), "rep: back on Animals with what was typed and the answer");
  $('[data-act="tab"][data-t="today"]').click(); await tick(120);
  assert.ok(!$("#app main #cbask"), "rep: not on Today");
  assert.deepStrictEqual(errors, [], "rep: no page errors");
  c.remove();
  w.close();
}

(async () => {
  await fish();
  await iso();
  await rep();
  // the phone apps never load the dashboard look files (Play / App Store builds, app/www, apps/reptile/www, apps/isopod/www)
  const DASH = ["applook-fish.js", "applook-iso.js", "applook-rep.js", "app-look.js"];
  for (const f of ["app/scripts/copy-card.js", "apps/isopod/scripts", "apps/reptile/scripts"]) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    const files = fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter((x) => /\.(js|mjs|cjs|json)$/.test(x)).map((x) => path.join(f, x)) : [f];
    for (const x of files) for (const n of DASH) assert.ok(!read(x).includes(n), `${x} doesn't copy ${n} into a phone app`);
  }
  for (const html of ["app/www/index.html", "apps/reptile/www/index.html", "apps/isopod/src/index.html"]) if (fs.existsSync(path.join(ROOT, html))) for (const n of DASH) assert.ok(!read(html).includes(n), `${html} doesn't load ${n}`);
  console.log("test5400 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
