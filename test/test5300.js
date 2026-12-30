// Care based on close relatives (test5300, Siphon): a guide entry with `est: true` (its care was copied from its genus,
// data/species-staging) shows one line at the top of its care card, "⚠️ Care Based On Close Relatives, Check Before
// Buying", with that aria-label, on the dashboard card and in the app; the app's guide list marks it "Estimated". An entry
// without `est` and a keeper's own species show neither. The line wraps (no nowrap), so it reads at 320px and 200% text.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const sb = require("./species-boot.js");
const ab = require("./app-boot.js");
const LINE = "Care Based On Close Relatives, Check Before Buying";
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const EST = { id: "test-est-goby", n: "Test Estimated Goby", sci: "Testogobius estimatus", g: "Goby", w: "salt", syn: [], t: [72, 78], ph: [8.1, 8.4], gh: null, kh: null, sg: [1.02, 1.025], sz: 2, tank: 20, temp: "peaceful", school: 0, diet: "Carnivore", care: "Moderate", nip: false, lf: false, pred: false, tiny: false, note: "A made-up goby for this test, with care copied from its genus.", unc: ["t", "ph", "sg", "tank", "temp", "diet", "care"], est: true, src: [], checked: "2026-12" };
const until = async (tick, f, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) return false; await tick(25); } return true; };
(async () => {
  // the staged saltwater file marks the genus-copied entries (no LiveAquaria page) and only those
  const staged = JSON.parse(read("data/species-staging/siphon-salt.json"));
  const est = staged.filter((e) => e.est);
  assert.ok(est.length > 0 && est.every((e) => !(e.src || []).some((s) => s.startsWith("la:")) && (e.unc || []).includes("tank")), "est entries have no LiveAquaria page and copied care");
  assert.ok(staged.filter((e) => !e.est).every((e) => (e.src || []).some((s) => s.startsWith("la:"))), "every other staged entry has its own LiveAquaria page");

  // 1. the dashboard card's care card
  {
    const h = await sb.boot({});
    const S = h.w.SpeciesData;
    S.load(h.w.SPECIES_DATA.concat([EST]));
    const html = h.card._spCardHtml(S.byId("test-est-goby"));
    const box = h.w.document.createElement("div"); box.innerHTML = html;
    const ln = box.querySelector(".spest");
    assert.ok(ln, "the line is on the care card");
    assert.strictEqual(ln.getAttribute("aria-label"), LINE);
    assert.strictEqual(ln.textContent.trim(), "⚠️ " + LINE);
    assert.ok(box.querySelector(".plhh").nextElementSibling === ln, "right under the name, above the note");
    assert.ok(ln.textContent.replace("⚠️ ", "").split(" ").every((w) => /^[A-Z]/.test(w)), "Title Case");
    assert.ok(!/class="spest"/.test(h.card._spCardHtml(S.byId("neon-tetra"))), "a checked entry has no line");
    assert.ok(!/class="spest"/.test(h.card._spCardHtml({ ...EST, own: true })), "your own species has no line");
    assert.ok(/ · Estimated</.test(h.card._spOwnTag("test-est-goby")) && h.card._spOwnTag("neon-tetra") === "", "the species picker marks it Estimated");
    const css = ln.getAttribute("style") || "";
    assert.ok(/overflow-wrap: anywhere/.test(css) && !/nowrap|ellipsis|(^|;) *(max-)?height:/.test(css), "the line wraps at any width or text size: " + css);
  }
  // 2. the app: the guide list says Estimated, the entry's page shows the line
  {
    const h = await ab.boot({ extra: ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js"] });
    const S = h.w.SpeciesData;
    S.load(h.w.SPECIES_DATA.concat([EST]));
    const R = h.card().shadowRoot;
    h.w.ARC.GUIDE.open(h.card(), ""); await h.tick(40);
    const q = R.getElementById("sgdq"); assert.ok(q, "the guide's search");
    q.value = "Test Estimated Goby"; q.dispatchEvent(new h.w.Event("input", { bubbles: true }));
    assert.ok(await until(h.tick, () => /Test Estimated Goby/.test(R.getElementById("sgdres").textContent)), "found");
    const row = [...R.getElementById("sgdres").querySelectorAll("button")].find((b) => /Test Estimated Goby/.test(b.textContent));
    assert.ok(row && /Estimated/.test(row.textContent), "the result says Estimated: " + (row && row.textContent));
    q.value = "Neon Tetra"; q.dispatchEvent(new h.w.Event("input", { bubbles: true }));
    assert.ok(await until(h.tick, () => /Neon Tetra/.test(R.getElementById("sgdres").textContent)));
    assert.ok(!/Estimated/.test(R.getElementById("sgdres").textContent), "checked entries aren't marked");
    h.w.ARC.GUIDE.push(h.card(), "sp:test-est-goby"); await h.tick(40);
    const ln = R.querySelector(".spest");
    assert.ok(ln && ln.getAttribute("aria-label") === LINE && ln.textContent.includes(LINE), "the line is on the entry's page");
    h.w.ARC.GUIDE.push(h.card(), "sp:neon-tetra"); await h.tick(40);
    assert.ok(!R.querySelector(".spest"), "not on a checked entry");
  }
  console.log("test5300: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
