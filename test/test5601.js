// test5601 (iPad prep, docs/launch/ipad.md): on an iPad the three apps name the iPad, not a phone. The shared kit
// (apps/shared/appkit.js: deviceKind, deviceText, deviceWords) tells an iPad from an iPhone (an iPad's WebView says
// "Macintosh" with a touch screen), rewrites the apps' fixed phrases ("On This Phone" → "On This iPad", "Phone Data" →
// "iPad Data", "another phone" → "another device", the iPhone build's "this iPhone" → "this iPad") in the page and in a
// card's shadow root, now and as they change, and leaves alone Android, an iPhone, the dashboard and whatever is typed.
const fs = require("fs"), path = require("path"), assert = require("assert");
const { JSDOM } = require("jsdom");
const KIT = fs.readFileSync(path.join(__dirname, "../apps/shared/appkit.js"), "utf8");
const IPAD_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const flush = () => new Promise((r) => setTimeout(r, 30));

function page({ platform = "ios", ua = IPAD_UA, touch = 5, cardsOnly = false, body = "" } = {}) {
  const dom = new JSDOM(`<!doctype html><html><body>${body}</body></html>`, { runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  Object.defineProperty(w.navigator, "userAgent", { value: ua, configurable: true });
  Object.defineProperty(w.navigator, "maxTouchPoints", { value: touch, configurable: true });
  if (platform) w.Capacitor = { getPlatform: () => platform };
  if (cardsOnly) w.APPKIT_CARDS_ONLY = true;
  w.eval(KIT);
  return w;
}

(async () => {
  // 1. which device
  assert.strictEqual(page().APPKIT.deviceKind(), "ipad", "iOS + Macintosh + touch: an iPad");
  assert.strictEqual(page({ ua: "Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X)" }).APPKIT.deviceKind(), "ipad", "an iPad that says iPad");
  assert.strictEqual(page({ touch: 0 }).APPKIT.deviceKind(), "mac", "no touch screen: a Mac running the iPad app");
  assert.strictEqual(page({ ua: IPHONE_UA }).APPKIT.deviceKind(), "phone", "an iPhone keeps its words");
  assert.strictEqual(page({ platform: "android", ua: "Mozilla/5.0 (Linux; Android 15; SM-X710) AppleWebKit" }).APPKIT.deviceKind(), "phone", "Android (a tablet too) keeps its words");
  assert.strictEqual(page({ platform: null }).APPKIT.deviceKind(), "phone", "a browser (no Capacitor) keeps its words");
  assert.strictEqual(page({ cardsOnly: true }).APPKIT.deviceKind(), "phone", "the dashboard add-on (APPKIT_CARDS_ONLY) never changes Home Assistant's page");

  // 2. the phrases
  const K = page().APPKIT, t = (s, k = "ipad") => K.deviceText(s, k);
  const CASES = [
    ["On This Phone", "On This iPad"], ["Backup & Phone Data", "Backup & iPad Data"], ["Phone Reminders", "iPad Reminders"],
    ["Phone reminders when a water change is due", "iPad reminders when a water change is due"],
    ["Your data stays on this phone.", "Your data stays on this iPad."],
    ["Replaces everything on this phone with the backup's content.", "Replaces everything on this iPad with the backup's content."],
    ["To move everything to another phone, use Export", "To move everything to another device, use Export"],
    ["Moving From Another Phone? Restore A Backup", "Moving From Another Device? Restore A Backup"],
    ["Marked Arrived On Two Phones", "Marked Arrived On Two Devices"],
    ["A new phone restores from it.", "A new device restores from it."],
    ["the folder your old phone backed up to", "the folder your old device backed up to"],
    ["A phone notification on days when a feed is due", "An iPad notification on days when a feed is due"],
    ["The App Store isn't available on this iPhone", "The App Store isn't available on this iPad"],
    ["part of this iPhone's own iCloud Backup: a new iPhone set up from it", "part of this iPad's own iCloud Backup: a new iPad set up from it"],
    ["your build, iOS version, iPhone model", "your build, iOS version, iPad model"],
    ["This Phone's Photo", "This iPad's Photo"],
    ["✅ Phone restored to before the last import: 3 tanks", "✅ iPad restored to before the last import: 3 tanks"],
    ["Signed out. Phone data is unchanged.", "Signed out. iPad data is unchanged."],
    ["Phone Feature", "iPad Feature"], ["iOS 18 · Unknown Phone", "iOS 18 · Unknown Device"],
  ];
  for (const [a, b] of CASES) assert.strictEqual(t(a), b, a);
  assert.strictEqual(t("Your data stays on this phone.", "mac"), "Your data stays on this Mac.", "a Mac is named too");
  for (const s of ["Telephone 555-0100", "smartphone", "Phoneix Tank", "Siphon", "headphones", "Backup Phone", "a new Android phone"]) assert.strictEqual(t(s), s, "left alone: " + s);
  for (const [a] of CASES) assert.strictEqual(t(a, "phone"), a, "phone: unchanged");
  assert.strictEqual(t(t(CASES[0][0])), "On This iPad", "twice is the same as once");

  // 3. in the page: text, labels and placeholders now and later, a card's shadow root, never a text box or a text area
  const w = page({ body: '<h2>On This Phone</h2><button aria-label="Open Phone Data">x</button><input id="i" placeholder="Name this phone" value="this phone"><textarea id="ta">moved from this phone</textarea><div contenteditable id="ce">this phone</div><div id="host"></div>' });
  await flush(); // (the kit watches the document once it has loaded)
  const d = w.document;
  if (d.readyState === "loading") await new Promise((r) => d.addEventListener("DOMContentLoaded", r));
  w.APPKIT.watch(d); await flush();
  assert.strictEqual(d.querySelector("h2").textContent, "On This iPad");
  assert.strictEqual(d.querySelector("button").getAttribute("aria-label"), "Open iPad Data");
  assert.strictEqual(d.getElementById("i").getAttribute("placeholder"), "Name this iPad", "a placeholder is a label");
  assert.strictEqual(d.getElementById("i").value, "this phone", "what's in a text box stays");
  assert.strictEqual(d.getElementById("ta").value, "moved from this phone", "a text area's text stays (it is saved as typed)");
  assert.strictEqual(d.getElementById("ce").textContent, "this phone", "an editable area stays");
  const p = d.createElement("p"); p.textContent = "Restore on a new phone"; d.body.appendChild(p); await flush();
  assert.strictEqual(p.textContent, "Restore on a new device", "text added later");
  p.firstChild.data = "Phone Reminders: Off"; await flush();
  assert.strictEqual(p.textContent, "iPad Reminders: Off", "text changed later");
  d.querySelector("button").setAttribute("aria-label", "Phone Reminders"); await flush();
  assert.strictEqual(d.querySelector("button").getAttribute("aria-label"), "iPad Reminders", "a label changed later");
  const sr = d.getElementById("host").attachShadow({ mode: "open" });
  sr.innerHTML = "<div class='k-toast'>✅ Saved On This Phone</div>"; w.APPKIT.watch(sr); await flush();
  assert.strictEqual(sr.querySelector("div").textContent, "✅ Saved On This iPad", "a card's shadow root (Siphon, Leaflitter)");
  sr.innerHTML = "<span>Backup & Phone Data</span>"; await flush();
  assert.strictEqual(sr.querySelector("span").textContent, "Backup & iPad Data", "and its next drawing");

  // 4. an iPhone and Android: nothing rewritten
  for (const o of [{ ua: IPHONE_UA }, { platform: "android", ua: "Android" }]) {
    const x = page({ ...o, body: "<h2>On This Phone</h2>" }); x.APPKIT.watch(x.document); await flush();
    assert.strictEqual(x.document.querySelector("h2").textContent, "On This Phone", JSON.stringify(o));
  }

  // 5. each app's kit copy is the one file, and all three watch their pages through it (Corkbark: its document, Siphon and
  // Leaflitter: the card's shadow root too)
  const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
  assert.ok(/APPKIT\.watch\(card\.shadowRoot\)/.test(read("app/www/app.js")) && /APPKIT\.watch\(card\.shadowRoot\)/.test(read("apps/isopod/src/isoapp.js")), "Siphon and Leaflitter watch the card");
  assert.ok(/<script src="appkit\.js"><\/script>/.test(read("apps/reptile/www/index.html")), "Corkbark loads the kit (its document is watched as it loads)");
  // Siphon's Send Feedback names an iPad as an iPad
  const IOS = require("../app/www/ios.js");
  assert.strictEqual(IOS.phone(IPAD_UA, 5), "iOS ? · iPad");
  assert.strictEqual(IOS.phone("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)"), "iOS 18.7 · iPhone");
  assert.ok(read("app/www/app.js").includes("IOS.phone(ua, navigator.maxTouchPoints)"));
  console.log("ok test5601");
})().catch((e) => { console.error(e); process.exit(1); });
