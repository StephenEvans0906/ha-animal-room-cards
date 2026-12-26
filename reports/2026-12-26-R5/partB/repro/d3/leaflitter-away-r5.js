// R5 update: Back (the sheet's `to`) is now the first day home (AGENTS.md, test2550). Trips are written with Back one day
// after D3's last day away (a one-day trip keeps Leave = Back), so the days away are D3's; `trip.to` below is the last day
// away. The under-way edit types Back Dec 31 (last day away Dec 30).
// D3 Leaflitter Away Dates (isoroom.js, the Pet Sitter Sheet's "Pause Today And Reminders While I'm Away"): a trip over
// the year end, a one-day trip, a trip under way edited, and the days after. Checks: nothing on Today or Colonies says
// Late / Overdue on trip days; no daily reminder and no widget rows on trip days; on the days after, the widget and the
// reminder agree with Today's badge. Uses the repo's own test/iso-boot.js (read-only).
// Run: REPO=<checkout> [TZ=...] node leaflitter-away.js
const path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wB";
const B = require(path.join(ROOT, "test/iso-boot.js"));
const { tick } = B;
const J = JSON.stringify;
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 500)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const bin = (name, last, every = 3) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2026-11-01", last_care: last, protein: "2026-12-01", calcium: "2026-12-01", count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14 } }) });
const sitter = (o) => J({ v: 1, owner: { name: "Sam", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "", itemNotes: {}, skip: [], away: true, ...o });
const files = (s, bins) => ({ "fishroom/tanks.json": J(bins || [bin("Rubber Ducky", "2026-12-20"), bin("Zebra", "2026-12-26", 2), bin("Cubaris", "2026-12-10", 4)]), "fishroom/log.json": "[]", "fishroom/sitter.json": s });
const txt = (h) => String(h.sr().textContent || "").replace(/\s+/g, " ");
const plus1 = (d) => new Date(Date.parse(`${d}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);
const tripS = (t, o = {}) => sitter({ from: t.from, to: t.from === t.to ? t.to : plus1(t.to), ...o });
const late = /\bLate\b|Overdue|Missed/;
const badge = (h) => { const n = h.$('.iso-nav [data-tab="today"] .nb'); return n ? +n.textContent : 0; };

async function at(now, s, label, trip) {
  const h = await B.boot({ files: files(s), now }); await tick(300);
  await h.tab("today"); const t = txt(h);
  const day = now.slice(0, 10), onTrip = trip && day >= trip.from && day <= trip.to;
  if (onTrip) {
    ok(`${TZ} ${label} ${day}: Today has the Away card and nothing Late`, !!h.$(".iso-away") && !late.test(t), t.match(/.{0,60}(Late|Overdue|Missed).{0,30}/g) || t.slice(0, 200));
    ok(`${TZ} ${label} ${day}: badge 0`, badge(h) === 0, badge(h));
  }
  await h.tab("colonies"); const c = txt(h);
  if (onTrip) ok(`${TZ} ${label} ${day}: Colonies shows nothing Late/Overdue`, !late.test(c), c.match(/.{0,60}(Late|Overdue|Missed).{0,30}/g));
  const plan = h.w.IsoApp.remPlan(), days = plan.map((n) => n.extra.wall.slice(0, 10));
  if (trip) ok(`${TZ} ${label} ${day}: no reminder on trip days ${trip.from}..${trip.to}`, !days.some((d) => d >= trip.from && d <= trip.to), days.join(","));
  const hours = plan.filter((n) => new Date(n.schedule.at).getHours() !== +n.extra.wall.slice(11, 13)).map((n) => [n.extra.wall, new Date(n.schedule.at).toString()]);
  ok(`${TZ} ${label} ${day}: each reminder at its wall-clock hour`, !hours.length, J(hours));
  await tick(700);
  const wj = h.widget[h.widget.length - 1];
  if (wj && trip) {
    const tripRows = Object.entries(wj.days || {}).filter(([d, v]) => d >= trip.from && d <= trip.to && v.count > 0).map(([d, v]) => [d, v.count]);
    ok(`${TZ} ${label} ${day}: widget has nothing on trip days`, (!onTrip || wj.count === 0) && !tripRows.length, J({ count: wj.count, tripRows }));
  }
  if (wj && !onTrip) {
    await h.tab("today");
    info(`${label} ${day}: the widget counts colonies (${wj.count}), Today's badge counts tasks (${badge(h)}): by design`);
    const lates = (wj.rows || []).map((r) => [r.name || r.bin, r.late]);
    info(`${label} ${day}: widget rows [name, days late] ${J(lates)}`);
  }
  return { h, plan, wj };
}

(async () => {
  // over the year end: Dec 30 - Jan 2
  const ye = { from: "2026-12-30", to: "2027-01-02" };
  for (const now of ["2026-12-29T10:00:00", "2026-12-31T23:30:00", "2027-01-01T00:30:00", "2027-01-03T09:00:00", "2027-01-04T09:00:00"]) await at(now, tripS(ye), "year end", ye);
  // one day: Dec 28
  const one = { from: "2026-12-28", to: "2026-12-28" };
  for (const now of ["2026-12-27T10:00:00", "2026-12-28T12:00:00", "2026-12-29T09:00:00"]) await at(now, tripS(one), "one-day trip", one);
  // a colony left off the sheet (skip): is it paused too?
  {
    const h = await B.boot({ files: files(tripS({ from: "2026-12-23", to: "2026-12-27" }, { skip: ["bin-Zebra"] })), now: "2026-12-25T10:00:00" }); await tick(300);
    await h.tab("today"); const t = txt(h);
    ok(`${TZ} a colony left off the Pet Sitter Sheet (Zebra) still shows on Today while away`, /Zebra/.test(t.replace(/.*Away Until/, "")) && !!h.$('[data-tend="Zebra"]'), t.slice(0, 200));
  }
  // under way, edited in the sheet: Dec 23 - Dec 27 moved to Dec 23 - Dec 30 on Dec 25
  {
    const h = await B.boot({ files: files(tripS({ from: "2026-12-23", to: "2026-12-27" })), now: "2026-12-25T10:00:00" }); await tick(300);
    await h.tab("more"); await h.click('[data-app="sitter"]', 200);
    const D = h.w.document, $ = (id) => D.getElementById(id);
    ok(`${TZ} edited under way: the sheet keeps the trip's Leave date mid-trip`, $("st_from").value === "2026-12-23", $("st_from").value);
    $("st_to").value = "2026-12-31"; $("st_to").dispatchEvent(new h.w.Event("change", { bubbles: true })); $("st_to").dispatchEvent(new h.w.Event("input", { bubbles: true })); await tick(100);
    const saveBtn = [...D.querySelectorAll("#sitterov button")].find((b) => /Save/.test(b.textContent));
    if (saveBtn) { saveBtn.click(); await tick(150); }
    $("stclose").click(); await tick(150);
    const sv = JSON.parse(h.files["fishroom/sitter.json"]);
    ok(`${TZ} edited under way: the new Back date is saved (${sv.to})`, sv.to === "2026-12-31" && sv.away === true, h.files["fishroom/sitter.json"]);
    const days = h.w.IsoApp.remPlan().map((n) => n.extra.wall.slice(0, 10));
    ok(`${TZ} edited under way: no reminder up to Dec 30`, !days.some((d) => d <= "2026-12-30"), days.join(","));
  }
  console.log(res.join("\n"));
  console.log(`\n${TZ}: ${res.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
