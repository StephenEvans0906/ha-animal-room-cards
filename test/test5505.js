// QA sweep (qa30) 6, Corkbark: the Log and Money lists' button says how many older entries it brings, "Show More (5 Older)",
// as Siphon's and Leaflitter's do; it said only "Show More (5)".
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed } = require("../scripts/reptile-store-shots.js");
(async () => {
  const h = await boot({}, Date.parse("2026-12-20T10:00:00"));
  await h.w.eval(`(${seed.toString()})()`); await sleep(50);
  await h.w.__reptile.db.save(); h.w.__reptile.refresh(); h.w.__reptile.render(); await sleep(50);
  await h.click('[data-act="tab"][data-t="log"]'); await sleep(50);
  const more = h.$$("button").map((b) => b.textContent.trim()).filter((t) => /^Show More/.test(t));
  assert.ok(more.length === 1 && /^Show More \(\d+ Older\)$/.test(more[0]), `Log: ${JSON.stringify(more)}`);
  await h.click('[data-act="tab"][data-t="money"]'); await sleep(50);
  const all = h.$$("button").find((b) => /See All Money/.test(b.textContent)); if (all) { all.click(); await sleep(50); }
  const m = h.$$("button").map((b) => b.textContent.trim()).filter((t) => /^Show More/.test(t));
  assert.ok(m.every((t) => /^Show More \(\d+ Older\)$/.test(t)), `Money: ${JSON.stringify(m)}`);
  assert.ok(!/Show More \(\$\{[^}]*\}\)/.test(require("fs").readFileSync(require("path").join(__dirname, "../apps/reptile/www/rapp.js"), "utf8")), "no bare count left in rapp.js");
  console.log(`test5505 ok: ${more[0]}${m.length ? ` · ${m[0]}` : ""}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
