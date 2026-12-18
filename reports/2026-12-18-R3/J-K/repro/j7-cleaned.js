// R3 re-check of J7: a normal upgrade sync (old sync memory kept) where Home Assistant holds a value Siphon must clean
// (Betta 5g / Betta count -3, edited in HA after the last sync). Is the "Cleaned" note shown, and is the plan honest?
// Run: node j7-cleaned.js   (needs out/ from build-old.js; REPO_NEW / REPO_OLD env)
const L = require("./lib.js");
const { OUT, J, P, tick, numbers, fakeHA, clone } = L;
const { bootApp } = require("./applib.js");
const fs = require("fs"), path = require("path");
const oldFiles = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
const oldHA = P(fs.readFileSync(path.join(OUT, "old-ha.json"), "utf8"));
(async () => {
  const res = [];
  for (const noState of [false, true]) {
    const h = clone(oldHA);
    const it = h.tanks.find((x) => x.summary === "Betta 5g"); const t = P(it.description);
    t.livestock.find((x) => x.name === "Betta").count = -3; t.updated = Date.now(); it.description = J(t);
    const ha = fakeHA(h);
    const f = {}; for (const [k, v] of Object.entries(oldFiles)) if (!(noState && k === "sync-state.json")) f[`fishroom/${k}`] = v;
    const app = await bootApp(f, ha); await app.idle();
    const plan = app.$("sync_plan").classList.contains("hidden") ? null : app.$("sp_text").textContent;
    if (plan) { app.$("sp_go").click(); await app.idle(); }
    await tick(4800); await app.idle();
    res.push({ scenario: noState ? "B first sync" : "A normal upgrade", plan, msg: app.$("msg").textContent.trim(), ha_detail: app.$("ha_detail").textContent, toasts: app.toasts, bettaPhone: numbers(app.phone())["Betta 5g / Betta"], bettaHA: numbers(ha.lists)["Betta 5g / Betta"] });
  }
  const txt = J(res, null, 1); console.log(txt); fs.writeFileSync(path.join(OUT, "j7-cleaned.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
