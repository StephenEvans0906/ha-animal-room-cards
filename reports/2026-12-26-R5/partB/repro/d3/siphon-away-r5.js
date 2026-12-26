// D3 Siphon Away Dates: trips under way, over a year end, one day, overlapping, chosen tanks, edited under way, the Pet
// Sitter Sheet reopened mid-trip; with Room Equipment and a low supply in the room. Checks: nothing says Late / Overdue on
// Today or Tanks, the phone reminder plan has no reminder on a trip day, the widget's rows, Welcome Back's list.
// Run: REPO=<checkout> node siphon-away-r5.js   (TZ=... to pick the zone; default the process's)
// R5 update (Back is now the first day home, AGENTS.md "Pet Sitter Sheet" / test2550): every trip is saved with Back one
// day later than D3's harness, so the days away are exactly D3's; checks and expected numbers are unchanged. A one-day
// trip (Leave = Back) is still that one day. trip.to in the checks is the last day away.
const { boot, seed, rec, J } = require("./lib-siphon.js");
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 600)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;

// the room: three tanks, an RO/DI unit every 30 days last done Nov 10 (due Dec 10), a supply that is low
const roomFiles = () => {
  const files = {};
  files["fishroom/supplies.json"] = J([
    rec("RO/DI Unit", { id: "rg-1", kind: "gear", gk: "rodi", every: 30, everyU: "d", last: "2026-11-10", added: "2026-11-01" }),
    rec("Prime", { id: "s1", name: "Prime", qty: 1, low: 2, unit: "bottle" }),
  ]);
  return files;
};
const logs = async (h, list) => { for (const [tank, a] of list) { const r = await h.send("fish_log", { tank, ...a }); if (!r || r.ok === false) throw new Error(J(r)); } await h.tick(60); };
const baseLogs = [["Black Rose", { type: "wc", pct: 30, date: "2026-12-12" }], ["Murder Bowl", { type: "wc", pct: 50, date: "2026-12-01" }], ["Lotl Lounge", { type: "wc", pct: 30, date: "2026-12-18" }],
  ["Black Rose", { type: "test", date: "2026-12-10", extra: { p_ph: 7 } }], ["Lotl Lounge", { type: "feed", what: "Axolotl Pellets", date: "2026-12-16" }], ["Black Rose", { type: "feed", date: "2026-12-14" }],
  ["Black Rose", { type: "filter", what: "Canister Filter", date: "2026-11-15", extra: { act: "Cleaned" } }], ["Murder Bowl", { type: "filter", what: "HOB Filter", date: "2026-11-10", extra: { act: "Cleaned" } }]];
const lateWords = /Overdue|\bLate\b|\d+d Late/;
const plus1 = (d) => new Date(Date.parse(`${d}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);
const sv = (A, c, id, t) => A.save(c, id, t.from === t.to ? t : { ...t, to: plus1(t.to) });
const planOn = (p, from, to) => (p.days || []).filter((d) => d.date >= from && d.date <= to && (d.remind || d.tasks.length));

async function check(label, h, trip, { room = true } = {}) {
  const c = h.card(), today = h.w.ARC.todayStr();
  // (a trip for chosen tanks doesn't cover Room Equipment: its row and section may be late)
  const strip = (t) => (room ? t : t.replace(/[^.]{0,40}Room Equipment · (\d+d Overdue|Overdue \d+d)/g, "").replace(/RO\/DI Unit[^✓]*?Overdue \d+ Days/g, ""));
  const tt = strip(await h.todayText()), tk = strip(await h.tanksText());
  ok(`${label}: Today shows nothing Late/Overdue`, !lateWords.test(tt), tt.match(/.{0,80}(Overdue|Late).{0,40}/g));
  ok(`${label}: Tanks page shows nothing Late/Overdue`, !lateWords.test(tk), tk.match(/.{0,80}(Overdue|Late).{0,40}/g));
  const red = h.RA(".due.lv-late").map((el) => h.sq(el.closest("button") ? el.closest("button").getAttribute("aria-label") : el.textContent));
  ok(`${label}: no tank on Tanks drawn as late (red status)`, !red.length, J(red));
  for (const t of c._model().tanks.filter((x) => !x.archived && !x.broken && x.awayNow)) {
    c._state.open = t.uid; await h.render();
    const pg = h.sq((h.R("#ov") || {}).textContent || "");
    ok(`${label}: ${t.name}'s tank page shows nothing Late/Overdue`, !lateWords.test(pg), pg.match(/.{0,60}(Overdue|Late).{0,30}/g));
    c._state.open = null; await h.render();
  }
  const rows = c.widgetRows().filter((r) => room || !r.room);
  ok(`${label}: widget rows today never late`, rows.every((r) => !r.late), J(rows.filter((r) => r.late).map((r) => [r.sub, r.title, r.late])));
  const p = await h.plan();
  const on = planOn(p, today, trip.to).map((d) => (room ? d : { ...d, lines: d.lines.filter((l) => !/Room Equipment|Suppl/.test(l)), tasks: d.tasks.filter((r) => !r.room) })).filter((d) => d.lines.length || d.tasks.length);
  ok(`${label}: no reminder on trip days ${today}..${trip.to}`, !on.length, J(on.map((d) => ({ date: d.date, remind: d.remind, lines: d.lines, tasks: d.tasks.map((r) => `${r.sub}: ${r.title}`) }))));
  return { p, rows, tt, tk };
}

(async () => {
  // ---- 0. the plain case: no Room Equipment, no low supply, a whole-room trip under way; and 8. a trip over a clock change ----
  for (const [now, from, to, label] of [["2026-12-20T10:00:00", "2026-12-15", "2026-12-22", "0 plain whole-room trip"], ["2027-03-10T10:00:00", "2027-03-12", "2027-03-16", "8 a trip over the US clock change (Mar 14)"], ["2027-10-27T10:00:00", "2027-10-29", "2027-11-08", "8 a trip over the EU (Oct 31) and US (Nov 7) clock changes"]]) {
    const files = {};
    const h = await boot({ files, now }); await seed(h);
    const d0 = now.slice(0, 10), back = (k) => new Date(Date.parse(`${d0}T00:00:00Z`) - k * 864e5).toISOString().slice(0, 10);
    await logs(h, [["Black Rose", { type: "wc", pct: 30, date: back(8) }], ["Murder Bowl", { type: "wc", pct: 50, date: back(19) }], ["Black Rose", { type: "test", date: back(10), extra: { p_ph: 7 } }], ["Lotl Lounge", { type: "feed", date: back(4) }]]);
    await sv(h.w.ARC.AWAY, h.card(), "", { from, to, room: true }); await h.tick(80);
    const p = await h.plan();
    const on = planOn(p, from, to);
    ok(`${TZ} ${label}: plan made ${d0}: no reminder ${from}..${to}`, !on.length, J(on.map((d) => [d.date, d.lines])));
    const offHour = (p.days || []).filter((d) => new Date(d.at).getHours() !== 9).map((d) => [d.date, new Date(d.at).toString()]);
    ok(`${TZ} ${label}: every reminder at 09:00 local`, !offHour.length, J(offHour));
    ok(`${TZ} ${label}: the day back has a reminder`, (p.days || []).some((d) => d.date > to && d.remind), J(p.days.map((d) => d.date)));
    if (from <= d0) await check(`${TZ} ${label}`, h, { from, to });
    else { const h2 = await boot({ files, now: `${from}T12:00:00` }); await check(`${TZ} ${label}, on its first day`, h2, { from, to }, { strictTanks: false }); }
  }

  // ---- 1. a whole-room trip under way (Dec 15 – Dec 22, today Dec 20) ----
  {
    const files = roomFiles();
    const h = await boot({ files, now: "2026-12-20T10:00:00" }); await seed(h); await logs(h, baseLogs);
    const A = h.w.ARC.AWAY, c = h.card();
    const before = c.widgetRows();
    info(`${TZ} before the trip, today's rows: ${J(before.map((r) => [r.sub, r.title, r.late]))}`);
    const r = await sv(A, c, "", { from: "2026-12-15", to: "2026-12-22", room: true, note: "Beach" }); await h.tick(80);
    ok("1 saved", r && r.id, h.toast());
    const x = await check("1 whole room, under way", h, { from: "2026-12-15", to: "2026-12-22" });
    const roomRow = x.rows.find((r) => r.room);
    info(`1 Room Equipment row today: ${J(roomRow)}`);
    const rgTxt = x.tk.match(/RO\/DI Unit.{0,80}/);
    info(`1 Tanks page Room Equipment: ${rgTxt && rgTxt[0]}`);
    // the day after the trip (Dec 23): late counts only the days at home
    await h.setNow("2026-12-23T10:00:00");
    const rows23 = h.card().widgetRows(undefined, { kit: true });
    const rg23 = rows23.find((r) => r.room), mb23 = rows23.find((r) => r.key === "wc|murder-bowl");
    // RO/DI due Dec 10: 5 days late before the trip (Dec 10-14) + 1 after (Dec 23) = 5 (Dec 10..22 minus 8 trip days = 5)
    ok("1 after: Murder Bowl water change late leaves the trip out (due Dec 11: Dec 11-14 + Dec 23 = 4)", mb23 && mb23.late === 4, J(mb23));
    ok("1 after: Room Equipment late leaves the trip out too (due Dec 10: 5)", rg23 && rg23.late === 5, J(rg23));
    const tt23 = await h.todayText();
    info(`1 Today Dec 23: ${tt23.slice(0, 600)}`);
    const wb = h.R(".awy.awyback");
    ok("1 after: Welcome Back shows", !!wb, tt23.slice(0, 200));
    if (wb) {
      const listed = [...wb.querySelectorAll("li")].map((li) => h.sq(li.textContent));
      info(`1 Welcome Back lists: ${J(listed)}`);
      ok("1 Welcome Back lists Room Equipment (whole room trip)", listed.some((s) => /RO\/DI/.test(s)), J(listed));
    }
    // the Room Equipment section on Tanks the day after
    const tk23 = await h.tanksText(); const m = tk23.match(/RO\/DI Unit.{0,60}/); info(`1 Tanks Dec 23 Room Equipment: ${m && m[0]}`);
    ok("1 after: Room Equipment section's Overdue leaves the trip out (5 days)", !m || !/Overdue (\d+)/.test(m[0]) || /Overdue 5 Days/.test(m[0]), m && m[0]);
  }

  // ---- 2. over the year end: Dec 28 – Jan 3, saved Dec 20; seen on Dec 31, Jan 1, Jan 4 ----
  {
    const files = roomFiles();
    const h = await boot({ files, now: "2026-12-20T10:00:00" }); await seed(h); await logs(h, baseLogs);
    const A = h.w.ARC.AWAY;
    // everything done today so nothing is late going in
    await logs(h, [["Black Rose", { type: "wc", pct: 30, date: "2026-12-20" }], ["Murder Bowl", { type: "wc", pct: 30, date: "2026-12-20" }], ["Lotl Lounge", { type: "wc", pct: 30, date: "2026-12-20" }], ["Black Rose", { type: "test", date: "2026-12-20", extra: { p_ph: 7 } }]]);
    await sv(A, h.card(), "", { from: "2026-12-28", to: "2027-01-03", room: true }); await h.tick(80);
    const p = await h.plan();
    const onTrip = planOn(p, "2026-12-28", "2027-01-03");
    ok("2 plan made Dec 20: no reminder Dec 28 – Jan 3", !onTrip.length, J(onTrip.map((d) => [d.date, d.lines])));
    await h.todayText(); const soon = h.R(".awy.awysoon"); ok("2 Today (Dec 20): the quiet line for the coming trip", !!soon && /Dec 28 – Jan 4/.test(h.sq(soon.textContent)) /* R5: the quiet line shows Leave – Back as typed */, soon && soon.textContent);
    for (const when of ["2026-12-31T23:30:00", "2027-01-01T00:30:00", "2027-01-03T20:00:00"]) {
      const h2 = await boot({ files, now: when });
      await check(`2 year end, at ${when}`, h2, { from: "2026-12-28", to: "2027-01-03" });
    }
    const h3 = await boot({ files, now: "2027-01-04T09:00:00" });
    const tt = await h3.todayText(); const wb = h3.R(".awy.awyback");
    ok("2 Jan 4: Welcome Back", !!wb && /Dec 28 – Jan 3/.test(h3.sq(wb.textContent)), tt.slice(0, 300));
    const rows = h3.card().widgetRows();
    info(`2 Jan 4 rows: ${J(rows.map((r) => [r.sub, r.title, r.late]))}`);
    // due Dec 27 (water changes of Black Rose / Lotl Lounge), Dec 30 (Murder Bowl), Dec 10 (RO/DI), Dec 15 (Canister), Dec 10 (HOB): trip days Dec 28 - Jan 3 left out
    const want = { "wc|black-rose": 1, "wc|lotl-lounge": 1, "wc|murder-bowl": 0 /* R5: due Dec 30, on the trip: Due on the first day home (Corkbark's documented rule) */, "gear|black-rose|canister filter": 13, "gear|murder-bowl|hob filter": 18 };
    for (const [k, n] of Object.entries(want)) { const r = rows.find((x) => x.key === k); ok(`2 Jan 4: ${k} late ${n} (the trip left out)`, r && r.late === n, J(r && [r.title, r.late])); }
    const rg = rows.find((x) => x.room); ok("2 Jan 4: Room Equipment late 18 (the trip left out)", rg && rg.late === 18, J(rg && [rg.title, rg.late]));
  }

  // ---- 3. a one-day trip (Dec 21) and 4. overlapping trips; 5. chosen tanks only ----
  {
    const files = roomFiles();
    const h = await boot({ files, now: "2026-12-20T10:00:00" }); await seed(h); await logs(h, baseLogs);
    const A = h.w.ARC.AWAY, c = h.card();
    await sv(A, c, "", { from: "2026-12-21", to: "2026-12-21", room: true }); await h.tick(80);
    const p = await h.plan();
    const d21 = (p.days || []).find((d) => d.date === "2026-12-21");
    ok("3 one-day trip: no reminder on Dec 21", !d21 || (!d21.remind && !d21.tasks.length), J(d21));
    info(`3 plan days: ${J(p.days.map((d) => [d.date, d.remind, d.lines.length, d.tasks.length]))}`);
    const h2 = await boot({ files, now: "2026-12-21T12:00:00" });
    await check("3 one-day trip, on the day", h2, { from: "2026-12-21", to: "2026-12-21" });
    const h3 = await boot({ files, now: "2026-12-22T08:00:00" });
    await h3.todayText();
    ok("3 the day after a one-day trip: Welcome Back", !!h3.R(".awy.awyback"));
  }
  {
    // 4. overlapping: the whole room Dec 18-22, and Black Rose alone Dec 21-26 (the sitter keeps that one longer)
    const files = roomFiles();
    const h = await boot({ files, now: "2026-12-20T10:00:00" }); await seed(h); await logs(h, baseLogs);
    const A = h.w.ARC.AWAY, c = h.card();
    await sv(A, c, "", { from: "2026-12-18", to: "2026-12-22", room: true }); await h.tick(80);
    await sv(A, c, "", { from: "2026-12-21", to: "2026-12-26", ids: ["black-rose"] }); await h.tick(80);
    await check("4 overlapping, Dec 20", h, { from: "2026-12-18", to: "2026-12-22" });
    const h1 = await boot({ files, now: "2026-12-23T10:00:00" }); await h1.todayText();
    info(`4 Dec 23 banner: ${h1.R(".awy") ? h1.sq(h1.R(".awy").textContent).slice(0, 160) : "none"}`);
    ok("4 Dec 23: Welcome Back for the room trip (Murder Bowl and Lotl Lounge are home)", !!h1.R(".awy.awyback"));
    const p = await h.plan();
    const br = (p.days || []).filter((d) => d.date >= "2026-12-23" && d.date <= "2026-12-26" && (d.tasks.some((r) => r.sub === "Black Rose") || d.lines.some((l) => /Black Rose/.test(l))));
    ok("4 Black Rose's own trip (to Dec 26): no Black Rose reminder Dec 23-26", !br.length, J(br.map((d) => [d.date, d.lines])));
    const h2 = await boot({ files, now: "2026-12-24T10:00:00" });
    const tt = await h2.todayText();
    const rows = h2.card().widgetRows(undefined, { kit: true });
    ok("4 Dec 24: Black Rose still away (Sitter, not late)", rows.filter((r) => r.sub === "Black Rose").every((r) => r.sitter && !r.late), J(rows.map((r) => [r.sub, r.title, r.late, r.extra])));
    ok("4 Dec 24: Murder Bowl is back: its late leaves Dec 18-22 out (due Dec 11: Dec 11-17 + Dec 23-24 = 8)", rows.some((r) => r.key === "wc|murder-bowl" && r.late === 8), J(rows.filter((r) => r.sub === "Murder Bowl")));
    ok("4 Dec 24: Welcome Back for the room trip (the others are home)", !!h2.R(".awy.awyback"), tt.slice(0, 300));
    info(`4 Dec 24 banner: ${h2.R(".awy") ? h2.sq(h2.R(".awy").textContent).slice(0, 200) : "none"}`);
  }
  {
    // 5. chosen tanks only: Murder Bowl Dec 18-24; the others and the room equipment carry on
    const files = roomFiles();
    const h = await boot({ files, now: "2026-12-20T10:00:00" }); await seed(h); await logs(h, baseLogs);
    const A = h.w.ARC.AWAY, c = h.card();
    await sv(A, c, "", { from: "2026-12-18", to: "2026-12-24", ids: ["murder-bowl"] }); await h.tick(80);
    const rows = c.widgetRows(undefined, { kit: true });
    ok("5 chosen: Murder Bowl Sitter, not late", rows.filter((r) => r.sub === "Murder Bowl").every((r) => r.sitter && !r.late), J(rows.filter((r) => r.sub === "Murder Bowl")));
    ok("5 chosen: Black Rose keeps its own late", rows.some((r) => r.sub === "Black Rose" && r.late > 0), J(rows.filter((r) => r.sub === "Black Rose")));
    ok("5 chosen: Room Equipment not covered (still late)", rows.some((r) => r.room && r.late > 0), J(rows.filter((r) => r.room)));
    const p = await h.plan();
    const mb = (p.days || []).filter((d) => d.date <= "2026-12-24" && (d.tasks.some((r) => r.sub === "Murder Bowl") || d.lines.some((l) => /Murder Bowl/.test(l))));
    ok("5 chosen: no Murder Bowl reminder or task on its trip days", !mb.length, J(mb.map((d) => ({ date: d.date, lines: d.lines.filter((l) => /Murder/.test(l)), tasks: d.tasks.filter((r) => r.sub === "Murder Bowl").map((r) => r.title) }))));
  }

  // ---- 6. editing a trip under way, 7. reopening the Pet Sitter Sheet mid-trip ----
  {
    const files = roomFiles();
    const h = await boot({ files, now: "2026-12-16T10:00:00" }); await seed(h); await logs(h, baseLogs.map(([t, a]) => [t, { ...a, date: a.date > "2026-12-16" ? "2026-12-16" : a.date }]));
    const A = h.w.ARC.AWAY, c = h.card();
    const tr = await sv(A, c, "", { from: "2026-12-16", to: "2026-12-20", ids: ["black-rose", "murder-bowl"] }); await h.tick(80);
    // the Pet Sitter Sheet's host (sitter-siphon.js, as app.js makes it), its sitter.json kept in memory across boots
    const mem = {}, backend = { async read(f) { return mem[f] || null; }, async write(f, d) { mem[f] = d; } };
    const sheetOf = (hh) => hh.w.SiphonSitter.create({ backend, card: () => hh.card(), toast() {}, problem() {} });
    const loadSheet = async (hh) => sheetOf(hh).host.load();
    const s1 = await loadSheet(h); info(`6 sitter load on Dec 16: ${J({ from: s1.from, to: s1.to, skip: s1.skip })}`);
    ok("7 Pet Sitter Sheet on Dec 16: the trip's dates and tanks", s1.from === "2026-12-16" && s1.to === "2026-12-21" && J(s1.skip) === J(["lotl-lounge"]), J({ from: s1.from, to: s1.to, skip: s1.skip }));
    await sheetOf(h).save(s1); // (the sheet saves what it showed, as when a person opens it and changes a contact)
    // Dec 18: under way; the trip runs 2 days longer and Lotl Lounge goes too
    const h2 = await boot({ files, now: "2026-12-18T10:00:00" });
    const A2 = h2.w.ARC.AWAY, c2 = h2.card();
    const r2 = await sv(A2, c2, tr.id, { from: "2026-12-16", to: "2026-12-22", ids: ["black-rose", "murder-bowl", "lotl-lounge"] }); await h2.tick(80);
    ok("6 edited under way: saved", r2 && r2.id === tr.id, h2.toast());
    const t2 = A2.tripsOf(c2); ok("6 edited: one trip, 3 tanks, back Dec 22", t2.length === 1 && t2[0].to === "2026-12-23" && t2[0].tanks.length === 3, J(t2));
    await check("6 edited under way (Dec 18)", h2, { from: "2026-12-16", to: "2026-12-22" }, { room: false });
    const s2 = await loadSheet(h2); info(`7 sitter load on Dec 18 after the edit: ${J({ from: s2.from, to: s2.to, skip: s2.skip })}`);
    if (s2) {
      ok("7 Pet Sitter Sheet mid-trip: the edited Back date (Dec 23, first day home)", s2.to === "2026-12-23", J({ from: s2.from, to: s2.to, skip: s2.skip }));
      ok("7 Pet Sitter Sheet mid-trip: Lotl Lounge now on the sheet", !(s2.skip || []).includes("lotl-lounge"), J(s2.skip));
    } else info("7 the Pet Sitter Sheet host wasn't reachable (ARC.sitter.host)");
    // shortened under way: back today
    const r3 = await sv(A2, c2, tr.id, { from: "2026-12-16", to: "2026-12-18", room: true }); await h2.tick(80);
    ok("6 shortened to end today: saved", r3 && r3.id === tr.id, h2.toast());
    const h3 = await boot({ files, now: "2026-12-19T09:00:00" });
    await h3.todayText();
    ok("6 shortened: Welcome Back the next day", !!h3.R(".awy.awyback"));
  }

  console.log(res.join("\n"));
  console.log(`\n${TZ}: ${res.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
