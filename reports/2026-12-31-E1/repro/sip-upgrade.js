// D9 part U step 4, Siphon: the first store release (Play 1.0.8 = e2ac8b8, or iPhone 1.0 = 096de95) makes data through
// its own screens (sip-make.js), then main opens the same phone (its files, its WebView localStorage, its photo store) as
// an app update does. Checks: nothing rewritten or lost, the same numbers and due dates, and the new features on the
// carried-over data with no editing: inch Top Off (by dimensions and by the standard footprint), standard footprints in
// Edit Tank (and a save with no changes keeps everything), Maintenance Days (model, Today rows and phone reminders agree),
// and the old build's Full Backup restored into main.
//   REPO=<main checkout> OLD=<old checkout> [IOS=1] node sip-upgrade.js
// Output: OUT/out/sip-upgrade-<play|ios>.txt
const path = require("path"), fs = require("fs");
const L = require("./lib.js"), M = require("./sip-make.js");
const { J, P, tick } = L;
const IOS = process.env.IOS === "1", TAG = process.env.TAG || (IOS ? "ios" : "play"); // (R6: TAG=old-27 for the previous release)
const OLD = path.resolve(process.env.OLD || path.join(L.OUT, IOS ? "old-ios" : "old-sp"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const LISTS = ["tanks", "log", "supplies", "deleted"];
const recs = (files, n) => P(files[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { uid: x.uid, s: x.summary, st: x.status, d }; });
function diff(a, b) { const r = []; for (const n of LISTS) { const A = recs(a, n), B = recs(b, n); const key = (x) => x.d.id != null ? String(x.d.id) : x.uid; const mb = new Map(B.map((x) => [key(x), x])); for (const x of A) { const y = mb.get(key(x)); if (!y) r.push(`${n} ${key(x)} (${x.s}) gone`); else if (J(x) !== J(y)) r.push(`${n} ${x.s}: ${J(x).slice(0, 300)}\n   -> ${J(y).slice(0, 300)}`); mb.delete(key(x)); } for (const y of mb.values()) r.push(`${n} new: ${y.s}`); } return r; }
const lostKeys = (a, b) => Object.keys(a).filter((k) => !(k in b) || (J(a[k]) !== J(b[k]) && !["updated", "v", "size"].includes(k))).map((k) => `${k}: ${J(a[k])} -> ${k in b ? J(b[k]) : "(gone)"}`);
const dow = (d) => new Date(`${d}T12:00:00`).getDay();
(async () => {
  say(`# Step 4 Siphon ${IOS ? "iPhone 1.0" : "Play 1.0.8"}: old build ${OLD} (${(require("fs").existsSync(require("path").join(OLD, "COMMIT")) ? require("fs").readFileSync(require("path").join(OLD, "COMMIT"), "utf8") : "?").trim()}) -> main ${L.REPO}`);
  // ---- 1. the old build, through its own screens ----
  const o = await L.boot({ read: L.dirReader(OLD), label: `old ${TAG}`, ios: IOS });
  if (IOS) check(!!o.w.SiphonIOS, "the iPhone build runs as an iPhone (its ios.js is on)");
  const miss = await M.makeOld(o, { say });
  check(!miss.length, "the old build did every step", miss.join("\n"));
  check(!o.errors.length, "no page error in the old build", o.errors.join("\n"));
  // its Full Backup (Export → Full Backup), as a person makes before changing phones
  L.setClock("2026-12-20T09:30:00");
  o.card()._state.open = null; await o.card()._render(); await tick(40);
  try { o.$a("moreexport").click(); await tick(150); L.click(o, "ex_json"); await tick(700); } catch (e) { say("export:", e.message); }
  const bkName = Object.keys(o.files).filter((k) => /^exports\/siphon-backup-.*\.json$/.test(k)).pop();
  check(!!bkName, `the old build wrote its Full Backup (${bkName || "none"})`);
  const oldSeen = M.seen(o);
  const files = {}; for (const [k, v] of Object.entries(o.files)) if (!k.startsWith("exports/")) files[k] = v;
  const before = { ...files }, ls = o.lsDump(), idb = L.clone(o.idbs), photos0 = await L.photosOf(o);
  fs.mkdirSync(path.join(L.OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(L.OUT, "out", `state-old-${TAG}.json`), J({ files, ls, idb })); // (the old phone, for the other repros)
  say(`old phone: ${recs(files, "tanks").length} tanks, ${recs(files, "log").length} log, ${recs(files, "supplies").length} supplies, ${photos0.length} photos; files ${Object.keys(files).join(", ")}`);

  // ---- 2. main opens the same phone ----
  L.setClock("2026-12-20T10:00:00");
  const n = await L.boot({ read: L.newReader(), label: `main ${TAG}`, files, ls, idb, ios: IOS });
  if (IOS) check(!!n.w.SiphonIOS, "main runs as an iPhone too");
  await n.card()._render(); await tick(100);
  check(!n.errors.length, "main starts on the old phone with no page error", n.errors.join("\n"));
  let d = diff(before, n.files);
  check(!d.length, "main rewrites no record just by starting", d.slice(0, 4).join("\n"));
  check(!n.dialogs.length && !n.toasts.some((x) => /⚠️|\?/.test(x)), "no prompt or warning on the first start", J([n.dialogs, n.toasts]));
  const newSeen = M.seen(n);
  for (const t of oldSeen) {
    const u = newSeen.find((x) => x.name === t.name);
    if (!u) { check(false, `${t.name} is there`); continue; }
    const k = ["livestock", "nextWc", "test", "feed", "gear"].filter((f) => J(t[f]) !== J(u[f]));
    check(!k.length, `${t.name}: same livestock, water change, test, feeding and gear dates (${u.nextWc} · ${u.livestock})`, k.map((f) => `${f}: ${J(t[f])} -> ${J(u[f])}`).join("\n"));
  }
  const photos1 = await L.photosOf(n);
  check(photos1.length === photos0.length && photos0.every((p) => photos1.some((q) => q.key === p.key && q.data === p.data)), `every photo kept (${photos1.length})`);
  // Money: the same In / Spent
  const money = (h) => { const m = h.card()._model().money, A = h.w.ARC.MONEY; const t = A.totals(m.moneySales, m.moneySpends, A.preset("all", "2026-12-20")); return J({ in: t.in, spent: t.spent, n: m.moneySales.length + m.moneySpends.length }); };
  try { check(money(o) === money(n), `Money totals the same (${money(n)})`, `${money(o)} -> ${money(n)}`); } catch (e) { say("money:", e.message); }
  // Today rows for the next week (what Today and the widget list) are the same
  const rows = (h, day) => { try { return h.card().widgetRows(day).map((r) => `${r.kind}:${r.sub || r.tank || ""}`).sort().join("|"); } catch (e) { return "ERR " + e.message; } };
  for (const day of ["2026-12-20", "2026-12-22", "2026-12-25"]) { const a = rows(o, day), b = rows(n, day); check(a === b || /^ERR/.test(a), `Today / widget rows on ${day} the same`, `${a}\n   -> ${b}`); }

  // ---- 3. inch Top Off on the carried-over tanks ----
  const want = { "Community 75": "in", "Planted 40 Breeder": "in", "20 Long Shrimp": "in", "Nano 12": "gal", "Quarantine 10": "in" };
  const closeAll = async (h) => { const c = h.card(); Object.assign(c._state, { open: null, modal: null, editing: null }); await c._render(); await tick(40); };
  for (const [name, kind] of Object.entries(want)) {
    await closeAll(n); L.openTank(n, name); await tick(100);
    const inch = n.R().querySelectorAll("[data-topin]").length, gal = [...n.R().querySelectorAll("[data-top]")].map((b) => b.textContent.trim());
    const got = inch ? "in" : gal.length ? "gal" : "none";
    check(got === kind, `${name}: Top Off buttons by the ${kind === "in" ? "inch" : "gallon"} (${inch ? [...n.R().querySelectorAll("[data-topin]")].map((b) => b.textContent.trim()).join(" ") : gal.join(" ")})`);
  }
  const topOf = async (name, sel, wantD) => {
    await closeAll(n); L.openTank(n, name); await tick(100);
    const r = await L.act(n, `${name}: ${sel}`, () => L.clickSel(n, sel), { wait: 350 });
    const e = recs(n.files, "log").map((x) => x.d).filter((x) => x.type === "topoff").pop();
    const ok = e && Object.entries(wantD).every(([k, v]) => J(e[k]) === J(v));
    check(ok, `${name}: ${sel} logs ${J(wantD)} (${r.said.join(" | ")})`, J(e));
  };
  L.setClock("2026-12-20T10:10:00");
  await topOf("Community 75", '[data-topin="1"]', { in: 1, gal: 3.7, std: "75" }); // 48 x 18 x 1 / 231
  await topOf("Planted 40 Breeder", '[data-topin="0.5"]', { in: 0.5, gal: 1.4 }); // 36 x 18 x 0.5 / 231
  await topOf("20 Long Shrimp", '[data-topin="2"]', { in: 2, gal: 3.1, std: "20 Long" }); // 30 x 12 x 2 / 231
  await topOf("Quarantine 10", '[data-topin="1"]', { in: 1, gal: 0.9, std: "10" }); // 20 x 10 / 231
  await topOf("Nano 12", '[data-top="1"]', { gal: 1 });

  // ---- 4. standard footprint in Edit Tank, and Save with no changes ----
  for (const [name, line] of [["Community 75", /Assumed Standard 75 Gal: 48 × 18 × 21 In/], ["20 Long Shrimp", /Assumed Standard 20 Gal Long: 30 × 12 × 12 In/], ["Quarantine 10", /Assumed Standard 10 Gal: 20 × 10 × 12 In/], ["Nano 12", /^$/]]) {
    await closeAll(n); L.openTank(n, name); await tick(100);
    const r0 = recs(n.files, "tanks").find((x) => x.s === name);
    try { L.click(n, "editbtn"); } catch (e) { const c = n.card(); Object.assign(c._state, { editing: r0.uid }); await c._render(); }
    await tick(150);
    const sf = n.$("ed_stdfoot"), ph = ["dimL", "dimW", "dimH"].map((k) => (n.$(`ed_${k}`) || {}).placeholder);
    check(line.test(sf ? sf.textContent : ""), `${name}: Edit Tank says "${sf ? sf.textContent : "(none)"}" (placeholders ${ph.join("/")})`);
    const r = await L.act(n, `${name}: Save with no changes`, () => L.click(n, "edsave"), { wait: 450 });
    const r1 = recs(n.files, "tanks").find((x) => x.s === name);
    const lost = lostKeys(r0.d, r1.d), added = Object.keys(r1.d).filter((k) => !(k in r0.d));
    check(!lost.length && !["dimL", "dimW", "dimH"].some((k) => r1.d[k] != null && r0.d[k] == null), `${name}: saved unchanged, nothing assumed written (toast ${r.said.join(" | ")}${added.length ? `; new keys ${added.join(",")}` : ""})`, lost.join("\n"));
  }

  // ---- 5. Maintenance Days on the old tanks (More → Maintenance Days: Sat, Closest) ----
  await closeAll(n);
  const plain = M.seen(n);
  n.card()._mdOpen(); await tick(80);
  const sat = n.R().querySelector('[data-mdday="6"]');
  check(!!sat, "Maintenance Days opens with the weekday chips");
  if (sat) {
    sat.click(); await tick(20);
    const r = await L.act(n, "Maintenance Days: Sat · Closest → Save", () => L.click(n, "mdsave"), { wait: 400 });
    check(/Maintenance Days: Sat/.test(r.said.join(" ")) && /"days":\[6\]/.test(n.files["fishroom/maintdays.json"] || ""), `saved (${n.files["fishroom/maintdays.json"]})`);
    const m = M.seen(n), sched = n.card().dueSchedule(21);
    for (const t of m) {
      const was = plain.find((x) => x.name === t.name);
      const wcOk = !t.nextWc || dow(t.nextWc) === 6 || t.nextWc === was.nextWc;
      const named = sched.filter((x) => (x.named || []).some((y) => /^Water Change Due/.test(y) && y.includes(t.name))).map((x) => x.date);
      const remOk = !t.nextWc || t.nextWc < "2026-12-20" || named.includes(t.nextWc < "2026-12-20" ? "2026-12-20" : t.nextWc) || !named.length;
      check(wcOk && remOk, `${t.name}: water change ${was.nextWc} -> ${t.nextWc} (${t.nextWc ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dow(t.nextWc)] : "-"}); reminders on ${named.join(",") || "(none in 21 days)"}; gear ${was.gear || "-"} -> ${t.gear || "-"}`, J({ was, now: t }));
      for (const g of (t.gear || "").split(",").filter(Boolean)) { const dt = g.split(":")[1]; check(dow(dt) === 6 || (was.gear || "").includes(g), `${t.name}: gear ${g} on a Saturday`); }
    }
    // the moved dates in the Today rows agree with the model
    for (const t of m) if (t.nextWc && t.nextWc > "2026-12-20") { const rr = n.card().widgetRows(t.nextWc).filter((x) => x.kind === "wc").map((x) => x.sub).join(","); check(rr.includes(t.name), `${t.name}: Today's rows list the water change on ${t.nextWc}`, rr); }
    // Off again: the old dates come back exactly
    say("reminders Dec 26:", J(sched.find((x) => x.date === "2026-12-26")));
    await tick(1700); // (the Save button's double-tap guard)
    n.card()._mdOpen(); await tick(80); n.R().querySelector('[data-mdday="6"]').click(); await tick(20);
    await L.act(n, "Maintenance Days: none → Save", () => L.click(n, "mdsave"), { wait: 400 });
    const back = M.seen(n).map((x) => [x.name, x.nextWc, x.gear]), was0 = plain.map((x) => [x.name, x.nextWc, x.gear]);
    check(J(back) === J(was0), `Maintenance Days off: every date back as before (${(n.files["fishroom/maintdays.json"] || "").slice(0, 60)})`, `${J(was0)}\n   -> ${J(back)}`);
  }
  check(!n.errors.length, "no page error in main after all of that", n.errors.join("\n"));

  // ---- 6. the old build's Full Backup restored into main (a new phone) ----
  if (bkName) {
    const bk = o.files[bkName];
    const f = await L.boot({ read: L.newReader(), label: `main ${TAG} restore`, ios: IOS });
    L.pickBackupFile(f, "siphon-backup.json", bk); await tick(400); f.$a("pgo").click(); await tick(1000);
    check(J(L.numbers(P(bk).lists)) === J(L.numbers({ tanks: P(f.files["fishroom/tanks.json"]) })), `the old Full Backup restores in main with every number (${(f.$a("msg") || {}).textContent || ""})`.slice(0, 200));
    const noUid = (fl) => Object.fromEntries(Object.entries(fl).map(([k, v]) => [k, /^fishroom\/(tanks|log|supplies|deleted)\.json$/.test(k) ? J(P(v).map(({ uid, ...x }) => x)) : v]));
    const dd = diff(noUid({ "fishroom/tanks.json": J(P(bk).lists.tanks), "fishroom/log.json": J(P(bk).lists.log), "fishroom/supplies.json": J(P(bk).lists.supplies) }), noUid(f.files)).filter((x) => !/^deleted/.test(x));
    check(!dd.length, "every record of the old backup restored unchanged", dd.slice(0, 4).join("\n"));
    check((await L.photosOf(f)).length === photos0.length, `the backup's photos restored (${(await L.photosOf(f)).length} of ${photos0.length})`);
    check(!f.errors.length, "no page error restoring", f.errors.join("\n"));
  }
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(L.OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(L.OUT, "out", `sip-upgrade-${TAG}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
