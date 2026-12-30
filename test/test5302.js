// Care based on close relatives (test5302, Leaflitter): a guide entry with `est: true` (its care was copied from a
// congener, data/species-staging/leaflitter.json) shows one line near the top of its page and of a linked colony's
// Species Guide block, "⚠️ Care Based On Close Relatives, Check Before Buying", with that aria-label; the guide's list
// marks it "Estimated". Morphs and springtails with their own care, and checked entries, show neither. The line wraps.
const fs = require("fs"), path = require("path");
const { boot, check, done, read } = require("./iso-boot.js");
const LINE = "Care Based On Close Relatives, Check Before Buying";
const staged = JSON.parse(read("data/species-staging/leaflitter.json"));
(async () => {
  check(staged.filter((e) => e.est).length === staged.filter((e) => /genus-level/.test(e.approx || "")).length && staged.some((e) => e.est), "the genus-level species are marked, and only they");
  check(staged.filter((e) => e.of || /springtail/.test(e.id)).every((e) => !e.est), "morphs and springtails keep their own care");
  const E = staged.find((e) => e.id === "armadillidium-album");
  const a = await boot({ setup: (w) => { Object.defineProperty(w, "ISOPOD_GUIDE_DATA", { configurable: true, set(v) { Object.defineProperty(w, "ISOPOD_GUIDE_DATA", { value: v.concat([E]), writable: true, configurable: true }); }, get() { return undefined; } }); } });
  const G = a.w.ARC.ISOGUIDE;
  check(G.byId("armadillidium-album") && G.byId("armadillidium-album").est === true, "the staged entry is in the guide");
  await a.tab("more"); await a.click("#guideopen", 80);
  a.type("#gq", "Armadillidium album"); await a.tick(40);
  const row = a.$('#glist [data-gid="armadillidium-album"]');
  check(row && /Estimated/.test(row.textContent), "the list says Estimated: " + (row && row.textContent));
  a.type("#gq", "porcellio scaber"); await a.tick(40);
  const sc = a.$('#glist [data-gid="porcellio-scaber"]');
  check(sc && !/Estimated/.test(sc.textContent), "a checked entry isn't marked");
  a.type("#gq", "Armadillidium album"); await a.tick(40);
  await a.click('#glist [data-gid="armadillidium-album"]', 80);
  let ln = a.$(".modal .estline");
  check(ln && ln.getAttribute("aria-label") === LINE && ln.textContent.trim() === "⚠️ " + LINE, "the line is on the entry's page");
  check(ln && ln.previousElementSibling && ln.previousElementSibling.classList.contains("gsci") && (ln.compareDocumentPosition(a.$(".modal .care")) & a.w.Node.DOCUMENT_POSITION_FOLLOWING), "under the scientific name, above the care rows");
  await a.click("#gback", 60);
  a.type("#gq", "porcellio scaber"); await a.tick(40);
  await a.click('#glist [data-gid="porcellio-scaber"]', 80);
  check(!a.$(".modal .estline"), "a checked entry has no line");
  // a colony linked to it: the line in its Species Guide block
  await a.click("#gback", 60);
  a.type("#gq", "Armadillidium album"); await a.tick(40);
  await a.click('#glist [data-gid="armadillidium-album"]', 80);
  await a.click("#gaddsp", 120);
  if (a.$("#addgo")) { if (a.$("#newcount")) a.type("#newcount", "10"); await a.click("#addgo", 300); }
  const bin = a.bins().find((x) => x.d.guide === "armadillidium-album");
  check(bin, "a colony linked to it was added: " + a.toast());
  if (bin) {
    await a.tab("colonies"); await a.tick(60);
    const open = a.$$("[data-open]").find((b) => b.textContent.includes(bin.name)) || a.$$("button").find((b) => b.textContent.includes(bin.name));
    if (open) await a.click(open, 120);
    ln = a.$(".estline");
    check(a.$("#gunlink") && !a.$("#gq") && ln && ln.getAttribute("aria-label") === LINE, "the colony's Species Guide block shows the line");
  }
  const css = read("apps/isopod/src/isoguide.js").match(/\.estline\{[^}]*\}/);
  check(css && /overflow-wrap:anywhere/.test(css[0]) && !/nowrap|ellipsis|[{;](max-)?height:/.test(css[0]), "the line wraps at any width or text size");
  done("test5302");
})().catch((e) => { console.error(e); process.exit(1); });
