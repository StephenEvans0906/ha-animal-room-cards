// First Five Minutes (test497): on Siphon Free, nothing in the first run pushes Pro before the person has seen the app
// work (welcome, the setup, the Ready screen, the tour and the new tank: no "Pro" anywhere on screen), and the 3-tank
// limit reads as a friendly choice on day one: the sample tank doesn't count, the 4th tank's Add Another Tank opens the
// Pro box with the free alternative (archive a tank) and a way back to the tanks, and nothing is lost.
const assert = require("assert");
const { boot, tick } = require("./onb-boot");
(async () => {
  const e = await boot({}, { tipsSeen: false, pro: false });
  const shown = () => {
    const R = e.root(), c = e.w.document.createElement("div"); c.innerHTML = R.innerHTML; c.querySelectorAll("style").forEach((x) => x.remove());
    const app = [...e.w.document.querySelectorAll("body > *:not(.hidden)")].filter((x) => !["dataview", "prosheet", "tips"].includes(x.id)).map((x) => x.textContent).join(" ");
    return `${c.textContent} ${[...R.querySelectorAll("[aria-label]")].map((x) => x.getAttribute("aria-label")).join(" ")} ${app}`;
  };
  const noPro = (label) => assert.ok(!/\bPro\b|Upgrade|\$\d/.test(shown()), `${label}: ${(shown().match(/.{0,40}(\bPro\b|Upgrade|\$\d).{0,30}/) || [""])[0]}`);
  noPro("welcome");
  e.R("guidestart").click(); await tick(); noPro("step 1");
  e.R("gd_name").value = "One"; e.R("gdnext").click(); await tick(); noPro("step 2");
  e.root().querySelector('[data-gdpick="guppy"]').click(); await tick(); e.R("gdnext").click(); await tick(); noPro("step 3");
  e.R("gdnext").click(); await tick(500); noPro("ready");
  e.R("gddone").click(); await tick(400); noPro("tour");
  e.root().querySelector('#ov [data-wc="30"]').click(); await tick(500); noPro("first entry");
  for (let i = 0; i < 3 && e.R("coachnext"); i++) { e.R("coachnext").click(); await tick(300); }
  noPro("the new tank");
  // the sample next to them, then tanks 2 and 3 through Add Another Tank: all allowed (the sample doesn't count)
  e.card()._state.open = null; await e.render();
  e.w.document.dispatchEvent(new e.w.CustomEvent("siphon-sample-tank")); await tick(800);
  for (const n of ["Two", "Three"]) {
    e.card()._onbGuideOpen(); await tick();
    assert.strictEqual(e.card()._state.modal, "guide", `${n}: the setup opens`);
    e.R("gd_name").value = n; e.R("gdnext").click(); await tick(); e.R("gdskip").click(); await tick(); e.R("gdskip").click(); await tick(500);
    assert.ok(/Is Ready/.test(e.R("ov").textContent), `${n} saved`);
  }
  assert.strictEqual(e.recs("tanks").length, 4, "3 of yours and the sample");
  // the 4th: Add Another Tank → the friendly Pro box (not the setup), with archive as the free way
  e.R("gdanother").click(); await tick();
  const m = e.R("ov").textContent;
  assert.strictEqual(e.card()._state.modal, "prolimit");
  assert.ok(/Siphon Free covers 3 active tanks; planned ones don't count\. You have 3 active/.test(m), m);
  assert.ok(/archive a tank you no longer use/.test(m) && /Archived tanks keep all their history/.test(m), "the free way");
  assert.ok(e.R("gotanks") && e.R("getpro") && e.R("close"), "back to the tanks, Get Pro, ✕");
  e.R("gotanks").click(); await tick();
  assert.ok(!e.card()._state.modal, "back on the tanks");
  assert.strictEqual(e.recs("tanks").length, 4, "nothing changed");
  console.log("test497 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test497", err); process.exit(1); });
