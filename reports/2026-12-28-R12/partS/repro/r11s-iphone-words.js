// R11 part S: Siphon on iPhone (Capacitor platform "ios", ios.js), the whole app with the shared kit: every tab, the tank
// page, the ⋮ menu, + Log, Money, More and each of its screens, the Pro sheet; any "Google Play", "Play Store" or Android
// words on screen. REPO=<checkout> node r11s-iphone-words.js
const B = require("./s-boot");
const BAD = /Google Play|Play Store|Android|Google Drive|Google Account/;
(async () => {
  const h = await B.boot({ platform: process.env.PLAT || "ios", pro: false });
  console.log(`SiphonIOS ${!!h.w.SiphonIOS} · errors ${h.errors.join(";") || "none"}`);
  const seen = new Map();
  const grab = (where) => {
    const roots = [h.w.document.body, h.root()];
    const texts = [];
    for (const r of roots) { const walk = (n) => { if (n.nodeType === 3) { const p = n.parentElement; if (p && !p.closest("style, script, .hidden, [hidden]")) texts.push(n.textContent); } else if (n.nodeType === 1 || n.nodeType === 11) { if (n.nodeType === 1) for (const a of ["aria-label", "placeholder", "title"]) if (n.getAttribute(a)) texts.push(n.getAttribute(a)); [...n.childNodes].forEach(walk); } }; walk(r); }
    for (const t of texts) { const m = t.match(BAD); if (m) { const k = t.trim().slice(0, 140); if (!seen.has(k)) seen.set(k, where); } }
  };
  grab("welcome");
  await B.seed(h); await h.render(); await h.tick(150);
  for (const k of ["tanks", "today", "log", "money", "more"]) { await h.tap(h.$(`nav_${k}`), 200); grab(k); }
  await h.tap(h.$("nav_more"), 150);
  for (const k of [...h.$("dataview").querySelectorAll("[data-more]")].map((b) => b.dataset.more)) {
    await h.tap(h.$("nav_more"), 100); const b = [...h.$("dataview").querySelectorAll("[data-more]")].find((x) => x.dataset.more === k); if (!b) continue;
    await h.tap(b, 300); grab(`More › ${k}`); await h.back(); await h.back();
  }
  await h.tap(h.$("nav_tanks"), 100); await h.tap(h.R("[data-open]"), 200); grab("tank page");
  for (const t of ["water", "livestock", "log"]) { await h.tap(h.R(`[data-ttab="${t}"]`), 120); grab(`tank ${t}`); }
  await h.back(); await h.tap(h.R("#appmenu"), 150); grab("⋮ menu"); await h.back();
  // the free limit and a Pro lock
  for (const n of ["T3", "T4"]) { await h.tap(h.R("#addtankbtn"), 200); const f = h.R("#ov input"); if (!f) { grab(`Pro limit (${n})`); break; } h.type(f, n); await h.tap(h.R("#edsave") || h.R("#edsave2"), 300); }
  grab("after the free limit");
  console.log(seen.size ? [...seen].map(([t, w]) => `  ${w}: "${t}"`).join("\n") : "  none");
  process.exit(0);
})();
