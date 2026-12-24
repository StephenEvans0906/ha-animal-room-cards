// Reptile / Isopod follow-ups (test760): empty states (no animals, no colonies, no feeder sizes), the Ask box placeholder
// in Title Case, and the Hidden note naming sections as people read them ("Feeding", "Money", "Colonies"), as a sentence.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const rig = require("./reptile-rig");
const J = JSON.stringify;
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const sq = (t) => String(t || "").replace(/\s+/g, " ").trim();
const settings = (hide) => [{ uid: "ps", summary: "Page Settings", status: "needs_action", description: J({ current: { hide } }) }];

const isoMount = (lists, config = {}) => {
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
  w.eval(read("cards/shared.js")); w.eval(read("app/www/isopodlogic.js")); w.eval(read("cards/isopod-room-card.js"));
  const data = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_notes": [], "todo.isopod_supplies": [], ...lists };
  const c = w.document.createElement("isopod-room-card"); c.setConfig(config); w.document.body.appendChild(c);
  c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
  return c;
};

(async () => {
  // ---- Reptiles: nothing at all ----
  {
    const r = rig.make({});
    await r.tick(40);
    const t = r.text();
    assert.ok(t.includes("No Animals Yet"), "header says there are no animals, not 'Nobody Due To Feed'");
    assert.ok(!t.includes("Nobody Due To Feed"), "no feeding line without animals");
    assert.ok(t.includes("No Animals Yet. Tap ➕ Animal to add one."), "empty animals section says how to start");
    assert.ok(t.includes("No Feeder Sizes Yet."), "empty freezer section says so");
    assert.strictEqual(r.$("asktext").getAttribute("placeholder"), "Log Or Ask Anything…", "Ask box placeholder in Title Case, like the isopod page");
    await r.click("fzopen", 30);
    assert.ok(r.modal().includes("No Feeder Sizes Yet."), "Freezer popup explains the empty list");
    assert.ok(!r.$("fzitem") && !r.$("fzbuy") && !r.$("fzcount"), "no empty item picker or Bought / Recount buttons");
    await r.click("close", 20);
  }
  // ---- Reptiles: archived only, and hidden sections ----
  {
    const r = rig.make({
      "todo.reptiles": [{ uid: "a1", summary: "Old Gus", description: { id: "gus", species: "Leopard Gecko", archived: true } }],
      "todo.reptile_freezer": [{ uid: "f1", summary: "Small Rat", description: { id: "smallrat", name: "Small Rat", source: "shop" } }],
      "todo.reptile_briefing": settings(["feedlist", "spending", "archived"]),
    });
    await r.tick(40);
    const t = r.text();
    assert.ok(t.includes("No Active Animals. Tap ➕ Animal to add one."), "archived-only says no active animals");
    assert.ok(t.includes("Hidden: Money, Archived. Ask the box to show them."), `hidden note uses names and a sentence: ${t.slice(t.indexOf("Hidden"), t.indexOf("Hidden") + 70)}`);
    assert.ok(!/Hidden: [a-z]/.test(t) && !t.includes("spending"), "no raw section keys");
    await r.click("fzopen", 30);
    assert.ok(r.$("fzitem") && r.$("fzbuy"), "with a feeder size the Freezer form is there");
  }
  // ---- Isopods ----
  {
    const c = isoMount({});
    await tick();
    const t = sq(c.shadowRoot.querySelector("ha-card").textContent);
    assert.ok(t.includes("No Colonies Yet. Tap 🌱 Species to add one."), "empty grove says how to start");
    const c2 = isoMount({ "todo.isopods": [{ uid: "b1", summary: "Dairy Cow", status: "completed", description: J({ archived: true }) }], "todo.isopod_notes": settings(["money", "bins"]) });
    await tick();
    const t2 = sq(c2.shadowRoot.querySelector("ha-card").textContent);
    assert.ok(t2.includes("Hidden: Colonies, Money. Ask the box to show them."), `isopod hidden note: ${t2.slice(t2.indexOf("Hidden"), t2.indexOf("Hidden") + 60)}`);
    // no Ask box (the phone app): the note doesn't point at it
    const c3 = isoMount({ "todo.isopod_notes": settings(["money"]) }, { ask: false });
    await tick();
    const t3 = sq(c3.shadowRoot.querySelector("ha-card").textContent);
    assert.ok(t3.includes("Hidden: Money.") && !t3.includes("Ask the box"), "without the Ask box the note doesn't mention it");
  }
  console.log("test760 ok");
})().catch((e) => { console.error(e); process.exit(1); });
