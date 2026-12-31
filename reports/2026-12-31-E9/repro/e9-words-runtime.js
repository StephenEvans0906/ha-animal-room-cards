// E9: what each store build SHOWS, on Google Play and on iPhone. Boots the store build (e9-boot.js), loads the sample
// data, then taps through every tab, every button on it, and every button on each sheet that opens (two levels; nothing
// that deletes, archives, restores or resets), collecting every visible text, aria-label, placeholder and toast.
// Then searches the iPhone text for Google Play / Android words and the Play text for Apple words.
//   REPO=<checkout> node e9-words-runtime.js [siphon|corkbark|leaflitter]
const fs = require("fs"), path = require("path");
const E = require("./e9-boot.js");
const OUT = path.join(__dirname, "..", "out");
const IOS_BAD = /Google Play|Play Store|Google Account|Google Drive|\bAndroid\b|\bGmail\b|\bGoogle\b|Play Console/;
const PLAY_BAD = /App Store|\bApple\b|iPhone|\biPad\b|iCloud|\biOS\b|TestFlight|StoreKit/;
const SKIP = /delete|remove|erase|reset|clear|archive|sign out|uninstall|undo|replace|start over|tap again|buy |subscribe|lifetime:|yearly:|monthly:|start 7-day|upgrade to|restore purchase|^restore$|turn off|preview free|show pro again/i;
const CLOSE = /^(Close|Cancel|Not Now|✕|×|Done|Back|‹|Go Back|Close Sheet|Close Menu|Dismiss)$/i;
const apps = process.argv[2] ? [process.argv[2]] : ["siphon", "corkbark", "leaflitter"];
async function samples(h, app) {
  try {
    if (app === "siphon") { const b = h.byName(/Sample Tanks|Try Sample/i); if (b) { await h.tap(b, 600); const k = h.byName(/^Keep|Use Them|Got It|Look Around/i); if (k) await h.tap(k, 300); } }
    if (app === "corkbark") await h.tap('[data-act="samples"]', 600);
    if (app === "leaflitter") { const b = h.byName(/Sample Colonies/i); if (b) await h.tap(b, 600); }
  } catch (e) { h.errors.push("samples: " + e.message); }
}
const TABS = { corkbark: ["animals", "today", "log", "money", "more"].map((t) => `[data-act="tab"][data-t="${t}"]`), leaflitter: ["colonies", "today", "log", "money", "more"].map((t) => `.iso-nav [data-tab="${t}"]`), siphon: ["tanks", "today", "log", "money", "more"].map((t) => `#nav_${t}`) };
async function crawl(app, store) {
  const h = await E.boot({ app, store });
  await samples(h, app);
  const seen = new Map(); // line -> where first seen
  const take = (where) => { for (const l of h.visText().split("\n")) if (l && !seen.has(l)) seen.set(l, where); for (const t of h.toasts) if (!seen.has(t)) seen.set(t, where + " (toast)"); };
  const closeAll = async () => { for (let i = 0; i < 3; i++) { const c = h.buttons().find((b) => CLOSE.test(h.nameOf(b)) || b.getAttribute("aria-label") === "Close"); if (!c) break; try { await h.tap(c, 80); } catch (e) { break; } } };
  take("start");
  const tabSels = TABS[app];
  const isTab = (b) => tabSels.some((sel) => b.matches && b.matches(sel));
  let taps = 0;
  const visit = async (trail, reach, depth) => {
    take(trail.join(" › "));
    if (depth >= 3 || (depth === 2 && trail[0] !== "more") || Date.now() - T0 > BUDGET) return;
    const names = [...new Set(h.buttons().filter((b) => !isTab(b)).map((b) => h.nameOf(b)).filter((n) => n && n.length < 80 && !SKIP.test(n) && !CLOSE.test(n)))];
    for (const n of names.slice(0, depth === 1 ? 70 : depth === 2 ? 25 : 12)) {
      if (Date.now() - T0 > BUDGET) break;
      if (doneKeys.has(trail.slice(-1)[0] + "|" + n)) continue;
      doneKeys.add(trail.slice(-1)[0] + "|" + n);
      await reach();
      const b = h.buttons().find((x) => !isTab(x) && h.nameOf(x) === n); if (!b) continue;
      try { await h.tap(b, 140); taps++; } catch (e) { continue; }
      await visit(trail.concat(n), async () => { await reach(); const c = h.buttons().find((x) => !isTab(x) && h.nameOf(x) === n); if (c) await h.tap(c, 140); }, depth + 1);
    }
  };
  const doneKeys = new Set(); const T0 = Date.now(), BUDGET = +(process.env.E9_BUDGET || 240000);
  for (const sel of tabSels) {
    const reach = async () => { await closeAll(); await h.back(); await closeAll(); const t = h.q(sel); if (t) await h.tap(t, 150); };
    await reach();
    await visit([sel.replace(/.*"(\w+)".*|#nav_/g, "$1")], reach, 1);
  }
  await closeAll();
  return { h, seen, taps };
}
(async () => {
  const lines = [];
  const say = (s) => { lines.push(s); console.log(s); };
  for (const app of apps) for (const store of ["play", "ios"]) {
    const t0 = Date.now();
    const { h, seen, taps } = await crawl(app, store);
    const BAD = store === "ios" ? IOS_BAD : PLAY_BAD;
    const hits = [...seen.entries()].filter(([l]) => BAD.test(l));
    say(`\n===== ${app} ${store}: ${taps} taps, ${seen.size} distinct lines seen, ${hits.length} with the other store's words (${Math.round((Date.now() - t0) / 1000)} s)`);
    for (const [l, where] of hits) say(`  «${l.slice(0, 220)}»  — at ${where}`);
    if (h.errors.length) say(`  errors: ${h.errors.slice(0, 5).join(" | ")}`);
    fs.writeFileSync(path.join(OUT, `e9-seen-${app}-${store}.txt`), [...seen.entries()].map(([l, w]) => `${l.replace(/\n/g, " ").slice(0, 300)}\t${w}`).join("\n").slice(0, 900000));
    await h.close();
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `e9-words-runtime${process.argv[2] ? "-" + process.argv[2] : ""}.txt`), lines.join("\n") + "\n");
  process.exit(0);
})();
