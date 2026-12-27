// D9 #23 (Leaflitter): Tools → Available List refuses junk in Starter Size, Price $ and Ready with a toast naming the line and
// the box, and copies nothing (no prices kept); "$12" and "1,250" are read; a refused box keeps what was typed. From Duet's
// d9L-more.js.
const { app, tick, check, done } = require("./d9leaf.js");
const BASE = () => ({ tanks: [{ summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 100, updated: 1, v: 1 } }], log: [], supplies: [] });
(async () => {
  const a = await app({ freeColonies: 100 });
  const S = a.w.ARC.ISOSELL, B = a.w.ARC.ISOBREED;
  const run = async (attr, v) => {
    await a.seed(BASE()); await a.closeAll(); a.card._state.isoAvail = null; B.open(a.card, "avail"); await tick(150);
    a.put(a.$$(`[data-${attr}]`)[0], v); await tick(60);
    let copied = ""; a.w.navigator.clipboard = { writeText: async (t) => { copied = t; } };
    await a.click(a.doc("av_copy"), 250);
    return { toast: a.toast(), copied, kept: a.bins().map((x) => x.d.sell).filter(Boolean), box: (a.$$(`[data-${attr}]`)[0] || {}).value };
  };
  for (const [attr, label] of [["avsize", "Starter Size"], ["avprice", "Price"], ["avready", "Ready"]]) for (const v of ["abc", "75g", "1,5", "½", "-5", "999999999", "🐛", "12/26", "1.5"]) {
    if (attr === "avprice" && v === "1.5") continue; // ($1.50 is a price)
    const r = await run(attr, v);
    check(r.toast.startsWith("⚠️ Zebra: ") && r.toast.includes(label) && !r.copied && !r.kept.length && r.box === v, `${label} ${JSON.stringify(v)}: ${r.toast} · copied ${JSON.stringify(r.copied)} · box ${JSON.stringify(r.box)}`);
  }
  const p = await run("avprice", "$12");
  check(/✅ Copied/.test(p.toast) && /Zebra · 10 ct · \$12 ·/.test(p.copied), `Price $12 is read: ${JSON.stringify(p.copied)}`);
  const z = await run("avsize", "1,250");
  check(/✅ Copied/.test(z.toast) || /Nothing Is Ready/.test(z.toast), `Starter Size 1,250 is read as 1250: ${z.toast}`);
  done("test3225");
})().catch((e) => { console.error(e); process.exit(1); });
