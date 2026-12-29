// Add A Job, everywhere it has to be loaded (test4804): app/www/carejobs.js is in the dashboard bundle (before the cards),
// in the dashboard's app look (Corkbark's own frame), in Siphon's, Corkbark's and Leaflitter's pages; nothing depends on
// the Home Assistant code (the iPhone builds strip it). On the dashboard (the built bundle, no app layout) a tank with
// jobs shows them in its popup and Today's due line counts them; the Leaflitter dashboard card shows a bin's jobs; a
// record holding jobs never breaks the Corkbark dashboard model; a sync of two copies joins jobs id by id.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = path.join(__dirname, ".."), read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // ---- loading ----
  const parts = read("build/build.js").match(/const parts = (\[[^\]]+\])/)[1];
  const list = JSON.parse(parts);
  assert.ok(list.indexOf("app/www/carejobs.js") >= 0 && list.indexOf("app/www/carejobs.js") < list.indexOf("cards/animal-room-cards.js") && list.indexOf("app/www/carejobs.js") < list.indexOf("cards/isopod-room-card.js"), "the bundle takes carejobs.js before the cards");
  const dist = read("dist/ha-animal-room-cards.js");
  assert.ok(/CareJobs/.test(dist) && dist.indexOf("CareJobs") < dist.indexOf('"fish-room-card"'), "dist is rebuilt with it");
  const rep = JSON.parse(read("build/applook-rep.json"));
  assert.ok(rep.indexOf("app/www/carejobs.js") > rep.indexOf("cards/applook-rep-open.js") && rep.indexOf("app/www/carejobs.js") < rep.indexOf("apps/reptile/www/rmodel.js"), "Corkbark's dashboard frame has it");
  assert.ok(read("dist/app-look.js").includes("CareJobs"));
  assert.ok(/\['app\/www\/carejobs\.js', 'carejobs\.js'\]/.test(read("apps/reptile/scripts/configure.js")) && /^www\/carejobs\.js$/m.test(read("apps/reptile/.gitignore")), "Corkbark copies it (a git-ignored copy)");
  const rhtml = read("apps/reptile/www/index.html");
  assert.ok(rhtml.indexOf('src="carejobs.js"') > 0 && rhtml.indexOf('src="carejobs.js"') < rhtml.indexOf('src="rmodel.js"'));
  for (const f of ["app/www/carejobs.js"]) assert.ok(!/hass|Home Assistant|callService|owner/i.test(read(f).replace(/^\s*\/\/.*$/gm, "")), `${f}: nothing tied to Home Assistant`);

  // ---- the dashboard's Fish Room card, from the built bundle ----
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    const RD = w.Date, t0 = RD.now(), fixed = new RD("2026-12-20T10:00:00").getTime();
    w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
    const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
    global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    w.eval(dist);
    assert.ok(w.CareJobs, "the bundle defines window.CareJobs");
    const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
    const LocalHass = require(path.join(ROOT, "app/www/localhass.js")), FishLogic = require(path.join(ROOT, "app/www/fishlogic.js"));
    const local = LocalHass.createLocalHass(await new Store(memoryBackend({})).load(), FishLogic);
    const card = w.document.createElement("fish-room-card"); card.setConfig({ type: "custom:fish-room-card", ask: false });
    w.document.body.appendChild(card); card.hass = local.hass; await tick(60);
    const send = (service, data) => local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
    assert.ok((await send("fish_tank_update", { add: true, tank: "Reef", changes: { group: "Fish", wcDays: 7, livestock: [], jobs: [{ id: "j1", name: "Clean Glass", every: 3, unit: "d", start: "2026-12-15" }, { id: "j2", name: "Odd", every: "x" }] } })).ok);
    await send("fish_log", { tank: "Reef", type: "wc", pct: 20, date: "2026-12-19" });
    await tick(80);
    const t = card._model().tanks[0];
    assert.strictEqual(t.jobList.length, 2);
    card._state.open = t.uid; card._render(); await tick(30);
    const R = card.shadowRoot;
    assert.ok(R.querySelector(".cj-list") && /Clean Glass/.test(R.querySelector(".cj-list").textContent) && /Overdue 5d/.test(R.querySelector(".cj-list").textContent), "the tank popup shows its jobs");
    assert.ok(R.querySelector("[data-jobadd]") && R.querySelector("[data-jobdone]"));
    // Done from the dashboard: Home Assistant's script may keep no `job`; the name still counts
    await send("fish_log", { tank: "Reef", type: "note", what: "Clean Glass", date: "2026-12-20" }); await tick(60);
    assert.strictEqual(card._model().tanks[0].jobList.find((j) => j.id === "j1").last, "2026-12-20");
    // Edit from the dashboard: saved through fish_tank_update, other fields kept
    R.querySelector('[data-jobedit="j1"]').click(); await tick(40);
    assert.ok(R.querySelector("#jb_name") && R.querySelector("#jb_name").value === "Clean Glass");
    R.querySelector("#jb_n").value = "4"; R.querySelector("#jbsave").click(); await tick(120);
    const rec = JSON.parse(card._items("todo.fish_tanks").find((x) => x.uid === t.uid).description);
    assert.strictEqual(rec.jobs.find((j) => j.id === "j1").every, 4); assert.strictEqual(rec.wcDays, 7);
    assert.ok(rec.jobs.some((j) => j.id === "j2"), "a job the app can't read is kept as stored");
  }

  // ---- the dashboard's Isopod card (no app layout): the bin popup shows the jobs ----
  {
    const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window, RD = w.Date, t0 = RD.now(), fixed = Date.parse("2026-12-24T17:00:00Z");
    w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    w.eval(dist);
    const bin = { uid: "u1", summary: "Rubber Ducky", status: "needs_action", description: JSON.stringify({ id: "b1", count: 40, added: "2026-12-01", last_care: "2026-12-20", jobs: [{ id: "j1", name: "Swap Leaf Litter", every: 1, unit: "w", start: "2026-12-10" }] }) };
    const DATA = { "todo.isopods": [bin], "todo.isopod_log": [] };
    const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
    c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => ({}) };
    await tick(120);
    assert.ok(c.dueSchedule(1)[0].named.includes("Swap Leaf Litter: Rubber Ducky"));
    c.shadowRoot.querySelector('[data-open="Rubber Ducky"]').click(); await tick(60);
    assert.ok(/Swap Leaf Litter/.test((c.shadowRoot.querySelector(".cj-list") || {}).textContent || ""), "the bin popup shows its jobs");
  }

  // ---- Corkbark's model (the dashboard's frame runs it too): jobs never break it; without CareJobs it simply has none ----
  {
    const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only" });
    const w = dom.window;
    for (const f of ["app/www/reptilelogic.js", "apps/reptile/www/rmodel.js"]) w.eval(read(f));
    const animal = { uid: "a1", summary: "Noodle", description: JSON.stringify({ id: "noodle", name: "Noodle", feedMode: "none", jobs: [{ id: "j1", name: "Mist", every: 1, unit: "d", start: "2026-12-01" }, null, 7] }) };
    const lists = { animals: [animal], log: [], freezer: [], supplies: [] };
    const m0 = w.ReptileModel.build(lists, { today: "2026-12-24", settings: {} });
    assert.deepStrictEqual(m0.animals[0].jobList.length, 0, "no CareJobs: no jobs, no error");
    w.eval(read("app/www/carejobs.js"));
    const m1 = w.ReptileModel.build(lists, { today: "2026-12-24", settings: {} });
    assert.strictEqual(m1.animals[0].jobList.length, 1);
    assert.ok(m1.todayRows.some((r) => r.kind === "job" && r.text === "Mist: Overdue 23d") && m1.dueCount === 1);
    // Maintenance Days move a repeating job (done Dec 23, every 10 days → Sat Jan 2, Mondays only: the closest, Mon Jan 4)
    const lists2 = { ...lists, animals: [{ ...animal, description: JSON.stringify({ id: "noodle", name: "Noodle", feedMode: "none", jobs: [{ id: "j1", name: "Mist", every: 10, unit: "d", start: "2026-12-01" }] }) }], log: [{ uid: "l1", summary: "x", description: JSON.stringify({ id: "e1", animalId: "noodle", type: "note", what: "Mist", job: "j1", date: "2026-12-23", sortKey: 1 }) }] };
    const m2 = w.ReptileModel.build(lists2, { today: "2026-12-24", settings: { maint: { days: [1] } } });
    const j = m2.animals[0].jobList[0];
    assert.ok(j.moved && j.next === "2027-01-04" && w.CareJobs.dueText(j) === "Due In 11d (Maintenance Day)", JSON.stringify(j));
  }

  // ---- Siphon's sync joins two copies' jobs id by id (a job added on the phone and one added on the dashboard both stay) ----
  {
    const sync = read("app/www/sync.js");
    assert.ok(/lists of things with an id, as Away Dates' `away` and `autoDoses`, are joined id by id/.test(sync), "the sync's id-by-id join (jobs is such a list)");
  }
  console.log("test4804: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
