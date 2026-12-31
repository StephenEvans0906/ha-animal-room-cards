// E1, What's New "seen" across store updates, Corkbark and Leaflitter on Google Play. Their Play builds all have
// versionName "1.0" (.github/workflows/roomapps-play.yml: VERSION_NAME "1.0"; docs/launch/releases.json: build 5 / 6 and
// 9 / 10 are both 1.0), while whatsnew.json has Play entries for 1.0.1 and 1.0.2. A phone that ran build 5 / 6 stored
// seenVersion "1.0"; the update to build 9 / 10 (or main) reports 1.0 again. Same phone on the App Store (1.0.1 → 1.0.2)
// as the control. REPO=<main checkout> node e1-whatsnew.js → OUT/out/e1-whatsnew.txt
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/e1w"), OUT = path.resolve(__dirname, "..");
const C = require("./cork-lib.js"), NB = require(path.join(__dirname, "iso-kit.js"))(REPO);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say("      " + extra); } };
const notes = (f) => JSON.parse(fs.readFileSync(path.join(REPO, f), "utf8"));
const arr = (n) => (Array.isArray(n) ? n : n.notes || []);
(async () => {
  // ---- Corkbark ----
  const CN = notes("apps/reptile/www/whatsnew.json");
  const cork = async (store, version, ls) => {
    const h = await C.boot(REPO, ls, Date.parse("2026-12-31T15:00:00"), { setup: (w) => {
      const build = { number: 9, commit: "25463a7", date: "2026-12-31", store, proForAll: true };
      w.fetch = async (u) => (String(u) === "build.json" ? { ok: true, json: async () => build } : String(u) === "whatsnew.json" ? { ok: true, json: async () => CN } : { ok: false });
      w.Capacitor = { isNativePlatform: () => true, getPlatform: () => (store === "ios" ? "ios" : "android"), Plugins: { App: { addListener() { return { remove() {} }; }, async getInfo() { return { id: "app.onemoretank.reptiles", version, build: "9" }; } }, CapacitorHttp: { async request() { return { status: 200, data: "{}" }; } } } };
    } });
    await sleep(400); return h;
  };
  const withAnimal = await (async () => { const h = await C.boot(REPO, {}, Date.parse("2026-12-28T10:00:00")); await h.addAnimal("Loki", { a_species: "Ball Python" }); return C.keepStore(h); })();
  for (const [store, from, to] of [["play", "1.0", "1.0"], ["ios", "1.0.1", "1.0.2"]]) {
    const h = await cork(store, to, { ...withAnimal, "corkbark/update.seenVersion": from });
    const card = h.$("#au_card");
    say(`Corkbark ${store}: seen ${from}, running ${to}: card ${card ? `"${card.querySelector("h2").textContent}"` : "none"}; seenVersion now ${h.w.localStorage.getItem("corkbark/update.seenVersion")}`);
    check(!!card, `Corkbark ${store === "play" ? "Google Play build 5 → build 9 (both versionName 1.0)" : "iPhone 1.0.1 → 1.0.2"}: the What's New card shows once (whatsnew.json has ${store} ${arr(CN).map((n) => n[store] || n.version).join(", ")})`);
    // More → What's New: the list's headings against the version the app says it is
    await h.tab("more"); const row = h.$('[data-act="whatsnew"]'); if (row) { row.click(); await sleep(300); }
    const list = h.w.document.querySelector(".au_box"); say(`   More → What's New: ${list ? [...list.querySelectorAll("h2,h3")].map((x) => x.textContent).join(" · ") : "(none)"}; More's footer: ${(h.$(".foot") || {}).textContent ? h.$(".foot").textContent.replace(/\s+/g, " ").trim().slice(0, 80) : ""}`);
  }
  // ---- Leaflitter ----
  const LN = notes("apps/isopod/src/whatsnew.json");
  for (const [store, from, to] of [["play", "1.0", "1.0"], ["ios", "1.0.1", "1.0.2"]]) {
    const h0 = await NB.boot({ freeColonies: 50, now: "2026-12-28T10:00:00" }); await h0.card._script("isopod_add", { species: "Dairy Cow", count: "30" }); await sleep(100);
    const ls = { "isopod/view": "list", "leaflitter/update.seenVersion": from };
    const h = await NB.boot({ freeColonies: 50, now: "2026-12-31T10:00:00", test: false, build: { store }, files: { ...h0.files }, ls, setup: (w) => {
      w.Capacitor.Plugins.App.getInfo = async () => ({ id: "app.onemoretank.isopods", version: to, build: "10" });
      w.Capacitor.Plugins.CapacitorHttp = { async request() { return { status: 200, data: "{}" }; } };
      if (store === "ios") w.Capacitor.getPlatform = () => "ios";
      const f0 = w.fetch; w.fetch = async (u) => (String(u) === "whatsnew.json" || /whatsnew\.json$/.test(String(u)) ? { ok: true, json: async () => LN } : f0(u));
    } });
    await sleep(500);
    const card = h.w.document.querySelector("#au_card");
    say(`Leaflitter ${store}: seen ${from}, running ${to}: card ${card ? `"${card.querySelector("h2").textContent}"` : "none"}; seenVersion now ${h.w.localStorage.getItem("leaflitter/update.seenVersion")}`);
    check(!!card, `Leaflitter ${store === "play" ? "Google Play build 6 → build 10 (both versionName 1.0)" : "iPhone 1.0.1 → 1.0.2"}: the What's New card shows once (whatsnew.json has ${store} ${arr(LN).map((n) => n[store] || n.version).join(", ")})`);
  }
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "e1-whatsnew.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
