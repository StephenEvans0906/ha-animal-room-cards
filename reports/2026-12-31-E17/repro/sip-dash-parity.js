// E17 part C: Siphon (the phone app, its own copy of the Fish Room card on the phone's Store) vs the dashboard Fish Room card
// (on a pretend Home Assistant holding the SAME lists), Thu Dec 31 2026 noon Phoenix: per tank, the status words, the next
// water change and feed, gear due, dose due, Add A Job jobs (every N days, On These Days, Just Once), water targets out of
// range, and Money (this month / this year). Prints SAME / DIFF rows. REPO=<checkout> node repro/sip-dash-parity.js
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path");
const L = require("./sip-lib.js");
const { J, P, tick } = L;
const REPO = L.REPO;
const out = []; const say = (s) => { out.push(s); console.log(s); };
async function makeLists() {
  const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
  const LH = require(path.join(REPO, "app/www/localhass.js")), FL = require(path.join(REPO, "app/www/fishlogic.js"));
  const st = await new Store(memoryBackend({})).load(), local = LH.createLocalHass(st, FL);
  const run = async (service, data) => { const r = await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); if (!r.response || r.response.ok === false) throw new Error(service + J(r.response)); return r.response; };
  const wp = { waterParams: [{ k: "temp", lo: 74, hi: 80 }, { k: "ph", lo: 6.5, hi: 7.5 }, { k: "no3", lo: 0, hi: 20 }] };
  await run("fish_tank_update", { add: true, tank: "Reef 40", changes: { group: "Fish", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Pellets", ...wp, livestock: [], equipmentList: [{ name: "Skimmer", kind: "skimmer", every: 14, last: "2026-12-10" }], doses: [{ what: "Alk", amount: 5, unit: "mL", days: [1, 3, 5] }],
    jobs: [{ id: "j-glass", name: "Clean Glass", every: 3, unit: "d", start: "2026-12-20" }, { id: "j-wd", name: "Top Off RO", weekdays: [1, 4], every: 3, unit: "d", start: "2026-12-01" }, { id: "j-once", name: "Replace Pump", once: true, start: "2026-12-29" }] } });
  await run("fish_tank_update", { add: true, tank: "Shrimp 10", changes: { group: "Shrimp", size: "10 gal", wcDays: 10, feedDays: 2, livestock: [], ...wp } });
  await run("fish_log", { tank: "Reef 40", type: "added", what: "Clownfish", count: 2, price: 60, date: "2026-12-01", extra: { cat: "Fish" } });
  await run("fish_log", { tank: "Reef 40", type: "wc", pct: 20, date: "2026-12-24" });
  await run("fish_log", { tank: "Reef 40", type: "test", date: "2026-12-30", extra: { p_temp: 82, p_ph: 7.9, p_no3: 25 } });
  await run("fish_log", { tank: "Reef 40", type: "feed", what: "Pellets", date: "2026-12-30" });
  await run("fish_log", { tank: "Shrimp 10", type: "wc", pct: 30, date: "2026-12-15" });
  await run("fish_log", { tank: "Shrimp 10", type: "sale", what: "Cherry Shrimp", count: 10, price: 25, date: "2026-12-12", extra: { cat: "Shrimp", fee: 2.5 } });
  await run("fish_log", { tank: null, type: "expense", what: "Salt", price: 30, date: "2026-12-05", extra: { cat: "Supplies" } });
  return { tanks: st.lists.tanks, log: st.lists.log, supplies: st.lists.supplies };
}
const view = (m) => Object.fromEntries((m.tanks || []).map((t) => [t.name, {
  status: t.statusText, nextWc: t.nextWc, nextFeed: t.nextFeed, feed: t.feedText,
  gear: (t.gearDue || t.gear || []).map((g) => `${g.name}:${g.due || g.next || ""}${g.isDue ? "!" : ""}`).join(","),
  dose: J(t.doseDue || null), jobs: (t.jobList || []).map((j) => `${j.name}:${j.next || j.due || ""}${j.isDue ? " DUE" : ""}${j.late ? ` late ${j.late}` : ""}`).join("; "),
  out: J((t.outRange || []).map((o) => o.k || o)),
}]));
(async () => {
  L.setClock("2026-12-31T12:00:00");
  const lists = await makeLists();
  const files = { "fishroom/owner.json": J({ unlocked: true }), "fishroom/tanks.json": J(lists.tanks), "fishroom/log.json": J(lists.log), "fishroom/supplies.json": J(lists.supplies), "fishroom/deleted.json": "[]" };
  const A = await L.boot({ read: L.newReader(), label: "app", files });
  const ha = L.fakeHA(lists);
  const D = await L.dashboard(L.newReader(), ha);
  await tick(200);
  const va = view(A.card()._model()), vd = view(D.c._model());
  say(`# E17 C: Siphon app vs the dashboard Fish Room card, the same lists (${REPO})`);
  let diffs = 0;
  for (const n of Object.keys(va)) for (const k of Object.keys(va[n])) { const a = J(va[n][k]), b = J((vd[n] || {})[k]); const s = a === b; if (!s) diffs++; say(`${s ? "SAME" : "DIFF"} ${n}.${k}: app ${a} | dashboard ${b}`); }
  const mo = (c) => { const sp = c._model().spend || {}; return J({ sales: (sp.moneySales || []).map((e) => [e.date, e.price, e.fee || 0]), spends: (sp.moneySpends || []).map((e) => [e.date, e.price]) }); };
  const ma = mo(A.card()), md = mo(D.c);
  say(`${ma === md ? "SAME" : "DIFF"} Money entries: app ${ma} | dashboard ${md}`); if (ma !== md) diffs++;
  say(`errors: app ${A.errors.join(" | ") || "none"}; dashboard ${D.errors.join(" | ") || "none"}`);
  say(`${diffs} DIFF rows`);
  fs.writeFileSync(path.join(__dirname, "../out/sip-dash-parity.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
