// R5 follow-on: after a Split made a New Bin named "Zebra" that holds another bin's animals, can a real Zebra bin then be
// split into it (or it into the real Zebra)? That would put two species in one bin.   REPO=<checkout> node r5-split-new-species-name2.js
const L = require("./lib.js");
const J = JSON.stringify;
(async () => {
  for (const src of ["Kim", "Dairy Cow"]) {
    const env = { files: {}, now: Date.parse("2026-05-08T15:00:00"), freeColonies: 50 };
    const h = await L.boot(env); const { w, card } = h; const R = card.shadowRoot, $ = (s) => R.querySelector(s);
    const click = async (el, ms = 250) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("none " + el); env.now += 700; el.click(); await L.tick(ms); };
    const type = (sel, v) => { const el = typeof sel === "string" ? $(sel) : sel; el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
    const add = async (n, c) => { await click("#addbtn"); type("#newname", n); type("#newcount", c); await click("#addgo", 400); return h.toasts.slice(-1)[0]; };
    const split = async (from, into, q, newName) => { await click(`[data-open="${from}"]`); type("#ev", "Split"); await L.tick(80); type("#fsplit", into); await L.tick(80); if (newName) type("#fsplitnew", newName); type("#qty", q); await click("#logbtn", 400); let t = h.toasts.slice(-1)[0]; if (/Again/.test(t)) { await click("#logbtn", 400); t += " | again: " + h.toasts.slice(-1)[0]; } await click("#close").catch(() => {}); return t; };
    console.log(`== ${src}: ${await add(src, "40")}`);
    console.log("   1. Split 10 into New Bin \"Zebra\":", await split(src, "\u0001new", "10", "Zebra"));
    console.log("   2. Add Species Zebra, 25:", await add("Zebra", "25"));
    console.log("   2b. Add Species \"Zebra #2\", 25:", await add("Zebra #2", "25"));
    const names = w.IsoApp.store.lists.tanks.map((x) => x.summary); console.log("   bins now:", J(names));
    const real = names.find((n) => n !== "Zebra" && /Zebra/.test(n));
    if (real) {
      console.log(`   3. Split 5 from ${real} (real Zebra) into "Zebra" (${src}'s animals):`, await split(real, "Zebra", "5"));
      console.log(`   4. Split 5 from "Zebra" into ${real}:`, await split("Zebra", real, "5"));
      const bins = w.IsoApp.store.lists.tanks.map((x) => ({ n: x.summary, d: JSON.parse(x.description) }));
      for (const b of bins) console.log(`      ${J(b.n)}: count ${b.d.count} · guide ${J(b.d.guide || null)}`);
    }
    h.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
