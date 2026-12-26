// R5 (r5D): copy of D8 room-walk.js that runs axe-core (axe-common.js) on the main screens instead of the outline.
//   REPO=<checkout> node axe-rooms.js corkbark|leaflitter  → out/d8/axe-<app>.json
// D8 Corkbark / Leaflitter walk: the screens of scripts/phone-sweep-scenes-<app>.js, in jsdom at 360px, as a beginner
// (nothing, then one animal / colony) and a big keeper (15 animals / 25 colonies). Per screen: outline, controls, words,
// screen-reader checks. Scenes that need a page reload with the sweep's own storage layout are skipped (listed).
//   REPO=<checkout> node room-walk.js corkbark|leaflitter  → out/<app>-walk.json, out/<app>-outlines/<persona>-<scene>.txt
const L = require("./lib.js"), fs = require("fs"), path = require("path"), A = require("./axe-common.js");
const APP = process.argv[2]; if (!["corkbark", "leaflitter"].includes(APP)) { console.error("corkbark|leaflitter"); process.exit(2); }
const SC = require(path.join(L.REPO, `scripts/phone-sweep-scenes-${APP}.js`));
const MAIN = APP === "corkbark" ? ["welcome", "today-empty", "animals", "today", "log", "money", "more", "animal", "add-animal", "log-sheet", "sitter", "first-animal"] : ["welcome", "today-empty", "colonies", "today", "log", "money", "more", "colony", "add-colony", "log-fab", "sitter", "first-colony"];
const cur = {};
const deep = (w, sel) => L.allEls(w.document).filter((e) => { try { return e.matches(sel); } catch (x) { return false; } });
async function bootApp(persona) {
  if (APP === "corkbark") {
    const T = await L.bootCorkbark({});
    Object.assign(cur, { w: T.w, T, back: async () => { T.w.__reptileBack(); await L.tick(120); } });
  } else {
    const T = await L.bootLeaflitter({ freeColonies: 3 });
    Object.assign(cur, { w: T.w, T, back: async () => { await T.back(); } });
  }
  cur.w.__sweepDeep = (sel) => deep(cur.w, sel);
  await seed(persona);
}
const H = {
  page: { evaluate: async (fn, arg) => cur.w.eval("(" + fn.toString() + ")")(arg), waitForTimeout: (ms) => L.tick(ms), reload: async () => { throw new Error("needs a page reload (skipped in jsdom)"); } },
  C: { tag: "small", width: 360 }, LONG: "Sample: Montgomery Bartholomew Fitzgerald III", LONGSP: "Northern Blue-Tongued Skink (Tiliqua Scincoides)",
  wait: (ms = 250) => L.tick(Math.min(ms, 300)),
  async tap(sel, text) { const els = deep(cur.w, sel).filter((e) => L.rendered(e) && (!text || (e.textContent || "").includes(text))); if (!els.length) return false; els[0].click(); await L.tick(200); return true; },
  async has(sel, text) { return deep(cur.w, sel).some((e) => L.rendered(e) && (!text || (e.textContent || "").includes(text))); },
  async back() { await cur.back(); },
};
async function seed(persona) {
  const w = cur.w;
  if (persona === "empty") return;
  if (APP === "corkbark") {
    const T = cur.T;
    if (persona === "one") { await T.addAnimal("Noodle", { a_feed: "7" }); return; }
    await H.tap("[data-act=samples]"); await L.tick(300);
    T.R.db.settings.pro = true; await T.R.db.save(); T.R.refresh(); T.R.render();
    const names = ["Ziggy", "Biscuit", "Pickles", "Mango", "Olive", "Pretzel", "Waffles", "Nugget", "Juniper", "Clementine", "Bandit", "Pepper"];
    for (let i = 0; i < names.length; i++) await T.addAnimal(names[i], { a_feed: String([7, 10, 14][i % 3]), a_acq: "2026-11-0" + (1 + (i % 9)) });
    T.R.refresh(); T.R.render(); await L.tick(200);
  } else {
    if (persona === "one") { await H.tap("#addbtn"); const i = deep(w, "#newname")[0]; i.value = "Rubber Ducky"; i.dispatchEvent(new w.Event("input", { bubbles: true })); await H.tap("#addgo"); await L.tick(300); await SC.home(H); return; }
    await H.tap("[data-app=samples]"); await L.tick(400);
    w.localStorage.setItem("isopod/previewFree", "0");
    // more colonies through Add (the free limit is 3: a big keeper has Pro, so the limit is lifted the way a test build does)
    if (w.IsoApp && w.IsoApp.pro !== undefined) try { w.IsoApp.pro = true; } catch (e) {}
    const sp = ["Porcellio Laevis Dairy Cow", "Armadillidium Vulgare Magic Potion", "Porcellio Scaber Orange", "Cubaris Murina Papaya", "Armadillidium Maculatum", "Porcellio Dilatatus Giant Canyon", "Porcellionides Pruinosus Powder Orange"];
    let n = 0;
    for (let i = 0; i < 40 && cur.T.bins().length < 25; i++) {
      if (!(await H.tap("#addbtn"))) { await SC.home(H); continue; }
      const inp = deep(w, "#newname")[0]; if (!inp) { await SC.home(H); continue; }
      inp.value = `${sp[n % sp.length]} ${String.fromCharCode(65 + (n % 26))}${Math.floor(n / 26) || ""}`; n++; inp.dispatchEvent(new w.Event("input", { bubbles: true }));
      await H.tap("#addgo"); await L.tick(200); await SC.home(H);
    }
  }
}
async function home() {
  for (let i = 0; i < 5 && topLayer(); i++) await H.back();
  await SC.home(H).catch(() => {});
  for (let i = 0; i < 3 && topLayer(); i++) await H.back();
}
const LAYERS = ".overlay, .sheet, [role=dialog], .modal, .arc-sit-wrap, #sitfull, #sitterov";
function topLayer() { const l = L.allEls(cur.w.document).filter((e) => e.matches(LAYERS) && L.rendered(e) && !e.closest(".hidden")); return l.length ? l[l.length - 1] : null; }
(async () => {
  const res = { _skipped: [] };
  const scenes = SC.scenes(H);
  // personas: the keeper sees every screen; the beginner the empty states, then one record
  const pick = (l) => l.filter((s) => MAIN.includes(s.name));
  const plan = [["empty", pick(scenes.filter((s) => s.state === "empty"))], ["one", pick(scenes.filter((s) => s.state === "one"))], ["keeper", pick(scenes.filter((s) => !s.state || s.state === "samples"))]];
  for (const [persona, list] of plan) {
    await bootApp(persona);
    if (persona === "one") { for (const n of ["animals", "colonies", "today"]) { const s = scenes.find((x) => x.name === n); if (s && !list.includes(s)) list.push(s); } }
    for (const s of list) {
      const key = persona + ":" + s.name;
      try {
        if (s.fresh) { await bootApp(persona); }
        else await home();
        const t0 = Date.now();
        const ok = await s.go(H);
        await L.tick(250);
        if (ok === false) { res[key] = { skipped: "couldn't reach it" }; res._skipped.push(key); console.log(key, "SKIPPED"); continue; }
        const top = topLayer();
        const out = await A.axeCheck(cur.w);
        res[key] = out; console.log(key, top ? L.who(top).slice(0, 30) : "(page)", out.error || (out.violations.map((x) => x.id).join(",") || "clean"), JSON.stringify(out.hiddenArtefacts || {}));
      } catch (e) { res[key] = { error: String(e.message || e).slice(0, 200) }; res._skipped.push(key); console.log(key, "ERROR", String(e.message || e).slice(0, 120)); await bootApp(persona); }
    }
  }
  if (APP) { await home(); res._contrastProbe = await A.contrastProbe(cur.w); }
  L.writeOut(`axe-${APP}.json`, JSON.stringify(res, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
