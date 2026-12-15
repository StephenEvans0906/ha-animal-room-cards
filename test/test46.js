// The Home Assistant link is hidden until unlocked: 7 taps on the build line, then the password.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot(files, launchUrl) {
  const listeners = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
    w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener(n, f) { listeners[n] = f; }, async getLaunchUrl() { return launchUrl ? { url: launchUrl } : null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  return { w, listeners, $: (id) => w.document.getElementById(id) };
}
const hidden = (el) => el.classList.contains("hidden");
const tap = (a, n) => { for (let i = 0; i < n; i++) a.$("build").click(); };
const ownerFile = (files) => Object.keys(files).find((k) => k.endsWith("owner.json"));

(async () => {
  const files = {};
  let a = await boot(files);
  assert.ok(hidden(a.$("hacard")) && hidden(a.$("unlock")) && hidden(a.$("syncline")), "hidden for everyone else");
  assert.strictEqual(a.$("imp_title").textContent, "Restore A Backup");
  tap(a, 6); assert.ok(hidden(a.$("unlock")), "six taps do nothing");
  tap(a, 1); assert.ok(!hidden(a.$("unlock")), "the seventh asks for the password");
  a.$("unlock_pw").value = "linguine"; a.$("unlock_go").click(); await tick();
  assert.ok(hidden(a.$("hacard")) && /Wrong password/.test(a.$("msg").textContent)); assert.ok(!ownerFile(files) || !files[ownerFile(files)]);
  a.$("unlock_no").click(); assert.ok(hidden(a.$("unlock")));
  tap(a, 7); a.$("unlock_pw").value = " fettuccine "; a.$("unlock_go").click(); await tick();
  assert.ok(!hidden(a.$("hacard")) && hidden(a.$("unlock")), "unlocked (capitals and spaces don't matter)");
  assert.ok(/unlocked/.test(a.$("msg").textContent)); assert.strictEqual(a.$("imp_title").textContent, "Import From Home Assistant");
  assert.ok(files[ownerFile(files)], "remembered on the phone");
  assert.ok(!/fettuccine/i.test(read("app/www/app.js") + read("app/www/index.html")), "the password itself isn't in the app");
  // still unlocked after closing and opening the app
  a = await boot(files);
  assert.ok(!hidden(a.$("hacard")), "stays unlocked");
  // seven taps again hides it
  tap(a, 7); await tick();
  assert.ok(hidden(a.$("hacard")) && !files[ownerFile(files)], "hidden again");
  // someone already signed in before this build keeps the link without unlocking
  const files2 = { "fishroom/ha-auth.json": J({ base: "https://x.ui.nabu.casa", refresh: "r", access: "a", expires: Date.now() + 9e5 }) };
  a = await boot(files2);
  assert.ok(!hidden(a.$("hacard")), "an existing sign-in keeps the link"); assert.ok(files2[ownerFile(files2)]);
  tap(a, 7); await tick(); assert.ok(!hidden(a.$("hacard")) && /Sign out/.test(a.$("msg").textContent), "can't hide it while signed in");
  // while the link is hidden, a sign-in link from outside (a web page can send one) does nothing at all
  const link = "io.github.stephenevans0906.fishroom://auth-callback?code=x&state=forged";
  a = await boot({}, link); await tick(100);
  await a.listeners.appUrlOpen({ url: link + "2" }); await tick();
  assert.ok(hidden(a.$("dataview")) && !a.$("msg").textContent.trim(), "a crafted link shows nothing: " + a.$("msg").textContent);
  console.log("test46 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
