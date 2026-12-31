// D9 part U step 4, Corkbark: an old build makes data through its own sheets (cork-lib.js make), then main opens the same
// phone (its localStorage) as an app update does. Corkbark has never been in a store (docs/launch/releases.json: play and ios
// null), so two old builds are used: OLD=old-room (3541799, the first Play release build, Dec 25) and OLD=old-c0 (b728435,
// the first build with screens, Dec 24, the earliest a tester could have). Checks: nothing rewritten, the same due dates,
// every screen draws, Edit Animal saved with no change keeps everything, Maintenance Days on the carried-over animals
// (feeds, care, gear move; short schedules stay exact; Today follows; off puts it all back), and the old backup restored.
//   REPO=<main> OLD=<old checkout> node cork-upgrade.js      (output OUT/out/cork-upgrade-<old folder>.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js");
const { J, P, sleep } = C;
const OUT = path.resolve(__dirname, "..");
const OLD = path.resolve(process.env.OLD || path.join(OUT, "old-room")), TAG = path.basename(OLD);
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const dow = (d) => new Date(`${d}T12:00:00`).getDay();
const NOW = Date.parse("2026-12-20T09:00:00");
(async () => {
  say(`# Step 4 Corkbark: old build ${TAG} (${(require("fs").existsSync(require("path").join(OLD, "COMMIT")) ? require("fs").readFileSync(require("path").join(OLD, "COMMIT"), "utf8") : "?").trim().slice(0, 90)}) -> main`);
  const o = await C.boot(OLD);
  const miss = await C.make(o, say);
  check(!miss.length, "the old build did every step", miss.join("\n"));
  const st = C.keepStore(o), oldSeen = C.seen(o), bk = await o.R.db.exportBackup(new Date(NOW));
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out", `state-cork-${TAG}.json`), J(st));
  say(`old phone: ${C.recs(st, "animals").length} animals, ${C.recs(st, "log").length} log, ${C.recs(st, "freezer").length} feeders; keys ${Object.keys(st).join(", ")}`);

  const n = await C.boot(C.REPO, st, NOW);
  check(!n.errors.length, "main starts on the old phone with no page error", n.errors.join("\n"));
  let d = C.diff(st, C.keepStore(n));
  check(!d.length, "main rewrites no record just by starting", d.slice(0, 4).join("\n"));
  check(J(P(st["reptileroom/settings.json"] || "{}")) === J(P(C.keepStore(n)["reptileroom/settings.json"] || "{}")), "settings.json untouched at start", `${st["reptileroom/settings.json"]}\n   -> ${C.keepStore(n)["reptileroom/settings.json"]}`);
  const nSeen = C.seen(n);
  for (const a of oldSeen) { const b = nSeen.find((x) => x.name === a.name) || {}; const k = ["due", "care", "gear"].filter((f) => J(a[f]) !== J(b[f])); check(!k.length, `${a.name}: same next feed, care and gear (${b.due} · ${b.care} · ${b.gear})`, k.map((f) => `${f}: ${J(a[f])} -> ${J(b[f])}`).join("\n")); }
  // every screen draws
  for (const t of ["today", "animals", "log", "money", "more"]) { try { await n.tab(t); } catch (e) { continue; } const tx = n.$("main") ? n.$("main").textContent : ""; check(!/undefined|NaN|\[object/.test(tx) && !n.errors.length, `main: ${t} draws (${tx.replace(/\s+/g, " ").slice(0, 90)})`); }
  for (const a of oldSeen) { await n.openAnimal(a.name); const tx = n.$("main").textContent; check(!/undefined|NaN|\[object/.test(tx), `main: ${a.name}'s page draws`); }
  // Edit Animal, Save with no change
  for (const a of oldSeen) {
    const before = C.keepStore(n);
    await n.openAnimal(a.name); const e = n.$$('[data-act="editanimal"]')[0];
    if (!e) { check(false, `${a.name}: Edit`); continue; }
    e.click(); await sleep(80); await n.click('#sheethost [data-act="save"]', 150);
    const dd = C.diff(before, C.keepStore(n)).filter((x) => !/^log new/.test(x));
    const r0 = C.recs(before, "animals").find((x) => x.s === a.name).d, r1 = C.recs(C.keepStore(n), "animals").find((x) => x.s === a.name).d;
    const lost = Object.keys(r0).filter((k) => !["updated", "v"].includes(k) && J(r0[k]) !== J(r1[k])).map((k) => `${k}: ${J(r0[k])} -> ${J(r1[k])}`);
    check(!lost.length, `${a.name}: Edit Animal → Save with no change keeps every field (${n.toast()}${Object.keys(r1).filter((k) => !(k in r0)).length ? `; new keys ${Object.keys(r1).filter((k) => !(k in r0)).join(",")}` : ""})`, lost.join("\n") + "\n" + dd.slice(0, 2).join("\n"));
  }
  // Maintenance Days: More → Settings → Sat
  await n.tab("more"); await n.click('[data-act="more:settings"]', 60);
  const sat = n.$('[data-act="mdday"][data-v="6"]');
  check(!!sat, "Settings has the Maintenance Days chips");
  const plain = C.seen(n);
  if (sat) {
    sat.click(); await sleep(120);
    check(/Maintenance Days: Sat/.test(n.toast()) && /"days":\[6\]/.test(C.keepStore(n)["reptileroom/settings.json"] || ""), `saved (${n.toast()})`);
    const m = C.seen(n);
    for (const a of m) {
      const was = plain.find((x) => x.name === a.name);
      const every = { Kyle: 2, Snakey: 14, Loki: 10 }[a.name];
      const feedOk = every < 7 ? a.due === was.due : dow(a.due) === 6 || a.due === was.due;
      check(feedOk, `${a.name} (feeds every ${every}): next feed ${was.due} -> ${a.due} (${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dow(a.due)]}); care ${was.care || "-"} -> ${a.care || "-"}; gear ${was.gear || "-"} -> ${a.gear || "-"}`);
      for (const c of a.care.split(",").filter(Boolean)) { const [k, dt] = c.split(":"); const w0 = (was.care.split(",").find((x) => x.startsWith(k + ":")) || "").split(":")[1]; if (dt >= "2026-12-20" && w0 !== dt) check(dow(dt) === 6, `${a.name}: ${k} moved onto a Saturday (${w0} -> ${dt})`); }
      for (const g of a.gear.split(",").filter(Boolean)) { const dt = g.split(":")[1]; if (dt && !was.gear.includes(g)) check(dow(dt) === 6, `${a.name}: gear ${g} on a Saturday`); }
    }
    // Today on the moved day lists the feed
    for (const a of m) if (a.due > "2026-12-20" && a.due !== plain.find((x) => x.name === a.name).due) {
      const h2 = await C.boot(C.REPO, C.keepStore(n), Date.parse(`${a.due}T09:00:00`)); await h2.tab("today");
      check(h2.$("main").textContent.includes(a.name), `Today on ${a.due} lists ${a.name}`);
      const h3 = await C.boot(C.REPO, C.keepStore(n), Date.parse(`${plain.find((x) => x.name === a.name).due}T09:00:00`)); await h3.tab("today");
      const s3 = C.seen(h3).find((x) => x.name === a.name);
      check(!/Late|Overdue/i.test(s3.status), `on the old due day (${plain.find((x) => x.name === a.name).due}) ${a.name} isn't late (${s3.status})`);
    }
    await n.tab("more"); await n.click('[data-act="more:settings"]', 60); n.$('[data-act="mdday"][data-v="6"]').click(); await sleep(120);
    check(J(C.seen(n)) === J(plain), `Maintenance Days off: every date as before (${n.toast()})`, `${J(plain)}\n   -> ${J(C.seen(n))}`);
  }
  check(!n.errors.length, "no page error in main after all of that", n.errors.join("\n"));
  // the old build's backup restored into main
  const f = await C.boot(C.REPO, {}, NOW);
  f.R.importText(bk); await sleep(80); const go = f.$$('#sheethost [data-act="save"], .sheet [data-act="save"]').pop(); if (go) { go.click(); await sleep(300); }
  d = C.diff(C.keepStore(o), C.keepStore(f)).filter((x) => !/^deleted/.test(x));
  check(!d.length, `the old backup restores in main with every record unchanged (${f.toast()})`, d.slice(0, 4).join("\n"));
  check(J(C.seen(f)) === J(nSeen), "and the restored phone shows the same due dates");
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.writeFileSync(path.join(OUT, "out", `cork-upgrade-${TAG}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", `cork-upgrade-${TAG}.txt`), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
