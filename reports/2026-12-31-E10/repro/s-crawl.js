// E10 (Siphon): hostile names everywhere (tank names, livestock, gear, notes, buyers, supplies, own jobs), written through
// the app's own scripts (fish_tank_update / fish_log: what a restore, the dashboard or the voice script can store), then
// every tab and every button on it, and in the popup it opens, is tapped; after each tap the page is scanned for markup a
// payload made, and for text escaped twice. REPO=<checkout> node s-crawl.js
const fs = require("fs"), path = require("path");
const S = require("./sip-boot.js");
const H = require("./hostile.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
(async () => {
  S.setNow("2026-12-31T10:00:00");
  const h = await S.boot({ build: { number: 1, commit: "9be7746", date: "2026-12-31" }, forcePro: true });
  const ok = (r, what) => { if (!r || r.ok === false) say(`  ${what}: ${JSON.stringify(r).slice(0, 200)}`); return r; };
  const names = [`Reef ${H.XSS[0]}`, `${H.XSS[1]} Tank`, `Shrimp ${H.XSS[7]}`, `Planted ${H.AMP}`, `${H.EMOJI} Betta`, `${H.RTL}`, `${H.BIDI}`, H.LONG(300)];
  for (const [i, nm] of names.entries()) {
    ok(await h.send("fish_tank_update", { add: true, tank: nm, changes: { group: "Fish", size: "20 gal", volume: 20, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: `Pellets ${H.XSS[i % H.XSS.length]}`, style: H.XSS[2], notes: `${H.XSS[3]}\n${H.XSS[8]}`, livestock: [{ name: `Tetra ${H.XSS[i % H.XSS.length]}`, count: 6 }, { name: H.AMP, count: 2 }], equipmentList: [{ name: `Filter ${H.XSS[0]}`, kind: "hob", every: 30 }] } }), `tank ${i}`);
    const t = nm;
    ok(await h.send("fish_log", { tank: t, type: "added", what: `Neon ${H.XSS[0]}`, count: 10, date: "2026-12-01", extra: { cat: "Fish" } }), "added");
    ok(await h.send("fish_log", { tank: t, type: "wc", pct: 30, date: "2026-12-20", note: H.XSS[4] }), "wc");
    ok(await h.send("fish_log", { tank: t, type: "test", date: "2026-12-21", extra: { p_ph: 7, p_no3: 10 }, note: H.XSS[1] }), "test");
    ok(await h.send("fish_log", { tank: t, type: "sale", what: `Neon ${H.XSS[0]}`, count: 2, price: 5, date: "2026-12-22", extra: { buyer: H.XSS[2], platform: H.XSS[7], cat: "Fish" } }), "sale");
    ok(await h.send("fish_log", { tank: t, type: "expense", what: `Food ${H.XSS[8]}`, price: 12, date: "2026-12-23", extra: { cat: "Food", from: H.XSS[0] } }), "expense");
    ok(await h.send("fish_log", { tank: t, type: "note", note: `${H.XSS[3]} ${H.EMOJI}`, date: "2026-12-24" }), "note");
    ok(await h.send("fish_log", { tank: t, type: "loss", what: `Tetra ${H.XSS[i % H.XSS.length]}`, count: 1, date: "2026-12-25", note: H.XSS[0] }), "loss");
  }
  await h.tick(200); h.card()._render && h.card()._render(); await h.tick(80);
  say(`tanks: ${h.recs("tanks").map((t) => JSON.stringify(t.summary.slice(0, 40))).join(", ")}`);
  let taps = 0, hits = 0; const seen = new Set(); const e0 = h.errors.length;
  const report = (where) => { const x = H.scan(h.w.document, where); x.forEach((y) => say(`MARKUP ${y.where}: ${y.what}`)); hits += x.length; const tx = H.allText(h.w.document); const m = tx.match(/.{0,30}&(amp|lt|gt|quot|#39);.{0,30}/); if (m) say(`DOUBLE-ESCAPED ${where}: …${m[0]}…`); };
  const reset = async () => { for (let i = 0; i < 5; i++) { await h.back(); } const st = h.card()._state; if (st) { st.open = null; st.modal = null; } h.card()._render(); await h.tick(60); };
  const tabs = h.buttons().filter((b) => /^(Today|Tanks|Money|More|Log)$/.test(h.nameOf(b))).map((b) => h.nameOf(b));
  say(`tabs: ${[...new Set(tabs)].join(", ")}`);
  const NOT = /delete|remove|erase|reset|clear|undo|sign out|unlink|restore|import|buy|subscribe|pro\b|feedback|rate|leave|exit|share siphon|send|disconnect/i;
  const views = [...new Set(tabs)].map((t) => [t]);
  // each tank's popup too
  for (const t of h.recs("tanks")) views.push(["Tanks", { tank: t.uid }]);
  const goTo = async (v) => { await reset(); for (const step of v) { if (typeof step === "string") { const b = h.buttons().find((x) => h.nameOf(x) === step); if (b) { b.click(); await h.tick(80); } } else if (step.tank) { const st = h.card()._state; st.open = step.tank; h.card()._render(); await h.tick(80); } } };
  for (const v of views) {
    await goTo(v); report(`view ${JSON.stringify(v)}`);
    const names1 = [...new Set(h.buttons().map((b) => h.nameOf(b)).filter((n) => n && !NOT.test(n)))].slice(0, 70);
    for (const n of names1) {
      const k = `${JSON.stringify(v)}>${n.replace(/\d+/g, "#")}`; if (seen.has(k)) continue; seen.add(k);
      if (taps > +(process.env.CAP || 600)) break;
      await goTo(v); const b = h.buttons().find((x) => h.nameOf(x) === n); if (!b) continue;
      try { b.click(); } catch (e) { say(`tap ${n} threw ${e.message}`); }
      taps++; await h.tick(60); report(`${JSON.stringify(v)} > ${n.slice(0, 50)}`); if (taps % 50 === 0) say(`  … ${taps} taps, markup so far ${hits}`);
      const inner = [...new Set(h.buttons().map((x) => h.nameOf(x)).filter((m) => m && !NOT.test(m) && !names1.includes(m)))].slice(0, +(process.env.INNER || 6));
      for (const m of inner) {
        const k2 = `${k}>${m.replace(/\d+/g, "#")}`; if (seen.has(k2)) continue; seen.add(k2);
        await goTo(v); const b2 = h.buttons().find((x) => h.nameOf(x) === n); if (!b2) continue; b2.click(); await h.tick(60);
        const c = h.buttons().find((x) => h.nameOf(x) === m); if (!c) continue;
        try { c.click(); } catch (e) { say(`tap ${m} threw ${e.message}`); }
        taps++; await h.tick(60); report(`${JSON.stringify(v)} > ${n.slice(0, 40)} > ${m.slice(0, 40)}`);
      }
    }
  }
  say(`\n${taps} taps over ${views.length} views; markup found: ${hits}; new errors: ${h.errors.length - e0}`);
  [...new Set(h.errors.slice(e0).map((e) => String(e).slice(17, 230)))].slice(0, 15).forEach((e) => say(`  error: ${e}`));
  fs.writeFileSync(path.join(__dirname, "../out/s-crawl.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "../out/s-crawl.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(2); });
