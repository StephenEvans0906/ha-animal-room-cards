// wall-frame-card hide_bar: Home Assistant's top bar is away while the page is open, back after holding the clock, and back on other pages. Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window, tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  const later = new Map(), real = w.setTimeout.bind(w), clear = w.clearTimeout.bind(w); let id = 1e6;
  w.setTimeout = (f, ms = 0) => { if (ms < 2000) return real(f, ms); later.set(++id, [f, ms]); return id; };
  w.clearTimeout = (n) => { if (!later.delete(n)) clear(n); };
  const run = (ms) => { for (const [k, [f, m]] of [...later]) if (m === ms) { later.delete(k); f(); } };
  w.eval(`customElements.define("fake-card", class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = '<div class="clk">7:00</div><p>x</p>'; } setConfig() {} set hass(h) {} })`);
  const hass = { dockedSidebar: "always_hidden", callWS: async () => ({ views: [{ cards: [{ type: "custom:fake-card" }] }] }) };
  // Home Assistant's page: hui-root > (shadow) .header and the view, the card inside another shadow root
  const page = (cfg, bar = true) => {
    const root = w.document.createElement("hui-root"), sr = root.attachShadow({ mode: "open" });
    sr.innerHTML = `${bar ? '<div class="header">Bar</div>' : ""}<div id="view"></div>`;
    const view = w.document.createElement("fake-view"); view.attachShadow({ mode: "open" }); sr.querySelector("#view").append(view); w.document.body.append(root);
    const c = w.document.createElement("wall-frame-card"); c.setConfig({ from: "den-wall", ...cfg }); c.hass = hass; view.shadowRoot.append(c);
    return { root, c, view, hidden: () => { const h = sr.querySelector(".header"); return [h && h.style.display === "none", root.style.getPropertyValue("--header-height")]; } };
  };
  const ON = [false, ""], OFF = [true, "0px"], plain = page({}); await tick(); assert.deepStrictEqual(plain.hidden(), ON, "only when asked"); plain.root.remove();
  let sizes = 0; w.addEventListener("resize", () => sizes++);
  const p = page({ hide_bar: true }); await tick(); assert.deepStrictEqual(p.hidden(), OFF); assert.strictEqual(sizes, 1);
  const inner = p.c.firstElementChild.shadowRoot, fire = (el, n) => el.dispatchEvent(new w.Event(n, { bubbles: true, composed: true })), clk = inner.querySelector(".clk");
  for (let i = 0; i < 8; i++) { fire(clk, "pointerdown"); fire(clk, "pointerup"); } run(2000); assert.deepStrictEqual(p.hidden(), OFF, "quick taps do nothing");
  fire(inner.querySelector("p"), "pointerdown"); run(2000); assert.deepStrictEqual(p.hidden(), OFF, "holding something else does nothing");
  fire(clk, "pointerdown"); run(2000); assert.deepStrictEqual(p.hidden(), ON, "holding the clock"); run(120000); assert.deepStrictEqual(p.hidden(), OFF, "away again after 2 minutes");
  p.c.remove(); assert.deepStrictEqual(p.hidden(), ON, "another page has its bar"); p.view.shadowRoot.append(p.c); assert.deepStrictEqual(p.hidden(), OFF);
  const odd = page({ hide_bar: true }, false); await tick(); assert.strictEqual(odd.c.firstElementChild.localName, "fake-card", "no bar found: the page still works");
  const bare = w.document.createElement("wall-frame-card"); bare.setConfig({ from: "x", hide_bar: true }); bare.hass = hass; w.document.body.append(bare); await tick(); assert.strictEqual(bare.firstElementChild.localName, "fake-card");
  console.log("test1611 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
