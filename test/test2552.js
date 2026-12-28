// Siphon Away Dates, the D3 blockers (test2552): with Room Equipment (an RO/DI unit due Dec 10) and a low supply in the
// room, a Whole Room trip under way (Leave Dec 15, Back Dec 23: away Dec 15-22, today Dec 20) shows nothing Overdue or red
// on Tanks, a tank page or the Room Equipment section, and the phone reminder plan has no reminder and no task on a trip
// day (D3 #1a-b, #2). A trip for chosen tanks keeps that tank's tasks out of today's reminder (#1a). A low supply's
// reminder never moves onto a trip day (#1c). After a trip, today's water change and Room Equipment rows leave the trip
// out like the tank's own status (#3). Overlapping trips: Welcome Back for the tanks that are home while another trip is
// still on (#8).
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
const EXTRA = ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"];
const J = JSON.stringify;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const lateWords = /Overdue|\bLate\b/;

async function start(files, now, remTime = "09:00") {
  const plans = [];
  const h = await boot({ files, now, extra: EXTRA, before: (w) => {
    w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: remTime }));
    w.Capacitor.Plugins.LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() { return {}; }, async cancel() {}, async getPending() { return { notifications: [] }; } };
    w.Capacitor.Plugins.SiphonReminders = { async set({ plan }) { plans.push(JSON.parse(plan)); return { ok: true, enabled: true, exact: false, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() { return { ok: true }; }, async test() { return { ok: true }; }, addListener() { return { remove() {} }; } };
  } });
  h.plan = async () => { const n = plans.length, el = h.$("remtime"); el.value = remTime; el.dispatchEvent(new h.w.Event("change")); for (let i = 0; i < 60 && plans.length === n; i++) await tick(40); assert.ok(plans.length > n, "a plan was handed over"); return plans[plans.length - 1]; };
  h.tanksText = async () => { const c = h.card(); c.appTab("tanks"); c._state && (c._state.appGroup = null); await tick(60); const st = [...h.root().querySelectorAll(".k-stat")].find((x) => /Overdue/.test(x.textContent)); h.lateStat = st ? h.sq(st.querySelector(".k-stat-n").textContent) : null; return h.sq([...h.root().children].map((x) => x.nodeName === "STYLE" ? "" : x.textContent).join(" ").replace(st ? st.textContent : "\u0000", "")); }; // (the kit's stat strip always says Overdue: its number is checked instead)
  h.suppliesText = async () => { const c = h.card(); c.appTab("tanks"); (c._state || c.s).appGroup = "supplies"; c._render ? c._render() : null; await tick(60); return h.sq(h.root().textContent); }; // (Room Equipment lives under Tanks → Supplies, D8 #5)
  return h;
}
const roomFiles = () => ({ "fishroom/supplies.json": J([rec("RO/DI Unit", { id: "rg-1", kind: "gear", gk: "rodi", every: 30, everyU: "d", last: "2026-11-10", added: "2026-11-01" }), rec("Prime", { id: "s1", name: "Prime", qty: 1, low: 2, unit: "bottle" })]) });
const logs = async (h, list) => { for (const [tank, a] of list) { const r = await h.send("fish_log", { tank, ...a }); assert.ok(r && r.ok !== false, J(r)); } await tick(60); };
const more = [["Black Rose", { type: "test", date: "2026-12-10", extra: { p_ph: 7 } }], ["Black Rose", { type: "filter", what: "Canister Filter", date: "2026-11-15", extra: { act: "Cleaned" } }], ["Murder Bowl", { type: "filter", what: "HOB Filter", date: "2026-11-10", extra: { act: "Cleaned" } }]];
const onTrip = (p, from, to) => (p.days || []).filter((d) => d.date >= from && d.date <= to && (d.remind || d.tasks.length));

(async () => {
  // ---- a Whole Room trip under way ----
  {
    const files = roomFiles(), h = await start(files, "2026-12-20T10:00:00");
    await seed(h); await logs(h, more);
    const c = h.card(), A = h.w.ARC.AWAY;
    assert.ok(c.widgetRows().some((r) => r.room && r.late === 10), "before: the RO/DI unit is 10 days late");
    assert.ok(await A.save(c, "", { from: "2026-12-15", to: "2026-12-23", room: true })); await tick(80);
    const tk = await h.tanksText();
    assert.ok(!lateWords.test(tk), `Tanks: nothing Overdue (${(tk.match(/.{0,60}(Overdue|Late).{0,30}/g) || []).join(" | ")})`);
    assert.ok(h.lateStat === null || h.lateStat === "0", `Tanks: the stat strip says 0 Overdue (${h.lateStat})`);
    assert.strictEqual(h.RA(".due.lv-late").length, 0, "no tank drawn red");
    const sup = await h.suppliesText(); assert.ok(/RO\/DI Unit.{0,40}With The Sitter/.test(sup), "Room Equipment: With The Sitter, not Overdue");
    for (const t of c._model().tanks.filter((x) => !x.archived && x.awayNow)) {
      c._state.open = t.uid; await h.render();
      const pg = h.sq((h.R("#ov") || {}).textContent || "");
      assert.ok(pg && !lateWords.test(pg), `${t.name}'s page: nothing Overdue (${(pg.match(/.{0,50}(Overdue|Late).{0,30}/g) || []).join(" | ")})`);
      c._state.open = null; await h.render();
    }
    assert.ok(c.widgetRows().every((r) => !r.late && r.sitter), "the widget today: Sitter, never late");
    const p = await h.plan(), on = onTrip(p, "2026-12-20", "2026-12-22");
    assert.strictEqual(on.length, 0, `no reminder or task on a trip day: ${J(on.map((d) => [d.date, d.lines, d.tasks.map((r) => r.title)]))}`);
    const back = p.days.find((d) => d.date === "2026-12-23");
    assert.ok(back && back.remind && back.lines.some((l) => /Room Equipment/.test(l)), "the first day home reminds, Room Equipment too");
    assert.ok(back.lines.some((l) => /^Supply Low: Prime/.test(l)), `today's low supply waits for the first day home: ${J(back.lines)}`);
    const sch = c.dueSchedule(14);
    assert.ok(!sch.some((x) => x.date <= "2026-12-22"), "the widget's days: nothing on trip days");

    // ---- after the trip (Dec 26): the late counts leave the trip out, everywhere alike (#3) ----
    const h2 = await start(files, "2026-12-26T10:00:00"), c2 = h2.card();
    const rows = c2.widgetRows(undefined, { kit: true }), mb = c2._model().tanks.find((t) => t.id === "murder-bowl");
    const wc = rows.find((r) => r.key === "wc|murder-bowl"), rg = rows.find((r) => r.room);
    // due Dec 11: Dec 12-14 and Dec 23-26 late (the trip's Dec 15-22 left out) = 7; the RO/DI unit due Dec 10: 8
    assert.strictEqual(wc && wc.late, 7, J(wc)); assert.strictEqual(mb.statusText, "Water Change Overdue 7d", "the row says what the tank says");
    assert.strictEqual(rg && rg.late, 8, J(rg));
    const tk2 = await h2.suppliesText();
    assert.ok(/RO\/DI Unit.{0,40}Overdue 8d/.test(tk2), (tk2.match(/RO\/DI Unit.{0,60}/) || [""])[0]);
    c2._state.open = mb.uid; await h2.render();
    assert.ok(/Water Change\s*Overdue 7d/.test(h2.sq(h2.R("#ov").textContent)), "the tank page: 7 days too");
  }
  // ---- a trip for chosen tanks: its tasks stay out of today's reminder (#1a) ----
  {
    const h = await start(roomFiles(), "2026-12-20T07:00:00");
    await seed(h); await logs(h, more);
    const c = h.card();
    assert.ok(await h.w.ARC.AWAY.save(c, "", { from: "2026-12-18", to: "2026-12-25", ids: ["murder-bowl"] })); await tick(80);
    const p = await h.plan(), d0 = p.days.find((d) => d.date === "2026-12-20");
    assert.ok(d0 && d0.tasks.length && d0.tasks.every((r) => r.sub !== "Murder Bowl" && !r.sitter), J(d0 && d0.tasks.map((r) => [r.sub, r.title])));
    assert.ok(d0.tasks.some((r) => r.sub === "Black Rose"), "Black Rose's own tasks still remind");
    assert.ok(!p.days.some((d) => d.date <= "2026-12-24" && (d.tasks.some((r) => r.sub === "Murder Bowl") || d.lines.some((l) => /Murder Bowl/.test(l)))), "no Murder Bowl reminder on its trip days");
  }
  // ---- a one-day Whole Room trip tomorrow, today's reminder time already passed: the low supply skips Dec 21 (#1c) ----
  {
    const h = await start(roomFiles(), "2026-12-20T10:00:00");
    await seed(h); await logs(h, more);
    assert.ok(await h.w.ARC.AWAY.save(h.card(), "", { from: "2026-12-21", to: "2026-12-21", room: true })); await tick(80);
    const p = await h.plan(), d21 = p.days.find((d) => d.date === "2026-12-21"), d22 = p.days.find((d) => d.date === "2026-12-22");
    assert.ok(!d21 || (!d21.remind && !d21.tasks.length), `nothing on the one-day trip: ${J(d21)}`);
    assert.ok(d22 && d22.remind && d22.lines.some((l) => /^Supply Low: Prime/.test(l)), `the low supply on the next day home: ${J(d22 && d22.lines)}`);
  }
  // ---- overlapping trips: the Whole Room home Dec 20, Black Rose away until Dec 24 (#8) ----
  {
    const h = await start(roomFiles(), "2026-12-20T10:00:00");
    await seed(h); await logs(h, more);
    const c = h.card(), A = h.w.ARC.AWAY;
    await A.save(c, "", { from: "2026-12-15", to: "2026-12-20", room: true }); await tick(80);
    await A.save(c, "", { from: "2026-12-18", to: "2026-12-24", ids: ["black-rose"] }); await tick(80);
    c.appTab("today"); await tick(60);
    const now = h.R(".awy.awynow"), wb = h.R(".awy.awyback");
    assert.ok(now && /Away Until Dec 23/.test(now.textContent) && /Black Rose/.test(now.textContent), "Black Rose's trip is on");
    assert.ok(wb, "Welcome Back for the room trip too");
    const listed = [...wb.querySelectorAll("li")].map((li) => h.sq(li.textContent));
    assert.ok(listed.length && listed.every((s) => !/Black Rose/.test(s)), `only the tanks that are home: ${J(listed)}`);
    assert.ok(listed.some((s) => /Murder Bowl/.test(s)) && listed.some((s) => /RO\/DI/.test(s)), J(listed));
    assert.ok(/You were away Dec 15 – Dec 19\./.test(h.sq(wb.textContent)), "the days away, not the Back day");
  }
  console.log("test2552 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
