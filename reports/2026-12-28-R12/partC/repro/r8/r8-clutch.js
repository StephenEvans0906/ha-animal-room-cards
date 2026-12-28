// R8 part C: Clutch Edit after R7 (a change to Eggs Laid alone keeps the stored Good and Slugs, rbreedui.js). What happens
// when Eggs Laid goes below the stored Good + Slugs, or below what has already hatched / been lost?
// Run: REPO=<checkout> node r8-clutch.js   (output OUT/out/r8-clutch.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z");
const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
const setv = (T, id, v) => { const e = T.$("#" + id); e.value = v; e.dispatchEvent(new T.w.Event("input", { bubbles: true })); e.dispatchEvent(new T.w.Event("change", { bubbles: true })); };
const save = async (T, ms = 150) => { const b = T.$('#sheethost [data-act="save"]'); if (b) { b.click(); await sleep(ms); } };
(async () => {
  const luna = item("Luna", { id: "luna", name: "Luna", species: "Ball Python", sex: "Female", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", updated: 1, v: 1 }, "u-luna");
  const clutch = item("2026-11-25 · Luna · Clutch Laid · 8", { id: "c1", animalId: "luna", type: "clutch", count: 8, good: 6, slugs: 2, date: "2026-11-25", sortKey: sk("2026-11-25", 1), ts: 1, updated: 1, v: 1 }, "u-c1");
  const hatch = item("2026-12-20 · Luna · Hatched · 5", { id: "h1", animalId: "luna", type: "hatch", clutchId: "c1", count: 5, date: "2026-12-20", sortKey: sk("2026-12-20", 2), ts: 2, updated: 1, v: 1 }, "u-h1");
  for (const [label, log, eggs] of [["Eggs Laid 8 → 6 (Good 6 + Slugs 2 stored)", [clutch], "6"], ["Eggs Laid 8 → 3 (5 already hatched)", [clutch, hatch], "3"], ["Eggs Laid 8 → 7 (Good 6 + Slugs 2 = 8)", [clutch], "7"]]) {
    const T = await L.boot({ store: seedStore({ animals: [luna], log, settings: { pro: true } }), now: NOW });
    const before = snap(T);
    await act(T, "editlog", { uid: "u-c1" });
    setv(T, "b_count", eggs); await sleep(20);
    const shown = { good: T.$("#b_good").value, slugs: T.$("#b_slugs").value };
    await save(T);
    const err = sherr(T), open = !!T.$('#sheethost [data-act="save"]'), errs = T.$$('#sheethost .err:not(.hidden), #sheethost [role=alert]').map((e) => e.textContent.trim()).filter(Boolean);
    const d = diff(before, snap(T));
    const page = T.R.model.byId.luna; await act(T, "close"); await act(T, "animal", { id: "luna" }); const br = (T.text("main").match(/Breeding.*?(💞|$)/) || [""])[0];
    say(`${label}: boxes then Good ${J(shown.good)} · Slugs ${J(shown.slugs)} → ${err ? "REFUSED " + err : `toast "${T.toast()}"`} · sheet still open ${open} ${J(errs)} · ${d.length ? d.map((x) => `${x.summary}: ${J({ count: x.after && x.after.count, good: x.after && x.after.good, slugs: x.after && x.after.slugs })}`).join(" | ") : "nothing written"} · page: ${J(br.slice(0, 160))}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r8-clutch.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
