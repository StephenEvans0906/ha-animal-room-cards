// E9: every request each store build makes, against what its privacy page says. Boots the Google Play and iPhone store
// builds (e9-boot.js records fetch, XMLHttpRequest, CapacitorHttp, sendBeacon, WebSocket, EventSource, <img> and <script>
// outside the app's folder; Browser.open / window.open / mailto are recorded apart: those are pages the person opens),
// loads the samples, goes through every row of More two levels deep, comes back from the background, opens What's New,
// and (Corkbark) starts Govee Cloud with a made-up key. Prints each distinct request with what started it.
//   REPO=<checkout> node e9-network.js
const fs = require("fs"), path = require("path");
const E = require("./e9-boot.js");
const OUT = path.join(__dirname, "..", "out");
const lines = [];
const say = (s) => { lines.push(s); console.log(s); };
const SKIP = /delete|remove|erase|reset|clear|archive|sign out|undo|replace|start over|tap again|buy |subscribe|lifetime:|yearly:|monthly:|start 7-day|upgrade to|turn off/i;
const MORE = { siphon: "#nav_more", corkbark: '[data-act="tab"][data-t="more"]', leaflitter: '.iso-nav [data-tab="more"]' };
async function run(app, store) {
  E.setNow("2026-12-31T10:00:00");
  const phone = { app, store, answer: (url) => /app-versions\.json/.test(url) ? { status: 200, data: { siphon: { play: { latest: "1.0.13", min: "1.0.0" }, ios: { latest: "1.0.6", min: "1.0.0" } }, corkbark: { play: { latest: "1.0.3" }, ios: { latest: "1.0.3" } }, leaflitter: { play: { latest: "1.0.3" }, ios: { latest: "1.0.3" } } } } : null };
  const h = await E.boot(phone);
  const where = { now: "start-up" };
  const n0 = () => h.net.length;
  let mark = 0; const tag = () => { for (let i = mark; i < h.net.length; i++) h.net[i].where = h.net[i].where || where.now; mark = h.net.length; };
  tag();
  const sample = h.byName(/Sample Tank|Sample Animals|Sample Colonies/i); if (sample) { where.now = "samples"; await h.tap(sample, 600); tag(); }
  const reach = async () => { const t = h.q(MORE[app]); if (t) await h.tap(t, 150); };
  await reach();
  const names = [...new Set(h.buttons().map((b) => h.nameOf(b)).filter((n) => n && n.length < 70 && !SKIP.test(n)))];
  for (const n of names) {
    await reach(); const b = h.buttons().find((x) => h.nameOf(x) === n); if (!b) continue;
    where.now = `More › ${n}`; try { await h.tap(b, 200); } catch (e) {} tag();
    const inner = [...new Set(h.buttons().map((x) => h.nameOf(x)).filter((m) => m && m.length < 70 && !SKIP.test(m) && !names.includes(m)))].slice(0, 20);
    for (const m of inner) { const c = h.buttons().find((x) => h.nameOf(x) === m); if (!c) continue; where.now = `More › ${n} › ${m}`; try { await h.tap(c, 150); } catch (e) {} tag(); await h.back(); await reach(); const bb = h.buttons().find((x) => h.nameOf(x) === n); if (bb) { try { await h.tap(bb, 120); } catch (e) {} } }
    await h.back();
  }
  where.now = "back from the background"; h.pause(); await h.resume(600); tag();
  if (app === "corkbark") {
    where.now = "Govee Cloud key";
    try { h.w.localStorage.setItem("reptileroom/pref.goveeKey", "made-up-key"); } catch (e) {}
    tag();
  }
  const out = new Map();
  for (const r of h.net) { const k = `${r.how} ${r.method || "GET"} ${String(r.url).replace(/\?.*/, "?…")}`; if (!out.has(k)) out.set(k, { n: 0, where: r.where, body: r.body }); out.get(k).n++; }
  say(`\n===== ${app} ${store}: ${h.net.length} requests, ${out.size} distinct`);
  for (const [k, v] of out) say(`  ${k}  ×${v.n}  (first at: ${v.where})${v.body ? "  body: " + v.body : ""}`);
  const op = [...new Set(h.opened.map((u) => String(u).replace(/\?.*/, "?…").replace(/body=.*/, "body=…")))];
  say(`  pages / apps the person opens (Browser, links, mailto): ${op.length ? op.join(" | ") : "none"}`);
  await h.close();
}
(async () => {
  for (const app of ["siphon", "corkbark", "leaflitter"]) for (const store of ["play", "ios"]) await run(app, store);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "e9-network.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
