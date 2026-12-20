// N1R: from-search Back on the everything-together tank: photo viewer open on top (app Back, Esc, dashboard history Back),
// plant history, and the tank's treatment/quarantine popup still rendering after the round trip.
const { tick, J } = require("./harness");
const { combo } = require("./s4_combo_dump");
const out = []; const say = (k, v) => out.push(`${k}: ${typeof v === "string" ? v : J(v)}`);
(async () => {
  const st = (h) => ({ title: h.$("mtitle") ? h.$("mtitle").textContent : "(none)", viewer: !!h.$("phv"), q: h.$("sq") ? h.$("sq").value : null, plHist: h.card._state.plHist || null, treat: h.$("ov") ? /Paraguard Day/.test(h.$("ov").textContent) : false, qline: h.$("ov") ? /Quarantine/.test(h.$("ov").textContent) : false });
  const appBack = async (h) => { // app.js goBack
    if (h.card._pv) { h.card._phClose(); await tick(); return "viewer"; }
    for (const id of ["lecancel", "edcancel", "mvcancel", "close"]) { const b = h.$(id); if (b) { h.card._viaBack = true; try { b.click(); } finally { h.card._viaBack = false; } await tick(); return id; } }
    return "none";
  };
  const escKey = async (h) => { const t = h.R.activeElement || h.$("phv") || h.$("ov"); if (!t) return; t.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })); await tick(); };
  // A. app: search -> tank -> banner photo -> Back x3
  { const h = await combo(); h.w.ARC.appBack = true; await h.search("combo");
    [...h.$("sres").querySelectorAll("[data-sopen]")].find((b) => b.textContent.trim().startsWith("Combo")).click(); await tick();
    const a = st(h); h.R.querySelector('#ov [data-thumb="tank:tc"]').click(); await tick(80); const b = st(h);
    const r1 = await appBack(h); const c = st(h); const r2 = await appBack(h); const d = st(h); const r3 = await appBack(h); const e = st(h);
    say("A app Back: tank (from search) + viewer", { a, b, r1, c, r2, d, r3, e }); }
  // B. Esc with the viewer open
  { const h = await combo(); await h.search("combo");
    [...h.$("sres").querySelectorAll("[data-sopen]")].find((b) => b.textContent.trim().startsWith("Combo")).click(); await tick();
    h.R.querySelector('#ov [data-thumb="tank:tc"]').click(); await tick(80); const b = st(h);
    await escKey(h); const c = st(h); await escKey(h); const d = st(h); await escKey(h); const e = st(h);
    say("B Esc: tank (from search) + viewer", { b, c, d, e }); }
  // C. dashboard (no app): browser history Back
  { const h = await combo(); h.w.ARC.appBack = false; await h.search("fern");
    const hb = async () => { h.w.history.back(); await tick(120); };
    [...h.$("sres").querySelectorAll("[data-sopen]")].find((b) => b.dataset.splant).click(); await tick(80);
    const a = st(h); a.histLen = h.w.history.length;
    const th = h.R.querySelector('[data-thumb="plant:tc:p1"]'); if (th) { th.click(); await tick(80); }
    const b = st(h); await hb(); const c = st(h); await hb(); const d = st(h); await hb(); const e = st(h);
    say("C dashboard history Back: plant (from search) + plant photo viewer", { a, b, c, d, e }); }
  // D. app: plant result -> Back x2, then open the tank normally and check it renders and the treatment buttons toast
  { const h = await combo(); h.w.ARC.appBack = true; await h.search("fern");
    [...h.$("sres").querySelectorAll("[data-sopen]")].find((b) => b.dataset.splant).click(); await tick(80);
    const a = st(h); await appBack(h); const b = st(h); await appBack(h); const c = st(h);
    await h.open("Combo"); const d = st(h); const n = h.toasts.length;
    h.R.querySelector('[data-tdose="t1"]').click(); await tick(150);
    say("D plant result Back x2, then normal open + Dosed Today", { a, b, c, d, toast: h.toasts.slice(n).map((x) => x.message) }); }
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/s17_back_viewer.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(1); });
