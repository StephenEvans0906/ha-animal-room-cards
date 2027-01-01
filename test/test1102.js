// Reptile app Care Guide screen with the v2 list, in a fake browser: the More screen counts the species, the group chips
// include Caecilians (and filter), a species page shows its sources and the month checked, an old scientific name and a
// keeper's alias find the species, and "About" shows only on values not confirmed in two sources.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const WWW = path.join(__dirname, "../apps/reptile/www");
const DATA = require("../apps/reptile/www/rguide-data.js");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.__now = () => Date.parse("2026-12-25T15:00:00"); w.__noDownload = true; w.__reptileManualStart = true;
  w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); };
  for (const f of ["config.js", "reptilelogic.js", "rmodel.js", "rstore.js", "rapp.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
  await w.__reptileStart();
  const D = w.document, $ = (s) => D.querySelector(s);
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(30); };
  const type = async (id, v) => { const el = D.getElementById(id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(30); };
  await click('[data-act="tab"][data-t="more"]');
  const cnt = DATA.length;
  assert.ok(new RegExp(`for ${cnt.toLocaleString("en-US")} species`).test($("main").textContent), "the More screen gives the real species count");
  await click('[data-act="more:guide"]'); await sleep(30);
  assert.ok($('[data-act="ggroup"][data-g="Caecilian"]'), "a Caecilians chip");
  assert.strictEqual($('[data-act="ggroup"][data-g="Caecilian"]').textContent, "Caecilians");
  await click('[data-act="ggroup"][data-g="Caecilian"]');
  const rows = [...D.querySelectorAll("#glist [data-act=gshow]")];
  assert.strictEqual(rows.length, DATA.filter((e) => e.g === "Caecilian").length, "the chip filters to caecilians");
  await click('[data-act="ggroup"][data-g=""]');
  // a species page: sources and checked month
  await type("g_q", "Chamaeleo calyptratus");
  await click('#glist [data-act="gshow"]'); assert.strictEqual($("#shtitle").textContent, "Veiled Chameleon");
  const sheet = $(".sheet").textContent;
  assert.ok(/Sources: [A-Z][^·]+ · Checked Dec 2026/.test(sheet), sheet);
  const v = DATA.find((e) => e.id === "veiled-chameleon");
  for (const k of ["Day Temp", "Humidity Night", "Enclosure"]) {
    const f = { "Day Temp": "day", "Humidity Night": "rhN", Enclosure: "encl" }[k];
    const span = [...D.querySelectorAll(".sheet .kv span")].find((s) => s.textContent === k);
    assert.ok(span, k);
    assert.strictEqual(/^About |\(Approximate\)$/.test(span.nextElementSibling.textContent), v.unc.includes(f), k + " About only when unconfirmed");
  }
  await click('.sheet [data-act="close"]');
  // aliases a keeper types
  await type("g_q", "Blue Dart Frog"); assert.ok(/Blue Poison Dart Frog/.test(($("#glist .grow") || {}).textContent || ""), $("#glist").textContent.slice(0, 200));
  await type("g_q", "Litoria caerulea"); assert.ok(/White's Tree Frog/.test(($("#glist .grow") || {}).textContent || ""), $("#glist").textContent.slice(0, 200));
  console.log("test1102 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
