// Hall Log card: fetch request, ordering, filters, full captions, bad data skipped, empty state, overlay.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/private-photos.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/hall-log-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const localSec = (y, m, d, hh, mm) => Math.floor(new Date(y, m - 1, d, hh, mm, 0).getTime() / 1000);

function mountCard(states, callWS, config = {}) {
  const card = w.document.createElement("hall-log-card");
  card.setConfig(config);
  w.document.body.appendChild(card);
  card.hass = { states, callWS: (m) => (m.type === "auth/sign_path" ? Promise.resolve({ path: m.path + "?authSig=ok" }) : callWS(m)) };
  return card;
}

const LONG = "A very long caption that keeps going and going so nothing should ever be cut off at the end of it <b>x</b> THE END";

async function run() {
  // empty state + request shape
  {
    const calls = [];
    const card = mountCard({ "todo.ksp_hall_log": { state: "0" } }, async (m) => { calls.push(m); return { items: [] }; });
    await tick();
    assert.deepEqual(calls[0], { type: "todo/item/list", entity_id: "todo.ksp_hall_log" });
    assert.ok(txt(card.shadowRoot).includes("No Hall Log Shots Yet"));
    card.remove();
  }
  // entity override
  {
    const calls = [];
    const card = mountCard({}, async (m) => { calls.push(m); return { items: [] }; }, { entity: "todo.other" });
    await tick();
    assert.strictEqual(calls[0].entity_id, "todo.other");
    card.remove();
  }
  // catch mode (Catch Of The Day on the Fish page): own title, no chips, fish badge, own empty text
  {
    const items = [{ summary: "Catch · 9/10", description: J({ t: localSec(2026, 12, 17, 18, 0), kind: "catch", score: 9, cap: "Axolotl peeks out", img: "catch/a.jpg" }) }];
    const card = mountCard({}, async () => ({ items }), { entity: "todo.aquarium_catches", mode: "catch" });
    await tick();
    const sr = card.shadowRoot;
    assert.strictEqual(txt(sr.querySelector(".title")), "Catch Of The Day");
    assert.strictEqual(txt(sr.querySelector(".sub")), "1 Catch");
    assert.strictEqual(sr.querySelectorAll(".chip").length, 0);
    assert.strictEqual(sr.querySelectorAll(".tile").length, 1);
    assert.ok(txt(sr.querySelector(".badge")).includes("🐠"));
    assert.ok(sr.querySelector("img").getAttribute("src").endsWith("/local/cam_look/catch/a.jpg"));
    card.remove();
    const e = mountCard({}, async () => ({ items: [] }), { entity: "todo.aquarium_catches", mode: "catch" });
    await tick();
    assert.ok(txt(e.shadowRoot).includes("No Catches Yet"));
    e.remove();
  }
  // data
  {
    const items = [
      { summary: "Fame · 8/10", description: J({ t: localSec(2026, 12, 15, 9, 5), kind: "fame", score: 8, cam: "Front Yard NW", cap: "Older fame", img: "hall/a.jpg" }) },
      { summary: "Shame · 3/10", description: J({ t: localSec(2026, 12, 16, 16, 40), kind: "shame", score: 3, cam: "Back Patio", cap: LONG, img: "hall/b.jpg" }) },
      { summary: "Fame · 9/10", description: J({ t: localSec(2026, 12, 16, 18, 0), kind: "fame", score: 9, cam: "Garage", cap: "Newest fame", img: "hall/c.jpg" }) },
      { summary: "bad", description: "{not json" },
      { summary: "none", description: "" },
    ];
    let state = "3";
    const states = { "todo.ksp_hall_log": { state } };
    let n = 0;
    const card = mountCard(states, async () => { n++; return { items }; });
    await tick();
    const sr = card.shadowRoot;
    const tiles = () => [...sr.querySelectorAll(".tile")];
    assert.strictEqual(tiles().length, 3, "malformed description skipped");
    assert.ok(txt(sr.querySelector(".sub")).includes("2 Fame · 1 Shame"), txt(sr.querySelector(".sub")));
    assert.deepEqual(tiles().map((t) => txt(t.querySelector(".cap")).slice(0, 8)), ["Newest f", "A very l", "Older fa"], "newest first");
    assert.strictEqual(txt(tiles()[1].querySelector(".cap")), LONG.replace("<b>x</b>", "<b>x</b>"), "full caption shown");
    assert.strictEqual(sr.querySelector(".cap b"), null, "caption escaped");
    assert.ok(txt(tiles()[1]).includes("Back Patio · Wed Dec 16, 4:40 PM"), txt(tiles()[1]));
    assert.ok(txt(tiles()[1]).includes("🗑️ 3/10"));
    assert.ok(txt(tiles()[0]).includes("🏆 9/10"));
    assert.strictEqual(sr.querySelector("img").getAttribute("loading"), "lazy");
    assert.strictEqual(sr.querySelector("img").getAttribute("data-private-path"), "/media/local/cam_look/hall/c.jpg");

    // filters
    sr.querySelector('[data-filter="fame"]').click();
    assert.strictEqual(tiles().length, 2);
    sr.querySelector('[data-filter="shame"]').click();
    assert.strictEqual(tiles().length, 1);
    assert.ok(txt(tiles()[0]).includes("Back Patio"));
    sr.querySelector('[data-filter="all"]').click();
    assert.strictEqual(tiles().length, 3);

    // overlay
    tiles()[0].click();
    assert.ok(sr.querySelector(".overlay"), "overlay opens");
    assert.ok(txt(sr.querySelector(".overlay")).includes("Garage"));
    sr.querySelector(".ov-close").click();
    assert.strictEqual(sr.querySelector(".overlay"), null, "overlay closes");

    // refetch on state change
    card.hass = { states: { "todo.ksp_hall_log": { state: "4" } }, callWS: async () => { n++; return { items }; } };
    await tick();
    assert.strictEqual(n, 2, "refetched on state change");
    card.remove();
  }
  console.log("test62 ok");
}
run().catch((e) => { console.error(e); process.exit(1); });
