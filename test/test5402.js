// Quotes in a colony's line (test5402; Stephen, Dec 30 2026: Isopods' list read `Gray-brown striped or peach,
// quotnosedquot oval pillbug` for Armadillidium nasatum). The kit's colony row (apps/isopod/src/isolayout.js kBin) takes
// its words from the card's tile, which is HTML: the tags came out but the entities stayed (&quot; &#39; &amp;), and the
// emoji filter then took their & and ;. Now the entities are read back to characters first, and quotes, & and the like
// are kept, so the row says "nosed" (escaped once, by the row itself). The same in the Leaflitter app (one layout file)
// and on the dashboard; the Fish Room and Reptiles rows (their names straight from the data) keep quotes too, and no
// guide's data holds an escaped entity or a quot left from one.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;
const TODAY = (() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; })(); // (nothing due: the row shows the care line)
const LOOKS = 'Gray-brown striped or peach, "nosed" oval pillbug';

(async () => {
  // ---- Isopods: the dashboard (host: dashboard) and the Leaflitter app's own card (host: app) ----
  {
    const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.scrollTo = () => {};
    w.eval(read("dist/ha-animal-room-cards.js"));
    for (const f of JSON.parse(read("build/applook-iso.json"))) w.eval(read(f));
    const bin = (uid, summary, d) => ({ uid, summary, status: "completed", description: J({ id: `ha-${uid}`, added: TODAY, last_care: TODAY, protein: TODAY, calcium: TODAY, ...d }) });
    const data = {
      "todo.isopods": [
        bin("b1", "Armadillidium Nasatum", { care: { looks: LOOKS } }),
        bin("b2", "Rubber Ducky", { care: { looks: "Yellow & gray, 'duck' face" } }),
        bin("b3", "Dairy Cow", { care: { looks: "ok" }, problem: "Mites & mold: \"bad\" week" }),
      ],
      "todo.isopod_log": [], "todo.isopod_supplies": [], "todo.isopod_notes": [],
    };
    const hass = { states: {}, services: { script: {} }, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
    for (const host of ["dashboard", "app"]) {
      const c = w.document.createElement("isopod-room-card");
      c.setConfig({ type: "custom:isopod-room-card", layout: "app", host, research: false });
      w.document.body.appendChild(c); c.hass = hass;
      await tick(80);
      const row = (n) => { const b = c.shadowRoot.querySelector(`.k-row[data-open="${n}"], .k-pcard[data-open="${n}"]`); assert.ok(b, `${host}: ${n}'s row`); return b.querySelector(".k-row-sub").textContent.trim(); };
      const a = row("Armadillidium Nasatum");
      assert.ok(a.includes(LOOKS), `${host}: the line keeps its quotes: ${a}`);
      assert.ok(!/quot|&#|&amp;|&quot;/.test(a), `${host}: no entity left: ${a}`);
      const r = row("Rubber Ducky");
      assert.ok(r.includes("Yellow & gray, 'duck' face"), `${host}: & and an apostrophe too: ${r}`);
      const d = row("Dairy Cow");
      assert.ok(d.includes("Mites & mold"), `${host}: a problem with & in it: ${d}`);
      assert.ok(!/amp|#39|quot/.test(c.shadowRoot.querySelector(".iso-wrap").textContent), `${host}: nothing on Colonies reads amp / #39 / quot`);
      // and the page's markup escapes it once (a quote in an attribute-free text node is fine; never &amp;quot;)
      assert.ok(!/&amp;quot;|&amp;#39;|&amp;amp;/.test(c.shadowRoot.innerHTML), `${host}: escaped once`);
      c.remove();
    }
    // (the emoji and the separators still go: the status line keeps its words only)
    w.close();
  }
  // ---- Fish Room: a tank name with quotes in Siphon's look on the dashboard ----
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://ha.local/fish-room/0" });
    const w = dom.window; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.customElements.define("ha-card", class extends w.HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<slot></slot>"; } });
    w.eval(read("dist/ha-animal-room-cards.js"));
    for (const f of JSON.parse(read("build/applook-fish.json"))) w.eval(read(f));
    w.eval(read("dist/ha-animal-room-cards.extras.js"));
    const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
    const LocalHass = require(path.join(ROOT, "app/www/localhass.js"));
    const st = await new Store(memoryBackend({})).load();
    const local = LocalHass.createLocalHass(st, w.FishLogic);
    await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { add: true, tank: 'The "Big" Tank & Co', changes: { group: "Fish", size: "75 gal", wcDays: 7, livestock: [] } }, return_response: true });
    const getItems = (m) => { const eid = m.target.entity_id, n = LocalHass.ENTITY[eid]; return Promise.resolve({ context: {}, response: { [eid]: { items: st.lists[n].map((x) => ({ ...x })) } } }); };
    const hass = { ...local.hass, local: false, states: {}, connection: { ...local.hass.connection, sendMessagePromise: (m) => (m && m.type === "call_service" && m.domain === "todo" && m.service === "get_items" ? getItems(m) : local.hass.connection.sendMessagePromise(m)) } };
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", layout: "app", host: "dashboard" }); w.document.body.appendChild(c); c.hass = hass;
    await tick(150);
    const t = c.shadowRoot.querySelector(".k-row-t");
    assert.ok(t && t.textContent.includes('The "Big" Tank & Co'), `fish: the row's name keeps its quotes: ${t && t.textContent}`);
    assert.ok(!/&amp;quot;|&amp;amp;/.test(c.shadowRoot.innerHTML), "fish: escaped once");
    w.close();
  }
  // ---- Reptiles: an animal name with quotes in Corkbark's look on the dashboard ----
  {
    const RG = require("./applook-rep-rig");
    const data = await RG.fixtures(Date.parse("2026-12-24T17:00:00Z"));
    data["todo.reptiles"].push({ uid: "01JHQ1", summary: 'Sir "Nosey" & Co', status: "needs_action", description: J({ id: "nosey", name: 'Sir "Nosey" & Co', species: "Western Hognose", feedDays: 7 }) });
    const vc = new VirtualConsole(); vc.on("jsdomError", () => {});
    const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "http://localhost/reptile-room/0", pretendToBeVisual: true, virtualConsole: vc });
    const w = dom.window;
    w.eval(read("dist/ha-animal-room-cards.js")); w.eval(RG.bundle());
    const c = w.document.createElement("reptile-room-card");
    c.setConfig({ type: "custom:reptile-room-card", layout: "app", host: "dashboard", app_base: "file://" + RG.ROOT + "/apps/reptile/www/" });
    w.document.body.appendChild(c); c.hass = RG.fakeHass(data).hass;
    await tick(600);
    const d = c.querySelector("iframe[data-corkbark]").contentDocument;
    const row = [...d.querySelectorAll("#app main .k-row")].find((b) => /Nosey/.test(b.textContent));
    assert.ok(row && row.textContent.includes('Sir "Nosey" & Co'), `rep: the row keeps its quotes: ${row && row.textContent}`);
    assert.ok(!/&amp;quot;|&amp;amp;/.test(d.getElementById("app").innerHTML), "rep: escaped once");
    w.close();
  }
  // ---- every guide's data: no escaped entity, no quot left from one ----
  const DATA = ["apps/isopod/src/isoguide-data.js", "apps/reptile/www/rguide-data.js", "app/www/species-data.js", "app/www/plant-data.js"];
  for (const f of DATA) {
    const s = read(f);
    for (const re of [/&quot;|&#39;|&#34;|&apos;|&amp;|&lt;|&gt;/, /\bquot\b|[a-z]quot[a-z]|quot[A-Z]/]) { const m = re.exec(s); assert.ok(!m, `${f}: ${m && s.slice(Math.max(0, m.index - 40), m.index + 40)}`); }
  }
  for (const f of fs.readdirSync(path.join(ROOT, "data/species-staging")).filter((x) => x.endsWith(".json"))) {
    const s = read(`data/species-staging/${f}`), m = /&quot;|&#39;|&amp;|\bquot\b|[a-z]quot[a-z]/.exec(s);
    assert.ok(!m, `data/species-staging/${f}: ${m && s.slice(Math.max(0, m.index - 40), m.index + 40)}`);
  }
  console.log("test5402 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
