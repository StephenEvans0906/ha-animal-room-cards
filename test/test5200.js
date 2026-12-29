// Siphon loads the species guide data on first use (test5200): app/www/index.html has no <script> for species-data.js
// (it sets window.SPECIES_DATA_SRC instead), so the app starts with the guide's rules but no data. The first reader of the
// guide (the card drawing a page, a search, Will It Fit?, the planner) adds the script once (SpeciesData.need); until it
// arrives readers answer from an empty list and pages say the guide is still loading; once it's in, "speciesready" fires,
// the app draws the card again and every species feature works. A failed fetch is retried later, never in a loop.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot } = require("./app-boot.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/planner.js"];
const until = async (h, f, ms = 4000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) return false; await h.tick(25); } return true; };
(async () => {
  // the page: rules at start, data on first use
  const html = read("app/www/index.html");
  assert.ok(!/<script src="species-data\.js">/.test(html), "no script tag for the data");
  assert.ok(/window\.SPECIES_DATA_SRC = "species-data\.js"/.test(html) && html.indexOf('<script src="species.js">') > 0, "the rules load, the data is named for later");

  // 1. start: the app is up without the data
  {
    const h = await boot({ lazySpecies: { delay: 400 }, extra: EXTRA });
    const S = h.w.SpeciesData;
    assert.ok(h.card() && h.card().shadowRoot, "the app started");
    assert.strictEqual(h.w.SPECIES_DATA, undefined, "no data at start");
    assert.strictEqual(S.loaded, false, "the guide is empty at start");
    assert.ok(h.asked.length <= 1, "asked once at most");
    // a reader while it's empty: nothing yet, and the fetch is started (once, however many ask)
    assert.strictEqual(h.card().speciesSearch("neon tetra").length, 0, "nothing yet");
    S.search("betta"); S.byId("neon-tetra"); S.need(); S.need();
    assert.deepStrictEqual(h.asked, ["species-data.js"], "one fetch: " + h.asked);
    // the guide page while it loads says so instead of failing
    h.w.ARC.GUIDE.open(h.card(), ""); await h.tick(20);
    assert.ok(/still loading/.test(h.card().shadowRoot.textContent), "the guide says it's still loading");
    // it arrives: an event, a redraw, and the features work
    let ev = 0, draws = 0; h.w.addEventListener("speciesready", () => ev++);
    const r0 = h.card()._render.bind(h.card()); h.card()._render = (...a) => { draws++; return r0(...a); };
    let readyCb = 0; S.ready(() => readyCb++);
    assert.ok(await until(h, () => S.loaded), "the data arrived");
    await h.tick(60);
    assert.strictEqual(ev, 1, "speciesready fired once"); assert.strictEqual(readyCb, 1, "ready() callback ran"); assert.ok(draws >= 1, "the card was drawn again");
    assert.ok(S.list.length > 900, `the whole guide (${S.list.length})`);
    assert.strictEqual(h.card().speciesSearch("neon tetra")[0].id, "neon-tetra", "search");
    assert.strictEqual(S.match("Jaguar Catfish").id, "jaguar-catfish", "the new entries are there");
    assert.ok(S.fit({ gal: 40, w: "fresh", targets: {} }, [{ name: "Neons", count: 10, sp: "neon-tetra" }], { sp: "black-lancer", count: 1 }), "Will It Fit? works");
    assert.ok(S.mates("harlequin-lancer").good.length > 0, "tankmates work");
    assert.ok(h.card().suggestTargets(["neon-tetra"]).ranges.temp, "suggested targets work");
    assert.ok(!/still loading/.test(h.card().shadowRoot.textContent), "the guide page no longer says it's loading");
    h.w.ARC.GUIDE.push(h.card(), "sp:jaguar-catfish"); await h.tick(40);
    assert.strictEqual(h.card().shadowRoot.getElementById("mtitle").textContent, "Jaguar Catfish", "a new entry's care card opens");
    assert.deepStrictEqual(h.asked, ["species-data.js"], "never fetched again");
    let later = 0; S.ready(() => later++); assert.strictEqual(later, 1, "ready() after it's in runs at once");
    assert.strictEqual(await S.need(), true);
  }
  // 2. a failed fetch: readers keep answering (empty), no loop of retries; a later ask tries again
  {
    const h = await boot({ lazySpecies: { delay: 20, fail: true }, extra: EXTRA });
    const S = h.w.SpeciesData;
    S.search("neon"); await h.tick(200);
    assert.strictEqual(S.loaded, false);
    const n = h.asked.length; assert.ok(n >= 1 && n <= 2, `asked ${n}`);
    for (let i = 0; i < 20; i++) { S.search("neon " + i); h.card()._render(); }
    await h.tick(100);
    assert.strictEqual(h.asked.length, n, "no retry storm while it keeps failing");
    assert.strictEqual(S.need(), null, "too soon to try again");
  }
  // 3. where there is nothing to fetch (the dashboard bundle and the tests load the data first): need() is a no-op
  {
    global.window = global; delete global.SpeciesData; delete global.SPECIES_DATA;
    require(path.join(__dirname, "../app/www/species-data.js")); require(path.join(__dirname, "../app/www/species.js"));
    assert.ok(global.SpeciesData.loaded); assert.strictEqual(await global.SpeciesData.need(), true);
  }
  console.log("test5200 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
