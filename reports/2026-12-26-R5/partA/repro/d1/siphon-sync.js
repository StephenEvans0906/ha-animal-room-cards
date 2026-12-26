// D1 Siphon: the owner-only Home Assistant sync with the Dec 25 fields, both directions, two phones editing the same
// records while out of sync. Each phone is the real app (zlib.boot); a sync is app/www/sync.js runSync on that phone's
// own files (store.js Store), against a Home Assistant held in memory (zlib.fakeHA, the todo lists as HA keeps them).
//   REPO=<checkout> node siphon-sync.js
const path = require("path");
const S = require("./sip.js");
const { J, P, tick } = S;
const FS = require(path.join(S.REPO, "app/www/store.js"));
const SY = require(path.join(S.REPO, "app/www/sync.js"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
// sync one phone's files with HA (as the app's Sync Now does, the plan approved)
async function sync(files, ha) {
  const mem = {}; for (const [k, v] of Object.entries(files)) if (k.startsWith("fishroom/")) mem[k.slice(9)] = v;
  const store = await new FS.Store(FS.memoryBackend(mem)).load();
  const r = await SY.runSync({ conn: ha.conn, store, review: false, now: Date.now() });
  for (const [k, v] of Object.entries(mem)) files[`fishroom/${k}`] = v;
  return r;
}
const keep = (h) => { const o = {}; for (const [k, v] of Object.entries(h.files)) if (k.startsWith("fishroom/")) o[k] = v; return o; };
const tankD = (files, name) => { const t = P(files["fishroom/tanks.json"]).find((x) => x.summary === name); return t ? P(t.description) : null; };
const supD = (files, name) => { const t = P(files["fishroom/supplies.json"]).find((x) => x.summary === name); return t ? P(t.description) : null; };
const logD = (files, id) => { const t = P(files["fishroom/log.json"]).map((x) => P(x.description)).find((d) => d.id === id); return t || null; };
(async () => {
  S.setClock("2026-12-20T10:00:00");
  const ha = S.fakeHA();
  // phone A makes everything and syncs; phone B starts empty and syncs (gets it all)
  let A = await S.boot({ read: S.newReader(), label: "A" });
  await S.makeNew(A);
  let fa = keep(A), fb = {};
  say("A first sync:", (await sync(fa, ha)).status);
  say("B first sync:", (await sync(fb, ha)).status);
  let d = S.diff(fa, fb);
  check(!d.length, "phone -> Home Assistant -> another phone: every record and new field arrives unchanged", d.slice(0, 5).join("\n"));
  check(!S.newDiff(fa, { "fishroom/tanks.json": J(ha.lists.tanks), "fishroom/log.json": J(ha.lists.log), "fishroom/supplies.json": J(ha.lists.supplies) }).length, "Home Assistant holds the new fields as the phone wrote them");
  // ---- both phones edit the same records while out of sync ----
  S.setClock("2026-12-20T11:00:00");
  A = await S.boot({ read: S.newReader(), label: "A", files: fa });
  const caseId = P(A.files["fishroom/log.json"]).map((x) => P(x.description)).find((x) => x.type === "health" && !x.outcome).id;
  const reefA = tankD(A.files, "Reef 40");
  // A: a trip for the reef only; Easy Green's automatic dose changed 3 -> 4 mL from today; the pond's water-change season;
  //    New 20 marked as cycled; the open health case closed as Recovered; Filter Floss checked off; the RO/DI note
  await A.w.ARC.AWAY.save(A.card(), "", { from: "2027-01-05", to: "2027-01-07", note: "A's trip", ids: [String(reefA.id)] }); await tick(60);
  const adA = reefA.autoDoses.map((x) => (x.id === "ad2" ? { ...x, to: "2026-12-19" } : x)).concat([{ id: "ad4", sid: "ad1", what: "Easy Green", ml: 4, per: 1, wd: null, from: "2026-12-20" }]);
  await S.call(A, "fish_tank_update", { tank: reefA.id, changes: { autoDoses: adA } });
  const pondA = tankD(A.files, "Patio Pond");
  await S.call(A, "fish_tank_update", { tank: pondA.id, changes: { seasons: { ...pondA.seasons, wc: { on: [4, 5, 6, 7, 8, 9] } } } });
  const n20 = tankD(A.files, "New 20");
  await S.call(A, "fish_tank_update", { tank: n20.id, changes: { cycling: { ...n20.cycling, done: "2026-12-20" } } });
  await A.card()._hlClose(caseId, "recovered", "2026-12-20", true); await tick(40);
  const ffA = A.card()._shopItems().find((x) => x.name === "Filter Floss"); await A.card()._shopCheck(ffA.uid); await tick(40);
  const rgA = A.card()._rgList()[0];
  A.card()._rgOpen(rgA.uid); await tick(60); A.R().getElementById("rg_note").value = "5-stage, A changed the note"; A.R().getElementById("rgsave").click(); await tick(150);
  fa = keep(A);
  S.setClock("2026-12-20T11:05:00");
  let B = await S.boot({ read: S.newReader(), label: "B", files: fb });
  const reefB = tankD(B.files, "Reef 40");
  // B (5 minutes later): a whole-room trip; a new automatic dose line (Iron); the pond's feeding season; a note on the
  //    open case; a new Shopping List item; RO/DI every 6 -> 4 months
  await B.w.ARC.AWAY.save(B.card(), "", { from: "2027-01-10", to: "2027-01-12", note: "B's trip", room: true }); await tick(60);
  await S.call(B, "fish_tank_update", { tank: reefB.id, changes: { autoDoses: reefB.autoDoses.concat([{ id: "ad5", sid: "ad5", what: "Iron", ml: 1, per: 1, wd: null, from: "2026-12-20" }]) } });
  const pondB = tankD(B.files, "Patio Pond");
  await S.call(B, "fish_tank_update", { tank: pondB.id, changes: { seasons: { ...pondB.seasons, feed: { on: [5, 6, 7, 8, 9] } } } });
  await S.call(B, "fish_edit", { id: caseId, changes: { note: "two fish scratching; B: dosed salt" } });
  await B.card()._shopAdd("Sponge"); await tick(40);
  const rgB = B.card()._rgList()[0];
  B.card()._rgOpen(rgB.uid); await tick(60); B.R().getElementById("rg_every").value = "4"; B.R().getElementById("rgsave").click(); await tick(150);
  fb = keep(B);
  // ---- sync: A, B, A ----
  S.setClock("2026-12-20T11:10:00");
  say("A sync:", (await sync(fa, ha)).status, "| B sync:", (await sync(fb, ha)).status, "| A sync:", (await sync(fa, ha)).status, "| B sync:", (await sync(fb, ha)).status);
  d = S.diff(fa, fb);
  check(!d.length, "after the syncs both phones hold the same records", d.slice(0, 5).join("\n"));
  const reef = tankD(fa, "Reef 40"), pond = tankD(fa, "Patio Pond"), nw = tankD(fa, "New 20");
  const trips = (t) => (t.away || []).map((x) => x.note || `${x.from}..${x.to}`);
  say("Reef 40 trips:", J(trips(reef)), "| Pond trips:", J(trips(pond)));
  check(trips(reef).includes("A's trip") && trips(reef).includes("B's trip"), "Away Dates: both phones' new trips are kept on Reef 40", `kept: ${J(trips(reef))}`);
  const ads = (reef.autoDoses || []).map((x) => `${x.id}:${x.what} ${x.ml}mL ${x.from}..${x.to || ""}`);
  say("Reef 40 automatic doses:", J(ads));
  check(ads.some((x) => x.startsWith("ad4")) && ads.some((x) => x.startsWith("ad5")), "Automatic Doses: A's change (4 mL from today) and B's new Iron line are both kept", `kept: ${J(ads)}`);
  check(J(pond.seasons.wc) === J({ on: [4, 5, 6, 7, 8, 9] }) && J(pond.seasons.feed) === J({ on: [5, 6, 7, 8, 9] }), "Seasonal Schedules: A's water-change months and B's feeding months both kept", J(pond.seasons));
  check(nw.cycling && nw.cycling.done === "2026-12-20", "Cycling Tracker: Mark As Cycled kept", J(nw.cycling));
  const cs = logD(fa, caseId);
  say("health case:", J({ outcome: cs.outcome, closed: cs.closed, note: cs.note }));
  check(cs.outcome === "recovered", "Health case: A's Recovered kept", J(cs));
  check(/B: dosed salt/.test(cs.note || ""), "Health case: B's note kept", J(cs));
  const ff = supD(fa, "Filter Floss"), sp = supD(fa, "Sponge"), rg = supD(fa, "RO/DI Cartridges");
  check(ff && ff.got, "Shopping List: A's check-off kept", J(ff)); check(!!sp && sp.shop, "Shopping List: B's new item kept", J(sp));
  say("RO/DI:", J({ every: rg.every, note: rg.note }));
  check(rg.every === 4 && /A changed/.test(rg.note), "Room Equipment: B's Every (4 months) and A's note both kept", J({ every: rg.every, note: rg.note }));
  // what the person sees on each phone afterwards
  const A2 = await S.boot({ read: S.newReader(), label: "A2", files: fa }); await A2.card()._render(); await tick(60);
  say("A sees:", J(S.seen(A2)));
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  require("fs").writeFileSync(path.join(S.OUT, "out", "siphon-sync.txt"), out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
