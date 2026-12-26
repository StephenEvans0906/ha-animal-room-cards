// (copied from reports/2026-12-26-D3/repro for R5 part E; MAINT='{"days":[1],"mode":"closest"}' turns Maintenance Days on)
// D3 Siphon Cycling Tracker in the app: the stage and Looks Cycled on the tank page, read from the Water Tests logged
// (two on one day with Time Of Day, typed out of order; a nitrate-only test). Run: REPO=<checkout> [TZ=...] node siphon-cycling.js
const { boot, J } = require("./lib-siphon.js");
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 500)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const card = async (h, uid) => { h.card()._state.open = uid; await h.render(); const el = h.R(".cyc"); const t = el ? h.sq(el.textContent) : ""; h.card()._state.open = null; await h.render(); return t; };

(async () => {
  // A: the zero readings are only Dec 10 and Dec 12, then a nitrate-only test on Dec 19
  {
    const h = await boot({ now: "2026-12-20T10:00:00" });
    const ok1 = (r) => { if (!r || r.ok === false) throw new Error(J(r)); };
    ok1(await h.send("fish_tank_update", { add: true, tank: "New Tank", changes: { group: "Fish", size: "20 gal", wcDays: 7, livestock: [], waterParams: [{ k: "nh3" }, { k: "no2" }, { k: "no3" }], cycling: { on: true, since: "2026-12-01" } } }));
    const T = (date, x, time) => h.send("fish_log", { tank: "New Tank", type: "test", date, extra: { ...x, ...(time ? { time } : {}) } });
    ok1(await T("2026-12-03", { p_nh3: 2, p_no2: 0, p_no3: 0 })); ok1(await T("2026-12-08", { p_nh3: 1, p_no2: 2, p_no3: 5 }));
    ok1(await T("2026-12-10", { p_nh3: 0, p_no2: 0, p_no3: 20 })); ok1(await T("2026-12-12", { p_nh3: 0, p_no2: 0, p_no3: 20 }));
    ok1(await T("2026-12-19", { p_no3: 30 })); await h.tick(80);
    const uid = h.card()._model().tanks.find((t) => t.name === "New Tank").uid;
    const t = await card(h, uid);
    info(`${TZ} A: ${t}`);
    ok(`${TZ} A: zero ammonia/nitrite only Dec 10-12 (2 days), then a nitrate-only test: not "Looks Cycled"`, !/Looks Cycled/.test(t), t);
  }
  // B: two tests on Dec 19 typed out of order: 20:00 (ammonia 0) typed first, 08:00 (ammonia 0.5) typed after
  {
    const h = await boot({ now: "2026-12-20T10:00:00" });
    const ok1 = (r) => { if (!r || r.ok === false) throw new Error(J(r)); };
    ok1(await h.send("fish_tank_update", { add: true, tank: "Cy", changes: { group: "Fish", size: "20 gal", wcDays: 7, livestock: [], waterParams: [{ k: "nh3" }, { k: "no2" }, { k: "no3" }], cycling: { on: true, since: "2026-12-01" } } }));
    const T = (date, x, time) => h.send("fish_log", { tank: "Cy", type: "test", date, extra: { ...x, ...(time ? { time } : {}) } });
    ok1(await T("2026-12-03", { p_nh3: 2, p_no2: 0, p_no3: 0 })); ok1(await T("2026-12-08", { p_nh3: 1, p_no2: 2, p_no3: 5 })); ok1(await T("2026-12-12", { p_nh3: 0, p_no2: 0, p_no3: 20 }));
    ok1(await T("2026-12-19", { p_nh3: 0, p_no2: 0, p_no3: 30 }, "20:00")); ok1(await T("2026-12-19", { p_nh3: 0.5, p_no2: 0, p_no3: 30 }, "08:00")); await h.tick(80);
    const m = h.card()._model().tanks.find((t) => t.name === "Cy");
    info(`${TZ} B: the tank's logs in model order: ${J((m.logs || []).filter((l) => l._d.type === "test").map((l) => [l._d.date, l._d.time || "", l._d.p_nh3]))}`);
    const t = await card(h, m.uid);
    info(`${TZ} B: ${t}`);
    ok(`${TZ} B: the evening test (20:00, ammonia 0) is the latest: "Latest Dec 19: Ammonia 0"`, /Latest Dec 19: Ammonia 0 ·/.test(t), t);
    ok(`${TZ} B: not Looks Cycled (that morning read 0.5 ammonia, so the zero run starts at 20:00)`, !/Looks Cycled/.test(t), t);
    // Last Tested and the water tests list follow the time too
    h.card()._state.open = m.uid; await h.render(); const pg = h.sq((h.R("#ov") || {}).textContent || ""); h.card()._state.open = null; await h.render();
    const lt = pg.match(/Dec 19 · (\d+:\d+ [AP]M) · Test/g);
    info(`${TZ} B: the tank page's tests: ${J(lt)}`);
  }
  console.log(res.join("\n"));
  console.log(`\n${TZ}: ${res.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
