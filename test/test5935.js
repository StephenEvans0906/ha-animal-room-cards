// Fractions where a number is asked (test5935; s-planted, Dec 30 2026: "1/2" tsp was refused twice in a regular dose,
// and an extra "1/16" tsp of KH2PO4 was refused as "up to 3 decimals"). "1/2", "1/16", "1 1/2" and "1-1/2" read as their
// value (to 4 decimals) in every box that takes decimals: ARC.readNum (Siphon and Leaflitter) and Corkbark's boxes. A
// whole-number box (How Many, days) and a price still refuse them; "1/0" and "1 5" are still not numbers.
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  const R = await rig({ "fishroom/tanks.json": J([tank("u-p", "75 Planted", {})]) }, true), h = R.h, c = R.c, A = h.w.ARC;
  const n = (t, k = "pos") => A.readNum(t, k, "Amount");
  assert.strictEqual(n("1/2").v, 0.5); assert.strictEqual(n("1/16").v, 0.0625); assert.strictEqual(n("1 1/2").v, 1.5); assert.strictEqual(n("1-1/2").v, 1.5); assert.strictEqual(n(" 3 / 4 ").v, 0.75);
  assert.strictEqual(n("1/3").v, 0.333, "to the box's 3 decimals, so it can be typed back in (Duet E10 #9)");
  assert.strictEqual(n("1/2", "value").v, 0.5, "a value box too");
  assert.ok(n("1/0").err, "1/0 is not a number"); assert.ok(n("1 5").err, "two numbers aren't a fraction");
  assert.ok(n("1/2", "count").err && /Whole Number/.test(n("1/2", "count").err), "How Many still wants a whole number");
  assert.ok(n("1/2", "money").err, "a price isn't a fraction");
  assert.ok(/3 Decimals/.test(n("0.06251").err || ""), "typed decimals keep their limit");
  // a Dose logged with 1/2 tsp
  Object.assign(c()._state, { open: "u-p", modal: null, ev: "dose", ttab: "log" }); c()._skipIds = /^(f_|fnote$|ftime$)/; await h.render();
  R.type(h.R("#f_what"), "EI Macros"); R.type(h.R("#f_amount"), "1/2"); if (h.R("#f_unit")) R.type(h.R("#f_unit"), "tsp");
  await h.tap("#logbtn", 400);
  const e = h.recs("log").map((x) => x.d).filter((d) => d.type === "dose").pop();
  assert.ok(e && +e.amount === 0.5, `Siphon: the dose is 0.5 (${J(e)}; ${h.toast()})`);
  console.log("ok - Siphon / Leaflitter (ARC.readNum): fractions read where decimals are asked");
  // Corkbark
  {
    const { item, boot, act, sherr, sleep } = require("./corkbark-d9-rig.js");
    const gecko = item("Pip", { id: "pip", name: "Pip", species: "Leopard Gecko", group: "lizard", feedDays: 2, acquired: "2026-12-01", added: "2026-12-01", updated: 1, v: 1 }, "u-pip");
    const T = await boot({ "reptileroom/animals.json": J([gecko]), "reptileroom/settings.json": J({ pro: true }) });
    const logIt = async (kind, fill) => { await act(T, "close"); await act(T, "log", { kind, id: "pip" }); for (const [k, v] of Object.entries(fill)) T.fill(k, v); T.$('#sheethost [data-act="save"]').click(); await sleep(100); return sherr(T); };
    const last = () => JSON.parse(T.R.db.lists.log[T.R.db.lists.log.length - 1].description);
    assert.strictEqual(await logIt("med", { f_what: "Baytril", f_dose: "1/2" }), ""); assert.strictEqual(last().doseMl, 0.5);
    assert.strictEqual(await logIt("weight", { f_g: "45 1/2" }), ""); assert.strictEqual(last().grams, 45.5);
    assert.ok(/Enter A Number/.test(await logIt("weight", { f_g: "1 5" })), "Corkbark: 1 5 still refused");
    console.log("ok - Corkbark: fractions read in its number boxes");
  }
  console.log("test5935 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
