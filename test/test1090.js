// test1090: More → "More From One More Tank Studio": Corkbark and Leaflitter with their own icons (shipped in
// app/www/studio, so nothing is missing offline), each opening its store page (E3 #9: both are live), plus Visit One More Tank Studio,
// which opens the studio page in the in-app browser, says so when the phone is offline, and says so when it fails.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: false });
  const { $, w, tap, sq } = h;
  await tap($("nav_more"));
  const home = $("morehome");
  const head = home.querySelector("#studiohead");
  assert.ok(head && sq(head.textContent) === "More From One More Tank Studio", "the group heading");
  assert.strictEqual(home.querySelector(".mstudio").getAttribute("aria-labelledby"), "studiohead");
  for (const [id, name, sub] of [["corkbark", "Corkbark", "For Reptiles And Amphibians"], ["leaflitter", "Leaflitter", "For Isopod Colonies"]]) {
    const row = $(`studio_${id}`);
    assert.ok(row && h.shown(row), `${name} row shows`);
    assert.strictEqual(sq(row.querySelector(".t").textContent), name);
    assert.strictEqual(sq(row.querySelector(".s").textContent), sub);
    assert.ok(!row.querySelector(".soon") && row.tagName === "BUTTON", `${name}: a button to its store page, not Coming Soon`);
    const seen = []; w.__openUrl = (u) => seen.push(u);
    await tap(row, 600);
    assert.deepStrictEqual(seen, [`https://play.google.com/store/apps/details?id=app.onemoretank.${id === "corkbark" ? "reptiles" : "isopods"}`], `${name}: opens Google Play`);
    assert.ok(new RegExp(`Opening ${name} On Google Play`).test(h.toast()), `${name}: says so (${h.toast()})`);
    delete w.__openUrl;
    const img = row.querySelector("img");
    assert.strictEqual(img.getAttribute("src"), `studio/${id}-128.png`, `${name}: icon is local`);
    assert.strictEqual(img.getAttribute("alt"), "", `${name}: icon is decorative (the name is beside it)`);
    const file = path.join(__dirname, "..", "app/www", img.getAttribute("src"));
    assert.ok(fs.existsSync(file) && fs.readFileSync(file).slice(1, 4).toString() === "PNG", `${name}: icon file ships in the app`);
  }
  // nothing in More's studio rows comes from the network
  for (const el of home.querySelectorAll("img")) assert.ok(!/^(https?:)?\/\//.test(el.getAttribute("src")), "no remote images");
  const btn = $("studioopen");
  assert.ok(btn && btn.tagName === "BUTTON" && sq(btn.querySelector(".t").textContent) === "Visit One More Tank Studio");
  // opens the studio page in the in-app browser
  const opened = [];
  w.Capacitor.Plugins.Browser.open = async ({ url }) => { opened.push(url); };
  await tap(btn, 600);
  assert.deepStrictEqual(opened, ["https://stephenevans0906.github.io/ha-animal-room-cards/studio.html"]);
  assert.ok(!$("dataview").hasAttribute("data-grp"), "stays on More's list");
  // offline: says so, opens nothing
  Object.defineProperty(w.navigator, "onLine", { value: false, configurable: true });
  await tick(600); await tap($("studioopen"), 100);
  assert.strictEqual(opened.length, 1, "nothing opened offline");
  assert.ok(/You're Offline: The Studio Page Opens Once You're Back Online/.test(h.toast()), `offline toast (${h.toast()})`);
  // online again but the browser fails: says so
  Object.defineProperty(w.navigator, "onLine", { value: true, configurable: true });
  w.Capacitor.Plugins.Browser.open = async () => { throw new Error("no browser"); };
  await tick(600); await tap($("studioopen"), 100);
  assert.ok(/Couldn't Open The Studio Page: no browser/.test(h.toast()), `failure toast (${h.toast()})`);
  // the page it links to exists in the site
  assert.ok(fs.existsSync(path.join(__dirname, "..", "site/studio.html")), "site/studio.html exists");
  console.log("test1090 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
function tick(ms) { return new Promise((r) => setTimeout(r, ms)); }
