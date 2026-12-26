// D8 Siphon walk: every screen of scripts/phone-sweep-page.js, in jsdom at 360px, as a big keeper (12 tanks) and as a
// beginner (no tanks, then one). Per screen: what is drawn (outline), how many controls and words, screen-reader checks.
//   REPO=<checkout> node siphon-walk.js [keeper|beginner|both]  → out/siphon-<persona>.json, out/siphon-outlines/<persona>-<scene>.txt
const L = require("./lib.js"), SEED = require("./seeds.js"), fs = require("fs"), path = require("path");
const WHO = process.argv[2] || "both";
const LAYERS = "#ov .modal, #sheetov .modal, #sortov .modal, .lsheet, .amenu, .ptlview, .pvov, #prosheet .sheet, #probsheet .sheet, #tips .sheet, #sheetimp .sibox, #sitterov, #awayov, #awayov .awform";
function topLayer(h) {
  const R = h.root(); const l = [...R.querySelectorAll(LAYERS), ...h.d.querySelectorAll(LAYERS)].filter((e) => L.rendered(e) && !e.closest(".hidden"));
  // document-level layers (Pro sheet, Pet Sitter, Away) sit above the card
  const docl = l.filter((e) => !e.getRootNode().host); if (docl.length) return docl[docl.length - 1];
  return l.length ? l[l.length - 1] : null;
}
async function walk(persona, h, names) {
  const res = {}; fs.mkdirSync(path.join(L.OUT, "siphon-outlines"), { recursive: true });
  for (const n of names) {
    const t0 = Date.now();
    const r = await h.w.__PS.run(n);
    if (r.error) { res[n] = { error: r.error }; console.log(persona, n, "ERROR", r.error); continue; }
    const top = topLayer(h);
    const scope = top ? [top] : [h.d.body];
    const a = L.a11y(h.d, { popupOpen: top, scene: n });
    const c = L.census(scope);
    const ol = top ? L.outline(top.parentNode && top.parentNode.nodeType === 1 && top.matches(".modal") ? top : top) : [].concat(...scope.filter(Boolean).map((x) => L.outline(x)));
    fs.writeFileSync(path.join(L.OUT, "siphon-outlines", `${persona}-${n}.txt`), ol.slice(0, 300).join("\n") + (ol.length > 300 ? `\n… (${ol.length - 300} more lines)` : "") + "\n");
    res[n] = { top: top ? L.who(top).slice(0, 60) : "(page)", controls: c.controls, words: c.words, lines: ol.length, a11y: a.out, headings: a.headings, ms: Date.now() - t0 };
    console.log(persona, n, top ? L.who(top).slice(0, 30) : "(page)", "controls", c.controls, "words", c.words, "a11y", a.out.length);
  }
  return res;
}
(async () => {
  if (WHO === "keeper" || WHO === "both") {
    const h = await L.bootSiphon({ now: SEED.NOW });
    for (const [svc, data] of SEED.siphonKeeper()) await h.call(svc, data);
    h.w.eval(L.read("scripts/phone-sweep-page.js"));
    const res = await walk("keeper", h, h.w.__PS.names);
    res._errors = h.errs;
    L.writeOut("siphon-keeper.json", JSON.stringify(res, null, 1));
  }
  if (WHO === "beginner" || WHO === "both") {
    const h = await L.bootSiphon({ now: SEED.NOW, pro: false });
    h.w.eval(L.read("scripts/phone-sweep-page.js"));
    const res = await walk("beginner0", h, ["tanks", "today", "money", "more", "add-tank", "pro-paywall", "about-privacy", "help"]);
    await h.w.__PS.reset();
    await h.call("fish_tank_update", { add: true, tank: "My First Tank", changes: { group: "Fish", size: "20 gal", volume: 20, volumeUnit: "gal", wcDays: 7, feedDays: 1, livestock: [] } });
    await h.call("fish_log", { tank: "My First Tank", type: "added", what: "Neon Tetra", count: 6, price: 18, extra: { cat: "Fish" } });
    // the sweep's scenes open "Planted Community": give the beginner's tank that name too
    h.w.eval('window.__BEG = 1');
    const res1 = await walk("beginner1", h, ["tanks", "today", "log-sheet", "more"]);
    L.writeOut("siphon-beginner.json", JSON.stringify({ ...res, ...Object.fromEntries(Object.entries(res1).map(([k, v]) => ["after1-" + k, v])), _errors: h.errs }, null, 1));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
