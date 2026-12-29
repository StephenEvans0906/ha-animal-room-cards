// The species guide reaches both places: the dashboard bundle (dist) has it before the Fish Room card, and the app's
// page loads species.js from app/www and fetches species-data.js on first use. Loading it twice keeps the first copy.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
(async () => {
  // the dashboard bundle has the rules; the data is its own chunk, fetched on first use (build/lazy.js, test890-test899)
  const dist = read("dist/ha-animal-room-cards.js"), guide = read("dist/ha-animal-room-cards.guide.js");
  assert.ok(dist.includes("root.SpeciesData={") && !dist.includes("window.SPECIES_DATA=["), "bundle has the rules, not the data");
  assert.ok(guide.includes("window.SPECIES_DATA=[") && guide.includes("window.SpeciesData.load(window.SPECIES_DATA)"), "guide chunk has the data and loads it");
  const build = read("build/build.js");
  assert.ok(build.indexOf("app/www/species.js") < build.indexOf("cards/animal-room-cards.js"), "build order");
  // the bundle runs in a browser and the card can search
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    w.eval(dist); w.eval(guide);
    assert.ok(w.SpeciesData && w.SpeciesData.list.length >= 250, "bundle: guide loaded");
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card" });
    assert.strictEqual(c.speciesSearch("neon tetra")[0].id, "neon-tetra", "bundle: card search");
    // a second load (app + bundle on one page) keeps the first
    const first = w.SpeciesData; w.eval(read("app/www/species.js")); assert.strictEqual(w.SpeciesData, first, "loaded twice: first kept");
  }
  // the app page: the rules (species.js) before app.js; the data is fetched on first use from SPECIES_DATA_SRC, not a
  // script tag (test5200)
  const html = read("app/www/index.html");
  const at = (s) => html.indexOf(`<script src="${s}"></script>`);
  assert.ok(at("species.js") > 0 && at("species.js") < at("app.js"), "index.html loads the guide's rules");
  assert.ok(at("species-data.js") < 0 && /window\.SPECIES_DATA_SRC = "species-data\.js"/.test(html), "the data is not loaded at start: fetched on first use");
  assert.ok(fs.existsSync(path.join(__dirname, "../app/www/species-data.js")) && fs.existsSync(path.join(__dirname, "../app/www/species.js")), "files in app/www (packed into the APK)");
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/species-data.js", "app/www/species.js"]) w.eval(read(f)); // the app's order: card first
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card" });
    assert.ok(c.suggestTargets(["neon-tetra"]).ranges.temp, "app order: card reads the guide when needed");
  }
  // the bundle stays a sensible size with the data in it
  assert.ok(Buffer.byteLength(dist) < 2.5e6, `bundle ${Buffer.byteLength(dist)} bytes`);
  console.log("test336 ok");
})().catch((e) => { console.error(e); process.exit(1); });
