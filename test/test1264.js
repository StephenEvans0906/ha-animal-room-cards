// QA night (test1264), the guide features after they met the rest of the apps:
// Siphon: 1. a kind of animal typed in the guide's search ("snail", "shrimp", "crayfish", "fish") offers those Browse
//   lists (the species search leaves such words out), and one opens the list with the search cleared
//   2. Use These Settings with freshwater and saltwater species in one tank sets nothing (no salinity target on a fresh
//   tank): it says why, offers no button, and a save is refused
// Corkbark: 3. Compare shows the species page's "About" / "(Approximate)" marks, and "differs" compares the values
//   4. typing in Compare's search box isn't typing to lose (tap outside or Back just closes it)
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const type = async (h, id, v) => { const q = h.R(`#${id}`); assert.ok(q, `#${id} is there`); q.value = v; q.dispatchEvent(new h.w.Event("input")); await h.tick(); };
(async () => {
  const h = await boot({ extra: EXTRA });
  ok(await h.send("fish_tank_update", { add: true, tank: "Neon Box", changes: { group: "Fish", volume: 20, waterParams: [{ k: "temp", lo: 72, hi: 80 }], livestock: [{ name: "Neon Tetras", count: 10, species: "neon-tetra" }] } }));
  await h.tick(150);
  await h.tap("#appmenu"); await h.tap("#sgdopen");
  // 1. kinds of animal
  for (const [q, keys] of [["snail", ["sp-snail"]], ["Snails", ["sp-snail"]], ["shrimp", ["sp-shrimp"]], ["crayfish", ["sp-crab"]], ["frog", ["sp-amph"]], ["fish", ["sp-fresh", "sp-salt", "sp-brackish"]]]) {
    await type(h, "sgdq", q);
    const got = h.RA("#sgdres [data-sgdgrp]").map((b) => b.dataset.sgdgrp);
    assert.deepStrictEqual(got, keys, `"${q}" offers ${keys}`);
    assert.ok(!/Nothing in the guide matches/.test(h.sq(h.R("#sgdres").textContent)), `"${q}" isn't "nothing matches"`);
  }
  await type(h, "sgdq", "mystery snail");
  assert.ok(h.RA("#sgdres [data-sgdgo]").length && h.R('#sgdres [data-sgdgrp="sp-snail"]'), "a species name with a kind: its species and the list");
  await type(h, "sgdq", "snail");
  assert.ok(/^All Snails \(\d+\)$/.test(h.sq(h.R("[data-sgdgrp]").textContent)), h.sq(h.R("[data-sgdgrp]").textContent));
  await h.tap('[data-sgdgrp="sp-snail"]');
  assert.strictEqual(h.R('[data-sgdbr="sp-snail"]').getAttribute("aria-pressed"), "true", "the Snails list is open");
  assert.strictEqual(h.R("#sgdq").value, "", "with the search cleared");
  assert.ok(h.RA(".sgdbody [data-sgdgo]").length > 5);
  // 2. a clownfish on the neon tank
  await type(h, "sgdq", "ocellaris");
  await h.tap('[data-sgdgo="sp:ocellaris-clownfish"]');
  await h.tap("#sgduseopen");
  const neon = h.RA("[data-sgdtank]").find((b) => /Neon Box/.test(b.textContent));
  await h.tap(neon);
  const body = h.sq(h.R(".sgdbody").textContent);
  assert.ok(/Nothing To Set/.test(body) && /Freshwater and saltwater species can't share a tank/.test(body) && !h.R("#sgdset"), body.slice(0, 300));
  const plan = h.w.ARC.GUIDE.usePlan(h.card(), h.card()._model().tanks.find((t) => t.name === "Neon Box"), "ocellaris-clownfish");
  assert.ok(plan.mixed && !plan.change && !plan.rows.length, "the plan sets nothing");
  assert.ok(!h.recs("tanks").find((x) => x.d.name === "Neon Box").d.waterParams.some((p) => p.k === "sg"), "no salinity on the fresh tank");

  // 3-4. Corkbark
  const G = require("../apps/reptile/www/rguide.js"); G.data();
  const pageOf = (e) => Object.fromEntries(G.card(e));
  let marked = 0;
  for (const x of G.data().slice(0, 120)) {
    const y = G.byId("ball-python"), rs = G.compare(x, y), pg = pageOf(x);
    for (const [label, key] of [["Day Temp", "Day Temp"], ["Night Temp", "Night Temp"], ["Diet", "Diet"]]) { const r = rs.find((z) => z.label === label); if (pg[key]) { assert.strictEqual(r.a, pg[key], `${x.id} ${label}`); if (/^About |\(Approximate\)$/.test(r.a)) marked++; } }
  }
  assert.ok(marked > 10, `Compare carries the marks (${marked})`);
  const { boot: rboot } = require("./reptile-app-rig.js");
  const fs = require("fs"), path = require("path"), RW = path.join(__dirname, "../apps/reptile/www");
  const t = await rboot({}, undefined, (w) => { w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(RW, f), "utf8")); }; });
  const w = t.w;
  await t.click('[data-act="tab"][data-t="more"]');
  await t.click('[data-act="more:guide"]');
  for (let i = 0; i < 40 && !t.$("#g_q"); i++) await t.sleep(50);
  t.fill("g_q", "Ball Python"); t.$("#g_q").dispatchEvent(new w.Event("input", { bubbles: true }));
  for (let i = 0; i < 40 && !t.$('#glist [data-act="gshow"]'); i++) await t.sleep(50);
  await t.click('#glist [data-act="gshow"]');
  const cmp = t.$('[data-act="gcompare"]');
  assert.ok(cmp, "a Compare button on the species page");
  await t.click(cmp);
  assert.ok(t.$("#gc_q"), "Compare's search box");
  t.fill("gc_q", "corn"); t.$("#gc_q").dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.strictEqual(w.__reptileBack(), true);
  assert.ok(!/Throw Away/.test(t.toast()), `Back after a search isn't a discard warning (${t.toast()})`);
  console.log("test1264 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
