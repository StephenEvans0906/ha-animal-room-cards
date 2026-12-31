// E13: Android Back from every screen and sheet one or two taps from the main screen, in each app. For every button on the
// main screen (and on a detail page: a tank / animal / colony): a fresh app, tap it, type into the first text box if a form
// opened, then Back until the app would leave. Recorded per button: what the first Back did (closed the sheet, went back,
// asked about typed text, or left), whether typed text was dropped with no word, and whether "Press Back Again To Leave"
// came anywhere but the main screen, or the app left without it.
//   REPO=<checkout> node back-crawl.js [siphon|corkbark|leaflitter]
const fs = require("fs"), path = require("path");
const S = require("./sip-boot"), C = require("./cork-lib"), L = require("./leaf-lib");
const OUT = path.join(__dirname, "..", "out");
const which = process.argv[2] || "all";
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const vis = (el) => { if (!el) return ""; const out = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) out.push(c.nodeValue); else if (c.nodeType === 1 && !/^(STYLE|SCRIPT)$/.test(c.tagName) && !(c.classList && c.classList.contains("hidden")) && !c.hidden && c.getAttribute("aria-hidden") !== "true") walk(c); } }; walk(el.shadowRoot || el); return sq(out.join(" ")); };
const isVis = (b) => !b.closest(".hidden, [hidden], [inert]") && !b.disabled;
const label = (b) => sq(b.getAttribute("aria-label") || b.textContent).slice(0, 40) || (b.id ? "#" + b.id : b.dataset.act || "?");
const SKIP = /^(✕|Close|Cancel)$/; // (a sheet's own close is not a screen to go to)
const AD = {
  siphon: {
    seed: async () => { S.setNow("2027-01-04T08:00:00"); const p = {}; const h = await S.boot(p); await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", wcDays: 7, livestock: [] } }); await h.send("fish_log", { tank: "Alpha", type: "wc", pct: 25, date: "2027-01-03" }); await S.tick(100); await h.close(); return p; },
    open: async (p) => { const h = await S.boot({ files: JSON.parse(JSON.stringify(p.files)), ls: { ...p.ls } }); await S.tick(150); return h; },
    buttons: (h) => [...h.root().querySelectorAll("button, [role=button], [role=tab], [data-k]"), ...h.w.document.querySelectorAll("#appbar button, .k-nav button")].filter(isVis),
    sig: (h) => vis(h.root()).replace(/Press Back Again To Leave/g, "").slice(0, 400),
    back: (h) => h.back(), toast: (h) => h.toast(), tick: S.tick,
    detail: async (h) => { const t = h.RA("[data-open], [data-tank], .tile").find(isVis); if (t) { t.click(); await S.tick(200); return true; } return false; },
    inputs: (h) => [...h.root().querySelectorAll("input[type=text], input:not([type]), input[type=number], textarea"), ...h.w.document.querySelectorAll(".sheet input:not([type=checkbox]):not([type=radio]), .sheet textarea")].filter((x) => isVis(x) && x.type !== "search" && x.id !== "pastetext"),
    type: (h, el) => h.type(el, "E13 typed"),
  },
  corkbark: {
    seed: async () => { const o = { native: true, files: {}, now: Date.parse("2027-01-04T09:00:00") }; const T = await C.boot(o); await T.addAnimal("Noodle"); const id = T.recs()[0].id; await T.openAnimal(id); await C.act(T, "quickfeed", { id }, 150); await T.tab("today"); return { files: o.files, ls: T.dump() }; },
    open: async (p) => { const T = await C.boot({ native: true, files: JSON.parse(JSON.stringify(p.files)), store: p.ls, now: Date.parse("2027-01-04T10:00:00") }); await C.sleep(100); return T; },
    buttons: (T) => [...T.w.document.querySelectorAll("#app [data-act], #sheethost [data-act], #app button")].filter(isVis),
    sig: (T) => vis(T.w.document.getElementById("app")).slice(0, 300) + "|" + vis(T.w.document.getElementById("sheethost")).slice(0, 120),
    back: (T) => T.back(), toast: (T) => T.toast(), tick: C.sleep,
    detail: async (T) => { await T.tab("animals"); const a = T.w.document.querySelector('[data-act="animal"]'); if (a) { a.click(); await C.sleep(150); return true; } return false; },
    inputs: (T) => [...T.w.document.querySelectorAll("#sheethost input:not([type=checkbox]):not([type=radio]):not([type=file]), #sheethost textarea")].filter((x) => isVis(x) && x.type !== "search"),
    type: (T, el) => { el.value = "E13 typed"; el.dispatchEvent(new T.w.Event("input", { bubbles: true })); },
  },
  leaflitter: {
    seed: async () => { const p = {}; const a = await L.boot(p); await L.addColony(a, { name: "Dairy Cow", count: 20 }); await L.closeAll(a); await a.tab("today"); await a.close(); return p; },
    open: async (p) => { const a = await L.boot({ files: JSON.parse(JSON.stringify(p.files)), ls: { ...p.ls } }); await L.tick(100); return a; },
    buttons: (a) => a.$$("button, [data-tab], [role=tab]").filter(isVis),
    sig: (a) => vis(a.card()).slice(0, 300) + "|" + a.sheet().slice(0, 120),
    back: (a) => a.back(), toast: (a) => a.toast(), tick: L.tick,
    detail: async (a) => { await a.tab("colonies"); const t = a.$$("[data-open]").find(isVis); if (t) { t.click(); await L.tick(150); return true; } return false; },
    inputs: (a) => [...a.$$("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea")].filter((x) => isVis(x) && x.type !== "search" && !/search|sq$/i.test(x.id) && (x.closest("#appsheet") || x.closest(".modal, .overlay, .form, .sheet"))),
    type: (a, el) => a.put(el, "E13 typed"),
  },
};
async function crawl(name) {
  const A = AD[name]; const seed = await A.seed();
  const res = [];
  for (const level of ["main", "detail"]) {
    const h0 = await A.open(seed); if (level === "detail" && !(await A.detail(h0))) continue;
    const startSig = A.sig(h0);
    const btns = A.buttons(h0).map((b, i) => ({ i, label: label(b) })).filter((x) => !SKIP.test(x.label));
    const homeH = await A.open(seed); const homeSig = A.sig(homeH); if (homeH.close) await homeH.close();
    say(`\n=== ${name} · from the ${level} screen: ${btns.length} buttons`);
    for (const b of btns) {
      const h = await A.open(seed); if (level === "detail") await A.detail(h);
      const el = A.buttons(h)[b.i]; if (!el) continue;
      try { el.click(); } catch (e) { continue; } await A.tick(200);
      const after = A.sig(h); if (after === startSig) { if (h.close) await h.close(); continue; } // (nothing opened)
      const box = A.inputs(h)[0]; let typed = false; if (box) { try { A.type(h, box); typed = true; } catch (e) {} }
      await A.tick(60);
      const steps = []; let left = false;
      for (let k = 0; k < 8 && !left; k++) {
        const before = A.sig(h); const stay = await A.back(h); await A.tick(60); const t = A.toast(h), now = A.sig(h);
        steps.push({ stay, t: t.slice(0, 90), moved: now !== before, home: now === homeSig, wasHome: before === homeSig });
        if (!stay) left = true;
        if (/Press Back Again/.test(t)) { const stay2 = await A.back(h); steps.push({ stay: stay2, t: "(second Back)", home: A.sig(h) === homeSig }); if (!stay2) left = true; break; }
      }
      const first = steps[0] || {};
      const pressAt = steps.findIndex((s) => /Press Back Again/.test(s.t));
      const problems = [];
      if (pressAt >= 0 && !steps[pressAt].wasHome) problems.push("Press Back Again away from the main screen");
      if (steps.some((s, k) => !s.stay && k !== pressAt + 1)) problems.push("LEFT the app with no Press Back Again");
      // (Siphon: Back from a form goes to the Log choices first, the typed text kept until the next Back asks)
      const asked = steps.slice(0, 2).some((s) => /Not Saved|typed|Throw Away|Press Back again|Discard|Keep/i.test(s.t));
      if (typed && first.moved && !asked) problems.push("typed text dropped with no word");
      if (pressAt < 0 && !left) problems.push("never reached Press Back Again in 8 Backs");
      res.push({ level, label: b.label, typed, steps, problems });
      say(`${problems.length ? "✗" : "✓"} [${b.label}]${typed ? " (typed)" : ""}: ${steps.map((s) => `${s.stay ? (s.moved ? "→" : "·") : "LEFT"}${s.t ? `"${s.t}"` : ""}`).join(" ")}${problems.length ? "  ⟵ " + problems.join("; ") : ""}`);
      if (h.close) await h.close();
    }
  }
  return res;
}
(async () => {
  const names = which === "all" ? ["siphon", "corkbark", "leaflitter"] : [which];
  for (const n of names) { const r = await crawl(n); const bad = r.filter((x) => x.problems.length); say(`\n${n}: ${r.length} screens/sheets, ${bad.length} with a problem`); fs.writeFileSync(path.join(OUT, `back-${n}.json`), JSON.stringify(r, null, 1)); }
  fs.writeFileSync(path.join(OUT, `back-crawl-${which}.txt`), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
