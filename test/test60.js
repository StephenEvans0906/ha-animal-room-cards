// Send Feedback: hidden until an address is set; then opens a mailto with the build and phone filled in, and says so.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot(files, launchUrl, pre) {
  const listeners = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
    w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener(n, f) { listeners[n] = f; }, async getLaunchUrl() { return launchUrl ? { url: launchUrl } : null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  if (pre) pre(w);
  w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  return { w, listeners, $: (id) => w.document.getElementById(id) };
}

(async () => {
  let { $ } = await boot({});
  assert.ok($("fbcard").classList.contains("hidden"), "no address set: Feedback card hidden");
  const tanks = J([{ id: "t1", name: "A" }]);
  const r = await boot({ "fishroom/tanks.json": tanks }, null, (w) => {
    w.SIPHON_FEEDBACK_EMAIL = "dev@example.com"; w.__openUrl = (u) => { w.__opened = u; };
    w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => ({ number: 77, commit: "abcdef1234", date: "2026-12-16", store: "play" }) }; throw new Error("x"); };
    Object.defineProperty(w.navigator, "userAgent", { value: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit", configurable: true });
  });
  ({ $ } = r); const w = r.w;
  assert.ok(!$("fbcard").classList.contains("hidden"), "address set: Feedback card shown");
  // a ⚠️ message is kept (on this phone only) and goes into the feedback email
  w.document.dispatchEvent(new w.CustomEvent("hass-notification", { detail: { message: "⚠️ Not Saved: disk full" } })); await tick();
  let opens = 0; const o = w.__openUrl; w.__openUrl = (u) => { opens++; o(u); };
  $("feedback").click(); $("feedback").click(); await tick();
  assert.strictEqual(opens, 1, "a double tap opens the email app once");
  const u = w.__opened; assert.strictEqual(u, w.__lastMailto); assert.ok(u && u.startsWith("mailto:dev@example.com?"), u);
  const q = new URLSearchParams(u.split("?")[1]);
  assert.strictEqual(q.get("subject"), "Siphon Feedback (Build 77)");
  const b = q.get("body");
  assert.ok(/Recent problems on this phone[\s\S]*⚠️ Not Saved: disk full/.test(b), "recent problems in the email");
  for (const s of ["Build 77 (abcdef1, Google Play)", "Android 14 · Pixel 8", "tanks ·"]) assert.ok(b.includes(s), `body has ${s}: ${b}`);
  assert.ok(/email app/i.test(w.document.body.textContent), "a toast says what happened");
  // a message after Cancel in the import preview is shown (not inside the preview that just closed)
  $("preview").classList.remove("hidden"); $("pcancel").focus(); $("pcancel").click(); await tick();
  assert.ok(!$("preview").contains($("msg")), "message not inside the closed preview"); assert.ok(/cancelled/i.test($("msg").textContent));
  // Replace Everything keeps a copy first: Undo Last Import (tap twice) puts the phone back
  {
    const files = { "fishroom/tanks.json": J([{ uid: "u1", summary: "Mine", status: "needs_action", description: J({ id: "t1", name: "Mine", updated: 1, v: 1 }) }]) };
    const { $, w } = await boot(files);
    const bk = J({ format: "fish-room-backup", version: 1, lists: { tanks: [{ summary: "Other", status: "needs_action", description: J({ id: "o1", name: "Other", updated: 1, v: 1 }) }], log: [], supplies: [], deleted: [] } });
    $("pasteopen").click(); $("pastetext").value = bk; $("pastego").click(); await tick();
    assert.strictEqual($("pgo").textContent, "Replace Everything");
    $("pgo").click(); await tick(150);
    assert.ok(/"Other"/.test(files["fishroom/tanks.json"]) && !/"Mine"/.test(files["fishroom/tanks.json"]), "replaced");
    assert.ok(/Undo Last Import is on this page/.test($("msg").textContent), $("msg").textContent);
    assert.ok(!$("restore").classList.contains("hidden") && $("restore").textContent === "↩️ Undo Last Import", $("restore").textContent);
    $("restore").click(); await tick(600); $("restore").click(); await tick(150);
    assert.ok(/restored to before the last import/.test($("msg").textContent), $("msg").textContent);
    assert.ok(/"Mine"/.test(files["fishroom/tanks.json"]) && !/"Other"/.test(files["fishroom/tanks.json"]), "back as before the import"); void w;
  }
  console.log("test60 ok");
  process.exit(0);
})().catch((e) => { console.error("FAIL test60", e); process.exit(1); });
