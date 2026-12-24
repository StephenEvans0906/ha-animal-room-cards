// Card size (test892): the chunk loader (build/lazy.js) on its own, and the card where there is no loader (the Siphon app
// and the tests that load card files one by one). Finds the folder the bundle came from (commit-pinned jsDelivr URL with a
// query, HA's /local/ path), one fetch however many ask, a part's needs first, a failed fetch tried again on the next tap
// but not by the card drawing itself for a minute.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const lazy = read("build/lazy.js");
const PIN = "https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@0123456789abcdef0123456789abcdef01234567/dist/";
const win = (html = "") => new JSDOM(`<!doctype html><head>${html}</head><body></body>`, { runScripts: "outside-only", url: "https://ha.local:8123/lovelace/0" }).window;
const tick = () => new Promise((r) => setTimeout(r, 0));
(async () => {
  // 1. where the chunks come from
  {
    const w = win(); Object.defineProperty(w.document, "currentScript", { get: () => ({ src: `${PIN}ha-animal-room-cards.js?v=12` }) });
    w.eval(lazy); assert.strictEqual(w.ARC.chunk.base, PIN, "currentScript: the pinned folder");
  }
  {
    const w = win('<script src="/local/cards/ha-animal-room-cards.js?hacstag=1"></script>'); w.eval(lazy);
    assert.strictEqual(w.ARC.chunk.base, "https://ha.local:8123/local/cards/", "the script tag (a module script has no currentScript)");
  }
  {
    // a module script: the folder is read from a stack trace (Chrome's and Safari's formats)
    const FILE = new RegExp(lazy.match(/const FILE = \/(.*)\/;/)[1]);
    assert.strictEqual(FILE.exec(`Error: where\n    at ${PIN}ha-animal-room-cards.js?v=3:12:40`)[1], PIN, "Chrome stack");
    assert.strictEqual(FILE.exec(`findBase@${PIN}ha-animal-room-cards.js:12:40\nglobal code@${PIN}ha-animal-room-cards.js:12:2`)[1], PIN, "Safari stack");
    assert.strictEqual(FILE.exec(`at ${PIN}ha-animal-room-cards.guide.js:1:1`), null, "a chunk's own URL is not the bundle");
  }
  {
    const w = win(); w.eval(lazy); w.eval(lazy); assert.strictEqual(typeof w.ARC.chunk, "function", "loaded twice: one loader");
    assert.strictEqual(w.ARC.chunk("nope"), null, "an unknown part: nothing to fetch");
    assert.ok(w.ARC.chunk.has("guide") && w.ARC.chunk.has("share") && w.ARC.chunk.has("journal") && w.ARC.chunk.has("calc") && !w.ARC.chunk.has("nope"));
  }
  // 2. fetching: a fake network that answers each <script> added to <head>
  {
    const w = win(); Object.defineProperty(w.document, "currentScript", { get: () => ({ src: `${PIN}ha-animal-room-cards.js` }) });
    w.eval(lazy);
    const C = w.ARC.chunk, asked = []; let online = false;
    const SRC = { share: read("cards/share-card.js"), journal: read("cards/journal.js"), calc: read("cards/calculators.js") };
    const realAppend = w.document.head.appendChild.bind(w.document.head);
    w.document.head.appendChild = (el) => {
      realAppend(el); asked.push(el.src);
      setTimeout(() => { const n = el.src.slice(PIN.length).split(".")[1]; if (online) { w.eval(SRC[n]); el.onload && el.onload(); } else if (el.onerror) el.onerror(); }, 5);
      return el;
    };
    // offline: a tap fails (and says so to the card), the card's own drawing doesn't retry for a minute, the next tap does
    const p1 = C("calc"), p2 = C("calc");
    assert.ok(p1.fresh && !p2.fresh, "one fetch: the first asker started it");
    const r = await Promise.allSettled([p1, p2]);
    assert.deepStrictEqual(r.map((x) => x.status), ["rejected", "rejected"], "both hear it failed");
    assert.deepStrictEqual(asked, [`${PIN}ha-animal-room-cards.calc.js`], "fetched once, from the pinned folder");
    assert.strictEqual(w.document.head.querySelectorAll("script").length, 0, "the script tag is removed");
    assert.strictEqual(C("calc", true), null, "the card drawing itself: no retry for a minute");
    online = true;
    await C("calc"); assert.ok(w.ARC.CALC && typeof w.ARC.CALC.roundDose === "function", "a tap tries again and it works");
    assert.strictEqual(asked.length, 2);
    await C("calc"); assert.strictEqual(asked.length, 2, "loaded: not fetched again");
    // Tank Journal needs Share Tank (the card's journal data uses its facts): fetched first
    await C("journal");
    assert.deepStrictEqual(asked.slice(2), [`${PIN}ha-animal-room-cards.share.js`, `${PIN}ha-animal-room-cards.journal.js`], "share, then journal");
    assert.ok(w.ARC.shareCard && w.ARC.journal);
    // a file that loads but doesn't set up its part (a wrong file): a failure, not a half-ready card
    const w2 = win(); Object.defineProperty(w2.document, "currentScript", { get: () => ({ src: `${PIN}ha-animal-room-cards.js` }) }); w2.eval(lazy);
    const ap = w2.document.head.appendChild.bind(w2.document.head);
    w2.document.head.appendChild = (el) => { ap(el); setTimeout(() => el.onload && el.onload(), 5); return el; };
    await assert.rejects(w2.ARC.chunk("share"), /not ready/, "loaded but not ready: rejected");
  }
  // 3. no loader (the Siphon app, and tests that load the card files): everything is already there and nothing is fetched
  {
    const w = win(); w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    for (const f of ["cards/shared.js", "cards/share-card.js", "cards/calculators.js", "cards/journal.js", "cards/animal-room-cards.js", "app/www/species-data.js", "app/www/species.js", "app/www/plant-data.js", "app/www/plants.js"]) w.eval(read(f));
    assert.strictEqual(w.ARC.chunk, undefined, "no loader");
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card" });
    assert.ok(c._shareOn() && c._jnOn() && c._calcOn(), "Share Tank, Tank Journal and Calculators on");
    assert.strictEqual(await c._need("share", "Share Tank"), true, "nothing to fetch");
    assert.strictEqual(c.speciesSearch("neon tetra")[0].id, "neon-tetra", "the guide at once");
    // card files without the guide (the app's order test in test336): no loader, so no fetch and no toast
    const w2 = win(); w2.customElements.define("ha-card", class extends w2.HTMLElement {});
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w2.eval(read(f));
    const toasts = []; w2.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
    const c2 = w2.document.createElement("fish-room-card"); c2.setConfig({}); w2.document.body.append(c2);
    assert.strictEqual(c2.speciesSearch("neon tetra").length, 0); await tick();
    assert.deepStrictEqual(toasts, [], "no toast"); assert.ok(!c2._shareOn() && !c2._calcOn(), "parts not there: their buttons stay off, as before");
  }
  console.log("test892 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
