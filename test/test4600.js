// Reptiles switch-over (test4600; docs/design/applook/rep.md): what the classic Reptile Room page does, the app layout
// (dist/app-look.js, layout: "app") does too, on made-up sample animals.
//   1. ?animal=<key> links (Home Assistant's notifications) open that animal's page, matched as the card matches them (its
//      alias list, the id, the record's own link key, the name made into a key; kept animals first, then archived), then
//      the parameter is taken off; a link that matches nothing says so; location-changed while open opens the next one.
//   2. The Ask box (script.reptile_assistant) on More: the answer, what was logged and what wasn't, a toast for every
//      outcome, the conversation carried on, the lists read again after an answer; hidden without the script or with ask: false.
//   3. Home Assistant's feeding schedule (sensor.reptile_feeding_schedule) wins only while it has seen the animal's latest
//      feed or refusal and was made today, as the card has it.
//   4. 🧊 Pulled on Today's feed rows logs a freezer pull (qty 1); the row then says ✓ Pulled, and Fed doesn't take a second.
const assert = require("assert");
const { JSDOM, VirtualConsole } = require("jsdom");
const R = require("./applook-rep-rig");
const NOW = Date.parse("2026-12-24T17:00:00Z");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const DIST = R.read("dist/ha-animal-room-cards.js");
const LOOK = R.bundle();
const BASE = "file://" + R.ROOT + "/apps/reptile/www/";
const item = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: JSON.stringify(d) });

function page(url) {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented: window\.scrollTo/.test(e.message)) errors.push(e.message); });
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url, pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  w.Date.now = () => NOW;
  w.addEventListener("error", (e) => errors.push(e.message));
  w.eval(DIST); w.eval(LOOK);
  return { dom, w, errors };
}
// the stand-in Home Assistant, plus script.reptile_assistant (answer: what the next Ask gets back, or an Error to throw)
function withAssistant(H) {
  const ask = { calls: [], answer: null, writes: null };
  const send0 = H.hass.connection.sendMessagePromise;
  const send = async (msg) => {
    if (msg.type === "call_service" && msg.domain === "script") {
      ask.calls.push(JSON.parse(JSON.stringify(msg)));
      if (ask.answer instanceof Error) throw ask.answer;
      // (Gemini writes to the lists: here without telling any subscription, so only a read finds it)
      if (ask.writes) { ask.writes(H.lists); ask.writes = null; }
      return { context: {}, response: ask.answer };
    }
    return send0(msg);
  };
  H.hass.connection.sendMessagePromise = send; H.hass.callWS = send;
  return ask;
}
async function open(url, data, config = {}) {
  const pg = page(url);
  const H = R.fakeHass(data), ask = withAssistant(H);
  const c = pg.w.document.createElement("reptile-room-card");
  c.setConfig({ type: "custom:reptile-room-card", layout: "app", app_base: BASE, ...config });
  pg.w.document.body.appendChild(c);
  c.hass = H.hass;
  await sleep(600);
  const f = c.querySelector("iframe[data-corkbark]");
  assert.ok(f && f.contentWindow.__reptile, "Corkbark started in the card's frame");
  const fw = f.contentWindow, d = f.contentDocument;
  const $ = (s) => d.querySelector(s);
  const tap = async (s, ms = 80) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(ms); };
  const toast = () => d.getElementById("toastmsg").textContent;
  return { pg, H, ask, c, fw, d, $, tap, toast, R: () => fw.__reptile };
}

(async () => {
  const data = await R.fixtures(NOW);
  // sample animals for the links: an alias id, a record with its own link key, a name unlike its id, an archived one
  data["todo.reptiles"].push(item("01JHLNK1", "Sample Python", { id: "gtp", name: "Sample Python", species: "Green Tree Python", feedDays: 14 }));
  data["todo.reptiles"].push(item("01JHLNK2", "Moss Frog", { id: "animal_1798000000", name: "Moss Frog", species: "Pacman Frog", key: "mossy" }));
  data["todo.reptiles"].push(item("01JHLNK3", "Old Gecko", { id: "old_gecko", name: "Old Gecko", species: "Leopard Gecko", archived: true }));

  // ---- 1. links ----
  const t = await open("http://localhost/reptile-room/animals?animal=Ember", data);
  assert.strictEqual(t.R().ui.animal, "ember", "?animal=Ember opens Ember's page (the name made into a key)");
  assert.strictEqual(t.R().ui.tab, "animals");
  assert.strictEqual(t.pg.w.location.search, "", "the parameter is taken off");
  assert.strictEqual(t.pg.w.location.pathname, "/reptile-room/animals", "the page stays where it is");
  // the card's alias list is the same one
  const cardAliases = Function(`return ${/const R_LINK_ALIASES = (\{[^}]*\});/.exec(R.read("cards/reptile-room-card.js"))[1]}`)();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(t.pg.w.CorkbarkDash.LINK_ALIASES)), cardAliases, "the links' aliases are the card's R_LINK_ALIASES");
  const go = async (key) => {
    Object.assign(t.R().ui, { tab: "today", animal: null }); t.R().render();
    t.pg.w.history.pushState(null, "", `/reptile-room/animals?animal=${encodeURIComponent(key)}`);
    t.pg.w.dispatchEvent(new t.pg.w.CustomEvent("location-changed", { detail: { replace: false } }));
    await sleep(80);
    assert.strictEqual(t.pg.w.location.search, "", `the parameter is taken off (${key})`);
    return t.R().ui.animal;
  };
  assert.strictEqual(await go("snakey"), "gtp", "an alias (snakey → gtp), while the page is open (location-changed)");
  assert.strictEqual(await go("mossy"), "animal_1798000000", "the record's own link key");
  assert.strictEqual(await go("moss_frog"), "animal_1798000000", "the name made into a key");
  assert.strictEqual(await go("bowser"), "bowser", "the id");
  assert.strictEqual(await go("old_gecko"), "old_gecko", "an archived animal still opens");
  assert.ok(/Old Gecko/.test(t.d.getElementById("app").textContent), "its page is drawn");
  assert.strictEqual(await go("nobody_here"), null, "a link that matches nothing opens nothing");
  assert.ok(/No Animal Matches That Link \(nobody_here\)/.test(t.toast()), "and says so: " + t.toast());

  // ---- 2. Ask ----
  await t.tap('[data-act="tab"][data-t="more"]');
  const box = t.$("#cbask");
  assert.ok(box && t.$("#app main").contains(box), "the Ask box is on More");
  assert.ok(box.nextElementSibling && /\bfoot\b/.test(box.nextElementSibling.className), "above More's foot line");
  assert.ok(t.$("#cbask_t").placeholder === "Log Or Ask Anything…" && t.$("#cbask_go").textContent === "Send", "the card's words");
  await t.tap("#cbask_go");
  assert.strictEqual(t.toast(), "Type What To Log Or Ask First", "nothing typed: a toast says what to do");
  assert.strictEqual(t.ask.calls.length, 0, "and nothing is sent");
  const nLog = t.R().db.lists.log.length;
  t.ask.answer = { reply: "Pip is due Saturday.", done: ["Logged Pip Fed"], failed: ["Kiwi: no such prey"], conversation_id: "conv-1" };
  t.ask.writes = (lists) => lists["todo.reptile_log"].push(item("01JHASK1", "2026-12-24 · Pip · Note", { id: "ha-1798000001", type: "note", animalId: "pip", note: "From the assistant", date: "2026-12-24", sortKey: NOW, ts: NOW }));
  t.$("#cbask_t").value = "fed pip a hopper";
  t.$("#cbask_t").dispatchEvent(new t.fw.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await sleep(300);
  const call = t.ask.calls[0];
  assert.ok(call && call.service === "reptile_assistant" && call.return_response === true && call.service_data.text === "fed pip a hopper" && !call.service_data.conversation_id, "Enter sends the text to script.reptile_assistant: " + JSON.stringify(call));
  const out = t.$("#cbask_out").textContent;
  assert.ok(/You: fed pip a hopper/.test(out) && /✅ Logged Pip Fed/.test(out) && /⚠️ Not Logged: Kiwi: no such prey/.test(out) && /Pip is due Saturday\./.test(out), "the answer shows: " + out);
  assert.strictEqual(t.toast(), "✅ Logged 1 Thing · ⚠️ 1 Not Logged", "a toast confirms it");
  assert.strictEqual(t.$("#cbask_t").value, "", "the box is cleared");
  assert.strictEqual(t.R().db.lists.log.length, nLog + 1, "the lists are read again after an answer (what the assistant logged shows)");
  assert.ok(/From the assistant/.test(JSON.stringify(t.R().db.lists.log)), "with the assistant's entry");
  // the answer stays when the app draws again; the conversation carries on
  await t.tap('[data-act="tab"][data-t="today"]'); await t.tap('[data-act="tab"][data-t="more"]');
  assert.ok(/Pip is due Saturday/.test(t.$("#cbask_out").textContent), "the answer is still there after leaving More and coming back");
  t.ask.answer = { reply: "All good.", done: [], failed: [] };
  t.$("#cbask_t").value = "anything else?"; await t.tap("#cbask_go", 300);
  assert.strictEqual(t.ask.calls[1].service_data.conversation_id, "conv-1", "the next question carries the conversation on");
  assert.strictEqual(t.toast(), "✅ Gemini Answered", "an answer that logged nothing still gets a toast");
  await t.tap("#cbask_x");
  assert.strictEqual(t.$("#cbask_out").textContent, "", "✕ closes the answer");
  assert.strictEqual(t.toast(), "Answer Closed");
  t.ask.answer = new Error("Service script.reptile_assistant not found");
  t.$("#cbask_t").value = "hello"; await t.tap("#cbask_go", 300);
  assert.ok(/Couldn't Reach Gemini: Service script\.reptile_assistant not found\. Nothing Was Logged\./.test(t.$("#cbask_out").textContent), "a failed Ask says so: " + t.$("#cbask_out").textContent);
  assert.ok(/^⚠️ Couldn't Reach Gemini/.test(t.toast()), "with a toast");
  assert.strictEqual(t.$("#cbask_t").value, "hello", "and keeps what was typed");
  // without the script (Home Assistant lists its services): no Ask box
  t.H.hass.services = { script: { fish_assistant: {} } };
  await t.tap('[data-act="tab"][data-t="today"]'); await t.tap('[data-act="tab"][data-t="more"]');
  assert.ok(!t.$("#cbask"), "no Ask box without script.reptile_assistant");
  t.H.hass.services = { script: { reptile_assistant: {} } };
  await t.tap('[data-act="tab"][data-t="today"]'); await t.tap('[data-act="tab"][data-t="more"]');
  assert.ok(t.$("#cbask"), "and back with it");

  // ---- 3. Home Assistant's feeding schedule ----
  const today = t.R().model.today, pip = () => t.R().model.byId.pip;
  const own = pip().due, lo = pip().lastOffer;
  assert.ok(own && lo, "Pip has its own due date");
  const later = t.fw.ReptileModel.addDays(own, 7);
  const sched = (attrs) => { const st = { ...t.H.hass.states, "sensor.reptile_feeding_schedule": { entity_id: "sensor.reptile_feeding_schedule", state: "ok", last_updated: String(Math.random()), attributes: attrs } }; t.c.hass = { ...t.H.hass, states: st }; };
  sched({ today, animals: [{ id: "pip", due: later, last: `${lo.d.date} ${lo.d.type}` }] }); await sleep(120);
  assert.strictEqual(pip().due, later, "Home Assistant's due date wins while it has seen Pip's latest feed or refusal");
  sched({ today, animals: [{ id: "pip", due: later, last: "2026-01-01 feed" }] }); await sleep(120);
  assert.strictEqual(pip().due, own, "not while it hasn't (right after a tap it still holds the old date)");
  sched({ today: t.fw.ReptileModel.addDays(today, -1), animals: [{ id: "pip", due: later, last: `${lo.d.date} ${lo.d.type}` }] }); await sleep(120);
  assert.strictEqual(pip().due, own, "and not a schedule made on another day");
  sched({ today, animals: [{ id: "pip", due: later }] }); await sleep(120);
  assert.strictEqual(pip().due, later, "one that names no last offer counts (as the card reads it)");
  const pure = t.fw.ReptileModel.build({ animals: data["todo.reptiles"], log: data["todo.reptile_log"], freezer: data["todo.reptile_freezer"] }, { today, settings: { feedDay: 6 } });
  assert.strictEqual(pure.byId.pip.due, own, "without the sensor (the phone app): Corkbark's own due date");

  // ---- 4. Pulled on Today ----
  sched({ today, animals: [] }); await sleep(80);
  await t.tap('[data-act="tab"][data-t="today"]');
  const pb = t.$('[data-act="pullnow"][data-id="bowser"]');
  assert.ok(pb && pb.textContent === "Pulled", "Today's feed row for an animal with a freezer size has Pulled");
  assert.ok(!t.$('[data-act="pullnow"][data-id="bean"]'), "an animal with no freezer size has none");
  const count0 = t.R().model.freezer.find((x) => x.id === "small_rats").count, n0 = t.H.calls.length;
  await t.tap(pb, 400);
  const adds = t.H.calls.slice(n0).filter((x) => x.service === "add_item");
  assert.strictEqual(adds.length, 1, "one record sent");
  const pd = P(adds[0].service_data.description);
  assert.ok(adds[0].target.entity_id === "todo.reptile_log" && pd.type === "freezer" && pd.kind === "pull" && pd.qty === 1 && pd.item === "small_rats" && pd.animalId === "bowser", "a freezer pull, qty 1, for Bowser: " + adds[0].service_data.description);
  assert.strictEqual(t.toast(), `✅ Pulled 1 Small Rats For Bowser (${count0 - 1} Left)`, "with a toast");
  const done = t.$(".qpull[disabled]");
  assert.ok(done && done.textContent === "✓ Pulled" && !t.$('[data-act="pullnow"][data-id="bowser"]'), "the row now says ✓ Pulled");
  const n1 = t.H.calls.length;
  await t.tap('[data-act="quickfeed"][data-id="bowser"]', 400);
  const adds2 = t.H.calls.slice(n1).filter((x) => x.service === "add_item").map((x) => P(x.service_data.description));
  assert.deepStrictEqual(adds2.map((x) => x.type), ["feed"], "Fed after Pulled logs the feed only: no second pull");
  assert.ok(/Bowser Fed · Small Rats Already Pulled/.test(t.toast()), t.toast());
  assert.strictEqual(t.R().model.freezer.find((x) => x.id === "small_rats").count, count0 - 1, "one came out of the freezer in all");
  assert.deepStrictEqual(t.pg.errors, [], "no errors");
  t.pg.dom.window.close();

  // ---- ask: false: no Ask box ----
  const t2 = await open("http://localhost/reptile-room/app", data, { ask: false });
  await t2.tap('[data-act="tab"][data-t="more"]');
  assert.ok(!t2.$("#cbask"), "ask: false leaves the Ask box off");
  assert.strictEqual(t2.R().ui.animal, null, "no link: the app opens as usual");
  t2.pg.dom.window.close();
  console.log("test4600 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
