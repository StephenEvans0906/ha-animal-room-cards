// W1 Helper C: plants note reader and review, Search (words, plurals, notes, delete), onboarding restore, wording, Back with a plant's history.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [] } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return h.failScript && h.failScript(m.service, m.service_data) ? Promise.resolve({ response: { ok: false, error: "boom" } }) : local.hass.connection.sendMessagePromise(m); },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}


const day = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const log = (id, tank, n, d, summary) => ({ uid: `ul-${id}`, summary, status: "needs_action", description: J({ id, tankId: tank, date: day(n), sortKey: Date.now() - n * 864e5, updated: 1, v: 1, ...d }) });
const txt = (el) => el.textContent.replace(/\s+/g, " ").trim();

(async () => {
  const NOTE = "Back: Rotala, Ludwigia\nJava moss on the wood, Anubias on the rocks\nHornwort (floating, needs trimming every week\nBucephalandra on the trunk, Salvinia emersed";
  const tanks = () => [
    rec("Planted 29", { id: "ta", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [{ name: "Oto Catfish", count: 5, base: { rid: "r-ta-oto", names: ["Otocinclus"] } }, { name: "Kuhli Loach", count: 4 }], plants2: [{ id: "p1", name: "Rotala", cells: ["bl"], tags: [], note: "tied to driftwood with cotton thread" }], plants: "Old: Rotala, Stray Thing", notes: "CO2 at 1 bubble per second", lights: "Fluval Plant 3.0", equipment: "Canister FX4" }),
    rec("Hospital Tank", { id: "tb", name: "Hospital Tank", group: "Fish", livestock: [{ name: "Betta", count: 1 }], plants: "Rotala, Süßwassertang" }),
    rec("Notes Tank", { id: "tc", name: "Notes Tank", group: "Fish", livestock: [], plants: NOTE }),
  ];
  const logs = () => [
    log("l1", "ta", 5, { type: "expense", what: "Fluval 207 Filter", price: 89.99, cat: "Equipment" }, `${day(5)} · General · Expense · Fluval 207 Filter · $89.99`),
    log("l2", "ta", 4, { type: "sale", what: "Kuhli Loach", count: 2, price: 10, buyer: "Club" }, `${day(4)} · QT 10 · Sale · Kuhli Loach · 2 · $10`),
    log("l3", "ta", 3, { type: "loss", what: "Otocinclus", rid: "r-ta-oto", count: 1, note: "Moved to Planted 29", move: "out", moveTank: "tb" }, `${day(3)} · QT 10 · Loss · Otocinclus · 1`),
    log("l4", "tb", 2, { type: "wc", pct: 30 }, `${day(2)} · Hospital Tank · Water Change · 30%`),
  ];
  const find = (h, q) => { h.$("searchbtn").click(); return tick().then(() => { h.set("sq", q); return h.$("sres").textContent.replace(/\s+/g, " ").trim(); }); };

  // ---- Search: what is on the screen can be searched ----
  {
    const h = await boot({ tanks: tanks(), log: logs() });
    h.$("searchbtn").click(); await tick();
    const q = (w) => { h.set("sq", w); return txt(h.$("sres")); };
    assert.ok(q("purchase").includes("Fluval 207 Filter"), "'purchase' finds the Purchase line");
    assert.ok(q("club").includes("Kuhli Loach"), "the buyer");
    const pd = h.w.ARC.pretty(day(5)).replace(/^\w+, /, "");
    assert.ok(q(pd.toLowerCase()).includes("Fluval 207 Filter"), "the pretty date as drawn: " + pd);
    assert.ok(q("planted fluval").includes("Fluval"), "the entry's tank name is today's name");
    assert.ok(q("oto catfish").includes("Oto Catfish"), "the current animal name");
    assert.ok(/Moved Out/.test(q("oto catfish moved")), "…also finds the animal's old entries (stored under the old name)");
    assert.ok(/Oto Catfish/.test(q("otocinclus")), "an old animal name finds the row");
    // plurals both ways, "wc", ß
    assert.ok(q("kuhli loaches").includes("Kuhli Loach"), "loaches → loach");
    assert.ok(q("loach").includes("Kuhli Loach"));
    assert.ok(q("bettas").includes("Betta"), "plural");
    assert.ok(/Water Change/.test(q("wc")), "'wc' finds Water Change");
    assert.ok(q("susswassertang").includes("Süßwassertang"), "ß folds to ss: " + q("susswassertang"));
    assert.ok(q("zzzz qqqq").includes("No Matches") && q("zzzz qqqq").includes("Try Fewer Words"), "hint under No Matches");
    // notes
    let t = q("co2"); assert.ok(t.includes("Planted 29") && t.includes("Matched In Notes"), "tank notes: " + t);
    assert.ok(q("fluval plant").includes("Matched In Notes"), "Lights");
    assert.ok(q("fx4").includes("Matched In Notes"), "Equipment notes");
    t = q("cotton"); assert.ok(t.includes("Planted 29") && t.includes("Matched In Notes"), "plant notes: " + t);
    // plants from an unreviewed note
    t = q("ludwigia"); assert.ok(t.includes("Notes Tank") && t.includes("From Your Notes"), "plant from an unreviewed note: " + t);
    // the Tanks row of a name hit carries no "Matched In Notes"
    assert.ok(!q("hospital").includes("Matched In Notes"));
    // an animal result opens its tank with the row marked
    h.set("sq", "oto catfish");
    h.R.querySelector("#sres [data-srow]").click(); await tick();
    assert.ok(h.R.querySelector(".hirow") && h.R.querySelector(".hirow").textContent.includes("Oto Catfish"), "the animal's row is highlighted");
    h.card.remove();
  }

  // ---- a tank entry opened from Search has Delete (tap twice); wording of the delete button and its spoken label ----
  {
    const h = await boot({ tanks: tanks(), log: logs() });
    h.$("searchbtn").click(); await tick(); h.set("sq", "fluval");
    h.R.querySelector("#sres [data-sle]").click(); await tick();
    assert.ok(h.R.querySelector(".logedit"), "editor open");
    let del = () => h.R.querySelector(".logedit [data-del]");
    assert.ok(del(), "Delete is in the editor");
    assert.ok(/Purchase/.test(del().getAttribute("aria-label")) && !/Expense/.test(del().getAttribute("aria-label")) && !del().getAttribute("aria-label").includes(day(5)), "spoken label: " + del().getAttribute("aria-label"));
    del().click(); await tick();
    assert.strictEqual(del().textContent, "Tap Again To Delete");
    assert.ok(del().getAttribute("aria-label").startsWith("Tap Again To Delete"), "spoken label follows");
    del().click(); await tick(80);
    assert.ok(/Deleted/.test(h.last()), h.last());
    assert.ok(!h.st.lists.log.some((x) => x.uid === "ul-l1"), "entry deleted");
    h.card.remove();
  }

  // ---- the Move note in Title Case (display only) ----
  {
    const h = await boot({ tanks: tanks(), log: logs() });
    await h.open("Planted 29");
    assert.ok(txt(h.$("ov")).includes("Moved To Planted 29") && !txt(h.$("ov")).includes("Moved to Planted 29"), "Recent shows Moved To");
    assert.ok(h.st.lists.log.find((x) => x.uid === "ul-l3").description.includes("Moved to Planted 29"), "the stored note is unchanged");
    h.card.remove();
  }

  // ---- Edit Tank: Old Plants Note is shown only once there's a plant list, editable and clearable; popup hides it ----
  {
    const h = await boot({ tanks: tanks(), log: [] });
    await h.open("Planted 29");
    assert.ok(!/Plants Note/.test(txt(h.$("ov"))) && !txt(h.$("ov")).includes("Stray Thing"), "the old note isn't in the popup");
    h.$("editbtn").click(); await tick();
    assert.ok(h.$("ed_plants") && h.$("ed_plants").value.includes("Stray Thing"), "Old Plants Note in More Notes");
    assert.ok(/Old Plants Note/.test(txt(h.R.querySelector(".morenotes"))));
    h.set("ed_plants", "");
    h.$("edsave").click(); await tick(100);
    assert.ok(/Saved/.test(h.last()), h.last());
    assert.ok(!h.tankByName("Planted 29").plants, "cleared");
    await h.open("Planted 29"); h.$("editbtn").click(); await tick();
    assert.ok(!h.$("ed_plants"), "no Old Plants Note box once it is empty");
    h.card.remove();
  }

  // ---- the note reader and the review; Save keeps the reviewed list ----
  {
    const h = await boot({ tanks: tanks(), log: [] });
    await h.open("Notes Tank"); h.$("editbtn").click(); await tick();
    const rv = txt(h.R.querySelector(".plreview"));
    assert.ok(rv.includes("Tap Use These, Then Change Any Of Them"), rv);
    assert.ok(rv.includes("Back Left, Back Center, Back Right"), "where, in words");
    assert.ok(!/Needs Trimming|\bneeds trimming every week\b(?!.*Hornwort)/.test(rv.replace(/Hornwort.*$/, "")), "no plant from inside an unclosed (");
    h.$("edsave").click(); await tick(100);
    assert.ok(/Saved/.test(h.last()), h.last());
    const t = h.tankByName("Notes Tank"), by = Object.fromEntries(t.plants2.map((p) => [p.name, p]));
    assert.ok(Array.isArray(t.plants2) && t.plants2.length, "Save saved the reviewed list: " + J(t.plants2));
    assert.deepStrictEqual(Object.keys(by).sort(), ["Anubias", "Bucephalandra", "Hornwort", "Java Moss", "Ludwigia", "Rotala", "Salvinia"], J(Object.keys(by)));
    assert.deepStrictEqual(by["Java Moss"].tags, ["wood"], "on the wood → On Wood, out of the name");
    assert.deepStrictEqual(by["Anubias"].tags, ["rock"], "on the rocks → On Rock");
    assert.deepStrictEqual(by["Bucephalandra"].tags, ["wood"], "on the trunk → On Wood only");
    assert.deepStrictEqual(by["Salvinia"].tags, ["emersed"], "Emersed from the word");
    assert.ok(by["Hornwort"].note && by["Hornwort"].note.includes("needs trimming"), "the unclosed ( goes to the note");
    h.card.remove();
  }

  // ---- no photo button on a plant that isn't saved yet ----
  {
    const h = await boot({ tanks: tanks(), log: [] });
    await h.open("Planted 29"); h.$("editbtn").click(); await tick();
    h.$("pl_add").click(); await tick();
    h.set("pl_name", "New Plant");
    assert.ok(!h.R.querySelector(".pled .phbtn"), "no 📷 for an unsaved plant");
    assert.ok(txt(h.R.querySelector(".pled")).includes("Save To Add Photos"));
    h.$("pl_done").click(); await tick();
    h.R.querySelector('[data-plopen="p1"]').click(); await tick();
    assert.ok(h.R.querySelector(".pled .phbtn"), "a saved plant keeps its 📷");
    h.card.remove();
  }

  // ---- Title Case ----
  {
    const h = await boot({ tanks: tanks(), log: [] });
    h.$("exportopen") && h.$("exportopen").click(); await tick();
    const ex = txt(h.$("ov"));
    assert.ok(ex.includes("One Year, For Taxes") && ex.includes("Tanks, Log, Supplies And Photos (Backup File)"), ex);
    h.card.remove();
  }

  // ---- the welcome screen offers a restore; Back closes a plant's history first; photos all already here ----
  {
    const files = {}, rec2 = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
    const mk = async (withTank) => {
      const f = {};
      f["fishroom/tanks.json"] = J(withTank ? [rec2("Blue", { id: "bd", name: "Blue", group: "Fish", wcDays: 7, livestock: [], plants2: [{ id: "p1", name: "Rotala", cells: ["bl"], tags: [] }], updated: 1, v: 1 })] : []);
      for (const n of ["log", "supplies", "deleted"]) f[`fishroom/${n}.json`] = "[]";
      const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
      const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
      const w = dom.window; w.fetch = async () => { throw new Error("no build.json"); };
      w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
      const listeners = {};
      w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in f)) throw new Error("File does not exist"); return { data: f[p] }; }, async writeFile({ path: p, data }) { f[p] = data; return { uri: p }; } }, Share: {}, Browser: { async open() {}, async close() {} }, App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {} }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
      w.ARC_DEVICE_DATES = true;
      for (const x of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(x));
      await tick(120);
      return { w, listeners, $: (id) => w.document.getElementById(id), card: w.document.querySelector("fish-room-card") };
    };
    // welcome
    let a = await mk(false);
    const R = () => a.card.shadowRoot, shown = (id) => !a.$(id).classList.contains("hidden");
    assert.ok(R().getElementById("restorebtn"), "welcome has the restore button");
    assert.strictEqual(R().getElementById("restorebtn").textContent, "Have A Backup? Restore It"); // (the guided welcome, test300)
    R().getElementById("restorebtn").click(); await tick();
    assert.ok(shown("dataview") && !shown("cardview"), "opened Backup & Phone Data");
    // photos already there
    a.w.ARC.photos.available = () => true; a.w.ARC.photos.restore = async () => 0;
    const doc = { format: "fish-room-backup", version: 1, lists: { tanks: [rec2("Blue", { id: "bd", name: "Blue", group: "Fish", updated: 1, v: 1 })], log: [], supplies: [] }, photos: [1, 2, 3].map((n) => ({ key: "tank:bd", at: n, data: "data:image/jpeg;base64,/9j/AAAA" })) };
    a.$("pasteopen").click(); a.$("pastetext").value = J(doc); a.$("pastego").click(); await tick();
    a.$("pgo").click(); await tick(300);
    assert.ok(/No New Photos \(All 3 Already Here\)/.test(a.$("msg").textContent), a.$("msg").textContent);
    assert.ok(!/0 photos restored/.test(a.$("msg").textContent));
    // Back with a plant's history open
    a = await mk(true);
    R().querySelector(".tile[data-open]").click(); await tick();
    R().querySelector("[data-plhist]").click(); await tick();
    assert.ok(R().getElementById("plhistclose"), "history open");
    a.listeners.backButton(); await tick();
    assert.ok(!R().getElementById("plhistclose") && R().getElementById("ov"), "Back closed the history only");
    a.listeners.backButton(); await tick();
    assert.ok(!R().getElementById("ov"), "the next Back closes the popup");
  }
  console.log("test92 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
