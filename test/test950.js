// Isopod app (test950): the app is its own folder and leaves Siphon and the dashboard as they were. The dashboard card draws
// the same page whether or not the app layout is loaded; Siphon's app/ build copies no Isopod app file and its APK workflow
// doesn't build on Isopod app changes; the app's name and ID live only in apps/isopod/app.config.json; the build copies the
// shared files without editing them and writes only inside apps/isopod.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const { JSDOM } = require("jsdom");
const { check, done, read, ROOT } = require("./iso-boot.js");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const bin = (n, d, st = "needs_action") => ({ uid: n, summary: n, status: st, description: JSON.stringify(d) });
const DATA = {
  "todo.isopods": [bin("Rubber Ducky", { id: "b1", count: 40, added: "2026-12-01", last_care: "2026-12-14", problem: "Dec 20: Mites" }), bin("Dairy Cow", { id: "b2", count: "20-30", added: "2026-11-02", archived: true }, "completed")],
  "todo.isopod_log": [{ uid: "l1", summary: "Dec 20 · Rubber Ducky · Sold 5 · $20", status: "needs_action", description: JSON.stringify({ type: "event", id: "e1", date: "2026-12-20", sortKey: Date.parse("2026-12-20T19:00:00Z"), species: "Rubber Ducky", event: "Sold", qty: 5, price: 20 }) }],
};
async function dashboard(withLayout) {
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window, RD = w.Date, t0 = RD.now(), fixed = Date.parse("2026-12-24T17:00:00Z");
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", ...(withLayout ? ["apps/isopod/src/isolayout.js"] : []), "cards/isopod-room-card.js"]) w.eval(read(f));
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
  c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
  await tick(120);
  const html = c.shadowRoot.innerHTML;
  c.shadowRoot.querySelector('[data-open="Rubber Ducky"]').click(); await tick(60);
  return { html, popup: c.shadowRoot.innerHTML, hasLayout: !!(w.ARC && w.ARC.ISOAPP) };
}
(async () => {
  const a = await dashboard(false), b = await dashboard(true);
  check(b.hasLayout && !a.hasLayout, "the layout file was loaded in one run only");
  check(a.html === b.html && a.html.length > 2000, "dashboard page is the same with the app layout loaded");
  check(a.popup === b.popup, "dashboard bin popup is the same with the app layout loaded");
  check(!/iso-app|iso-nav|iso-fab/.test(b.html + b.popup), "no app layout markup on the dashboard");

  // Siphon (app/) knows nothing of the Isopod app
  const copyCard = read("app/scripts/copy-card.js"), apk = read(".github/workflows/apk.yml");
  check(!/isopod/i.test(copyCard), "Siphon's copy-card.js copies no isopod file");
  check(!/apps\/isopod|isopod/i.test(apk.split("\n").find((l) => /paths:/.test(l)) || ""), "Siphon's APK workflow doesn't build on isopod changes");
  const appFiles = cp.execSync("git ls-files app", { cwd: ROOT }).toString().split("\n").filter((f) => /\.(js|html|json|java|xml|gradle)$/.test(f));
  // (a sister app's Google Play page in More From One More Tank Studio is a store link, not a reference to its code: E3 #9)
  check(appFiles.every((f) => !/apps\/isopod|IsoHass|ISOAPP|IsoScripts|onemoretank/.test(fs.readFileSync(path.join(ROOT, f), "utf8").replace(/https:\/\/play\.google\.com\/store\/apps\/details\?id=app\.onemoretank\.(isopods|reptiles)/g, ""))), "no file under app/ refers to the Isopod app");
  const iw = read(".github/workflows/isopod-apk.yml");
  check(/claude\/app-isopod|apps\/isopod/.test(iw) && !/app-latest|play-latest/.test(iw.replace(/#.*$/gm, "")), "the Isopod workflow publishes only its own release");

  // one config place for the name and the app ID
  const cfg = JSON.parse(read("apps/isopod/app.config.json"));
  check(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(cfg.appId) && cfg.appName && cfg.freeColonies > 0, "app.config.json has the ID, name and free limit");
  const own = cp.execSync("git ls-files apps/isopod", { cwd: ROOT }).toString().split("\n").filter((f) => f && !/app\.config\.json$|package-lock\.json$|store\/|\.md$/.test(f));
  check(own.every((f) => !fs.readFileSync(path.join(ROOT, f), "utf8").includes(cfg.appId)), "the app ID is written only in app.config.json");

  // the build copies the shared files as they are and writes only inside apps/isopod
  const before = cp.execSync("git status --porcelain --ignored -- app cards", { cwd: ROOT }).toString();
  cp.execSync("node apps/isopod/scripts/build.js", { cwd: ROOT, env: { ...process.env, BUILD_NUMBER: "12" } });
  const after = cp.execSync("git status --porcelain --ignored -- app cards", { cwd: ROOT }).toString();
  check(before === after, "building the Isopod app changes nothing under app/ or cards/");
  const www = path.join(ROOT, "apps/isopod/www");
  check(read("apps/isopod/www/lib/isopod-room-card.js") === read("cards/isopod-room-card.js") && read("apps/isopod/www/lib/store.js") === read("app/www/store.js"), "shared files are copied unchanged");
  const ac = read("apps/isopod/www/appconfig.js"), capc = JSON.parse(read("apps/isopod/capacitor.config.json"));
  check(/"number": 12/.test(ac) && /"test": true/.test(ac) && capc.appId === cfg.appId && capc.webDir === "www", "appconfig.js and capacitor.config.json come from app.config.json");
  const html = read("apps/isopod/www/index.html");
  check([...html.matchAll(/<script src="([^"]+)"/g)].every((m) => fs.existsSync(path.join(www, m[1]))), "every script the page loads is in www");
  // no Home Assistant password or token anywhere in the app
  check(own.every((f) => !/password\s*[:=]\s*["'][^"']+["']|Bearer [A-Za-z0-9]/.test(fs.readFileSync(path.join(ROOT, f), "utf8"))), "no password or token in the app's files");
  done("test950");
})().catch((e) => { console.error(e); process.exit(1); });
