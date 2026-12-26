// D2 self-test: plant damage of each kind the new invariants look for, in a short session of each app, and check that the
// invariant catches it. REPO=<checkout> node selftest.js   (prints one line per planted fault: CAUGHT or MISSED)
const path = require("path");
const out = [];
const say = (app, what, fails, inv) => { const hit = fails.some((f) => f.inv === inv); out.push(`${hit ? "CAUGHT" : "MISSED"}  ${app}: ${what} (${inv})${hit ? "" : ` got ${JSON.stringify(fails.map((f) => f.inv))}`}`); };
async function checkWith(F, S, mutate) {
  const before = F.app ? F.app.snap(S) : S.snap();
  const undo = await mutate();
  const after = F.app ? F.app.snap(S) : S.snap();
  const fails = []; const Fn = (inv, msg) => fails.push({ inv, msg });
  S.silent = []; S.taps = S.taps || []; S.intent = S.intent || {}; S.extraFails = [];
  if (F.app) F.app.check(S, before, after, Fn); else F.checkNew(S, before, after, Fn);
  if (undo) undo();
  return fails;
}
(async () => {
  // ---- Corkbark ----
  {
    const F = require("./corkbark/fuzz.js");
    const S = await F.runTrace(5, F.traceOf(5, 60), { keepOpen: true });
    S.intent = {}; S.taps = [];
    const R = S.h.R, m = R.model;
    say("corkbark", "Money All Time In off by $1", await checkWith(F, S, async () => { const o = m.money.all.in; m.money.all.in = o + 1; return () => { m.money.all.in = o; }; }), "money");
    if (m.freezer.length) say("corkbark", "a freezer count off by 1", await checkWith(F, S, async () => { const o = m.freezer[0].count; m.freezer[0].count = o + 1; return () => { m.freezer[0].count = o; }; }), "freezer");
    else out.push("SKIPPED corkbark freezer (no freezer item in the session)");
    say("corkbark", "an animal gone from the phone", await checkWith(F, S, async () => { const ls = S.h.w.localStorage, k = "reptileroom/animals.json", o = ls.getItem(k); const a = JSON.parse(o); a.pop(); ls.setItem(k, JSON.stringify(a)); R.db.lists.animals.pop(); return null; }), "lost");
    S.h.close();
  }
  // ---- Leaflitter ----
  {
    const F = require("./leaflitter/fuzz.js");
    const S = await F.runTrace(5, F.traceOf(5, 60), { keepOpen: true });
    S.intent = {}; S.taps = [];
    const c = S.h.card, om = c._model.bind(c);
    say("leaflitter", "Money In off by $1", await checkWith(F, S, async () => { c._model = () => { const m = om(); m.money.sales = [...m.money.sales, { price: 1, date: "2026-05-01", qty: 1 }]; return m; }; return () => { c._model = om; }; }), "money");
    say("leaflitter", "a bin count of -3", await checkWith(F, S, async () => { const f = S.h.files, k = "fishroom/tanks.json", a = JSON.parse(f[k]); const d = JSON.parse(a[0].description); d.count = -3; a[0].description = JSON.stringify(d); f[k] = JSON.stringify(a); return null; }), "count");
    S.h.close();
  }
  // ---- Siphon ----
  {
    const F = require("./siphon/fuzz.js");
    // a session with a bottle and a pump line, through the fuzzer's own actions
    const t = [{ a: "addTank", s: 11 }, { a: "bottle", s: 1 }, { a: "bottle", s: 2 }, { a: "bottle", s: 3 }, { a: "autodose", s: 4 }, { a: "autodose", s: 5 }, { a: "autodose", s: 6 }, { a: "sale", s: 7 }, { a: "purchase", s: 8 }];
    const S = await F.runTrace(7, t, { keepOpen: true });
    const c = S.card();
    await c._hass.callService("todo", "add_item", { entity_id: "todo.fish_supplies", item: "Easy Green", description: JSON.stringify({ id: "sup-easygreen", qty: 1, unit: "bottles", size: 500, sizeU: "mL", ml0: 500, mlAt: S.env.now - 86400000 * 3, mlDay: new Date(S.env.now - 86400000 * 3).toISOString().slice(0, 10) }) });
    await new Promise((r) => setTimeout(r, 80));
    const om = c._model.bind(c);
    const run = async (mut) => { const before = S.snap(); const fails = []; const back = mut(); S.lastSnap = before; F.NEW.newCheck(S, before, S.snap(), (inv, msg) => fails.push({ inv, msg })); back(); return fails; };
    const sup = om().supplies.find((x) => x.mlLeft != null);
    if (sup) say("siphon", `${sup.name}: mL Left off by 5`, await run(() => { c._model = () => { const m = om(); m.supplies = m.supplies.map((x) => (x.uid === sup.uid ? { ...x, mlLeft: x.mlLeft + 5 } : x)); return m; }; return () => { c._model = om; }; }), "ml-left");
    else out.push("SKIPPED siphon mL Left (no bottle in the session)");
    say("siphon", "Money In off by $1", await run(() => { c._model = () => { const m = om(); m.money = { ...m.money, moneySales: [...m.money.moneySales, { price: 1, date: "2026-05-01", qty: 1 }] }; return m; }; return () => { c._model = om; }; }), "money");
    S.h.close();
  }
})().then(() => { console.log(out.join("\n")); process.exit(0); }).catch((e) => { console.log(out.join("\n")); console.error(e); process.exit(1); });
