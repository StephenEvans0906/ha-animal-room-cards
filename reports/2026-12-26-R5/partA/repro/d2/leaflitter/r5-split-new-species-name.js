// R5 (new, Leaflitter lines): Log Something → Split → Into "New Bin", named after another species ("Zebra"). Is it refused,
// and what species does the new bin then count as?   REPO=<checkout> node r5-split-new-species-name.js [Source Name]
const L = require("./lib.js");
const J = JSON.stringify;
(async () => {
  for (const src of process.argv[2] ? [process.argv[2]] : ["Kim", "Dairy Cow"]) {
    const env = { files: {}, now: Date.parse("2026-05-08T15:00:00"), freeColonies: 50 };
    const h = await L.boot(env); const { w, card } = h; const R = card.shadowRoot, $ = (s) => R.querySelector(s);
    const click = async (el, ms = 250) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("none"); env.now += 700; el.click(); await L.tick(ms); };
    const type = (sel, v) => { const el = typeof sel === "string" ? $(sel) : sel; el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
    await click("#addbtn"); type("#newname", src); type("#newcount", "40"); await click("#addgo", 400);
    console.log(`== a bin "${src}", 40: ${h.toasts.slice(-1)[0]}`);
    await click(`[data-open="${src}"]`); type("#ev", "Split"); await L.tick(80);
    type("#fsplit", "\u0001new"); await L.tick(80); type("#fsplitnew", "Zebra"); type("#qty", "10");
    await click("#logbtn", 400); let t = h.toasts.slice(-1)[0];
    if (/Again/.test(t)) { await click("#logbtn", 400); t += " | again: " + h.toasts.slice(-1)[0]; }
    console.log("   Split 10 into a New Bin named Zebra:", t);
    const bins = w.IsoApp.store.lists.tanks.map((x) => ({ name: x.summary, d: JSON.parse(x.description) }));
    for (const b of bins) console.log(`   bin ${J(b.name)}: count ${J(b.d.count)} · guide ${J(b.d.guide || null)} · care name ${J(b.d.care && b.d.care.name || null)} · line ${J(b.d.line || null)} · parent ${J(b.d.parent || null)}`);
    const z = bins.find((b) => b.name === "Zebra");
    if (z) { const lc = card._lineCheck(src, "Zebra"); console.log("   Keep Lines Pure on these two bins:", J(lc && (lc.block || lc.ask) || null));
      const m = card._model().bins.find((b) => b.summary === "Zebra"); console.log("   the card shows the new bin as:", J(m && (m._sp || m._species || (m._g && m._g.name) || null)));
      const pop = (await click('[data-close], #close').catch(() => {}), await click('[data-open="Zebra"]'), (R.querySelector("#modal, .modal") || R).textContent.replace(/\s+/g, " ").slice(0, 160)); console.log("   its page:", pop); }
    console.log(z ? "LINES: a new bin named after another species now holds this bin's animals" : "ok: refused, no Zebra bin");
    h.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
