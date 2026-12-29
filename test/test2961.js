// Leaflitter Maintenance Days in the app (test2961; the app's clock: Thu Dec 24 2026): More → Maintenance Days (weekday
// chips Mon first, Move Due Dates Earlier | Closest | Later, a toast on Save), the due dates that move (Today's counts, the
// tiles' popup wording, Coming Up, the widget, the daily reminder: all from the card's dueOf, so they agree), the ones that
// don't (every 3 days < the gap, Keep Exact Date in Edit Bin, quarantine), Overdue counted from the moved date, the
// dashboard (no app setting) unchanged, and the setting through a backup file and Undo Restore.
const B = require("./iso-boot.js");
const { check, done, tick } = B;
async function seed(a, list) {
  const run = (s, d) => a.w.IsoScripts.runScript(a.w.IsoApp.store, s, d);
  await a.w.IsoApp.local.run(async () => {
    for (const [n] of list) { const r = await run("isopod_add", { species: n, count: "" }); if (!r.ok) throw new Error(r.error); }
    const ops = list.map(([n, d, status]) => { const it = a.lists().tanks.find((x) => x.summary === n); return { op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), ...d }), status: status || "completed" }; });
    await a.w.IsoApp.store.applyOps(ops);
  });
  a.w.IsoApp.local.notify(); await tick(150);
}
const off = { protein: 0, calcium: 0, topup: 0 };
const BINS = [
  ["Dairy Cow", { id: "b-dc", added: "2026-11-01", last_care: "2026-12-20", every: { mist: 7, ...off } }], // real Sun Dec 27 → Mon Dec 28
  ["Rubber Ducky", { id: "b-rd", added: "2026-11-01", last_care: "2026-12-23", every: { mist: 3, ...off } }], // every 3: stays Sat Dec 26
  ["Zebra", { id: "b-ze", added: "2026-11-01", last_care: "2026-12-20", maintExact: true, every: { mist: 7, ...off } }], // Keep Exact Date: Sun Dec 27
  ["Orange Vigor", { id: "b-ov", added: "2026-11-01", last_care: "2026-12-10", every: { mist: 7, ...off } }, "needs_action"], // real Thu Dec 17 (Mon Dec 14 passed) → Mon Dec 21 (3 late)
  ["Quarantined", { id: "b-q", added: "2026-11-01", last_care: "2026-12-23", every: { mist: 0, ...off }, quarantine: { since: "2026-12-01", days: 30 } }], // quarantine ends Thu Dec 31: never moves
];
const onDay = (sch, date) => (sch.find((d) => d.date === date) || { items: [] }).items.map((x) => x.bin).sort();
const dayOf = (sch, bin, kind = "Misting") => { for (const d of sch) if (d.items.some((x) => x.bin === bin && x.kind === kind)) return d.date; return ""; };
const restore = async (h, text) => { await h.w.IsoApp.restore(text); await tick(50); const go = h.w.document.getElementById("rgo"); if (go) { go.click(); await tick(700); } return !!go; };
(async () => {
  const a = await B.boot({});
  await seed(a, BINS);
  const W = a.w, A = W.IsoApp, sb = () => W.document.getElementById("sheetbody");
  let sch = a.card.dueSchedule(14);
  check(dayOf(sch, "Dairy Cow") === "2026-12-27" && dayOf(sch, "Zebra") === "2026-12-27" && dayOf(sch, "Rubber Ducky") === "2026-12-26", "off (the default): every due date as its schedule has it");
  // ---- More → Maintenance Days ----
  await a.tab("more");
  const row = a.$('[data-app="maint"]');
  check(!!row && /Maintenance Days/.test(row.textContent) && /Off/.test(row.textContent), "More has Maintenance Days, saying Off");
  await a.click(row, 80);
  const chips = [...sb().querySelectorAll("[data-md]")].map((b) => b.textContent);
  check(JSON.stringify(chips) === JSON.stringify(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]), `weekday chips, Monday first (${chips})`);
  const seg = [...sb().querySelectorAll("[data-mm]")];
  check(seg.map((b) => b.textContent).join("|") === "Earlier|Closest|Later" && seg[1].getAttribute("aria-pressed") === "true", "Move Due Dates: Earlier | Closest | Later, Closest picked");
  check(/Jobs still follow their schedules; their due dates move to these days\./.test(sb().textContent), "the muted line under it");
  // (the shared kit's buttons say min-height: var(--k-tap), which jsdom leaves unresolved: the kit's own --k-tap is 48px)
  const tapPx = (v) => (/^var\(--k-tap\)$/.test(v) && /--k-tap: 48px/.test((W.APPKIT && W.APPKIT.css) || "") ? 48 : parseFloat(v));
  check([...sb().querySelectorAll("[data-md],[data-mm],#mdsave")].every((b) => tapPx(W.getComputedStyle(b).minHeight) >= 48), "every chip and button is at least 48px tall");
  sb().querySelector('[data-md="1"]').click(); sb().querySelector('[data-md="5"]').click(); sb().querySelector('[data-md="5"]').click(); // Fri on, then off again
  check(sb().querySelector('[data-md="1"]').getAttribute("aria-pressed") === "true" && sb().querySelector('[data-md="5"]').getAttribute("aria-pressed") === "false", "a chip toggles");
  await a.click(sb().querySelector("#mdsave"), 300);
  check(a.toast() === "✅ Maintenance Days: Mon · Closest", `Save toasts ("${a.toast()}")`);
  check(W.localStorage.getItem("isopod/maint") === JSON.stringify({ days: [1], mode: "closest" }), `stored as {days, mode} (${W.localStorage.getItem("isopod/maint")})`);
  check(/Mon · Closest/.test(a.$('[data-app="maint"]').textContent), "the More row says Mon · Closest");
  // ---- what moved ----
  sch = a.card.dueSchedule(14);
  check(dayOf(sch, "Dairy Cow") === "2026-12-28", `misting every 7 days, last Sun Dec 20: due Mon Dec 28 (was Sun Dec 27): ${dayOf(sch, "Dairy Cow")}`);
  check(dayOf(sch, "Rubber Ducky") === "2026-12-26", "misting every 3 days (shorter than the 7-day gap): stays Sat Dec 26");
  check(dayOf(sch, "Zebra") === "2026-12-27", "Keep Exact Date: stays Sun Dec 27");
  const ov = sch[0].items.find((x) => x.bin === "Orange Vigor");
  check(ov && ov.late === 3, `overdue counts from the moved date: real Thu Dec 17, rolled on to Mon Dec 21 → 3 days late (${ov && ov.late})`);
  check(dayOf(sch, "Quarantined", "Quarantine Done") === "2026-12-31", "a quarantine countdown never moves (Thu Dec 31)");
  // Today, the widget and the reminder agree (all from dueOf)
  const plan = A.remPlan(), dbd = sch;
  const remDays = plan.map((n) => n.extra.wall.slice(0, 10));
  // (one per colony since 29 Dec 2026, test4530: a day's reminders read together)
  const dayN = (date) => { const l = plan.filter((n) => n.extra.wall.startsWith(date)); return l.length ? { body: l.map((n) => n.body).join(" · ") } : null; };
  const r27 = dayN("2026-12-27");
  check(r27 && /Zebra/.test(r27.body) && !/Dairy Cow/.test(r27.body), `the reminder for Sun Dec 27 has Zebra, not Dairy Cow (${r27 && r27.body})`);
  const r28 = dayN("2026-12-28");
  check(r28 && /Dairy Cow/.test(r28.body), `the reminder on Mon Dec 28 names Dairy Cow (${r28 && r28.body})`);
  await tick(600);
  const wj = a.widget[a.widget.length - 1];
  check(wj && wj.days["2026-12-28"].rows.some((r) => r.name === "Dairy Cow") && !wj.days["2026-12-27"].rows.some((r) => r.name === "Dairy Cow"), "the widget's Mon Dec 28 lists Dairy Cow, its Sun Dec 27 doesn't");
  check(wj && wj.rows.some((r) => r.name === "Orange Vigor" && r.late === 3), "the widget's today: Orange Vigor 3 days late");
  const bad = A.remPlan().length ? [] : ["none"]; // (the plan is the widget's and Today's: dueByDay)
  for (const d of dbd.slice(1)) { const n = dayN(d.date); const want = [...new Set(d.items.map((it) => it.bin))]; if (want.length && !(n && want.every((b) => n.body.includes(b)))) bad.push(d.date); if (!want.length && n && !/Orange Vigor/.test(n.body)) bad.push(d.date); }
  check(!bad.length, `the reminder and the schedule agree on every day (${bad})`);
  await a.tab("today");
  const todayTxt = a.$(".iso-app") ? a.$(".iso-app").textContent : a.sr().textContent;
  check(/Orange Vigor/.test(todayTxt) && !/Dairy Cow.*Needs|Rubber Ducky.*Overdue/.test(todayTxt), "Today lists Orange Vigor as due");
  const badge = a.$('.iso-nav [data-tab="today"] .nb');
  check(badge && badge.textContent === "1", `the Today badge counts what's due today: 1 (${badge && badge.textContent})`);
  // the popup says why the date moved
  await a.tab("colonies");
  await a.click('[data-open="Dairy Cow"]', 80);
  check(/Due (In \d+d|Today) \(Maintenance Day\)/.test(a.sr().textContent), "the colony popup: \"Due In 3d (Maintenance Day)\" (R7 #31: one wording)");
  // ---- Edit Bin: Keep Exact Date ----
  await a.click("#editbtn", 80);
  const mx = a.$("#ed_mexact");
  check(!!mx && !mx.checked && /Keep Exact Date/.test(mx.parentElement.textContent), "Edit Bin has Keep Exact Date while Maintenance Days are on");
  mx.checked = true; await a.click("#edsave", 250);
  check(/^✅ Saved: Dairy Cow/.test(a.toast()) && a.bins().find((x) => x.name === "Dairy Cow").d.maintExact === true, `saved on the bin with a toast ("${a.toast()}")`);
  check(dayOf(a.card.dueSchedule(14), "Dairy Cow") === "2026-12-27", "and its date is exact again: Sun Dec 27");
  await a.click("#editbtn", 80); a.$("#ed_mexact").checked = false; await a.click("#edsave", 250);
  check(a.bins().find((x) => x.name === "Dairy Cow").d.maintExact === undefined && dayOf(a.card.dueSchedule(14), "Dairy Cow") === "2026-12-28", "turned off: the field is removed and the date moves again");
  await a.back(); await a.back();
  // ---- Later and Earlier ----
  A.maintSave({ days: [1, 5], mode: "earlier" });
  const e = dayOf(a.card.dueSchedule(14), "Dairy Cow");
  check(e === "2026-12-25", `Mon + Fri, Earlier: Sun Dec 27 → Fri Dec 25 (${e})`);
  A.maintSave({ days: [1, 5], mode: "later" });
  check(dayOf(a.card.dueSchedule(14), "Dairy Cow") === "2026-12-28", "Mon + Fri, Later: Sun Dec 27 → Mon Dec 28");
  // ---- the dashboard has no app setting: nothing moves ----
  const keep = A.maint; A.maint = undefined;
  check(dayOf(a.card.dueSchedule(14), "Dairy Cow") === "2026-12-27", "without the app's setting (the dashboard card): Sun Dec 27, unmoved");
  A.maint = keep;
  // ---- the backup file ----
  A.maintSave({ days: [1], mode: "closest" });
  const doc = await A.backupFile(), text = JSON.stringify(doc);
  check(JSON.stringify(doc.maint) === JSON.stringify({ days: [1], mode: "closest" }), `the backup has it (${JSON.stringify(doc.maint)})`);
  const n = await B.boot({});
  check(n.w.localStorage.getItem("isopod/maint") === null, "a new phone starts with Maintenance Days off");
  await restore(n, text); await tick(400);
  check(JSON.stringify(n.w.IsoApp.maint()) === JSON.stringify({ days: [1], mode: "closest" }), "restored on a new phone: Mon · Closest");
  check(dayOf(n.card.dueSchedule(14), "Dairy Cow") === "2026-12-28", "and the restored colony's misting is on Mon Dec 28");
  n.w.document.getElementById("toastact").click(); await tick(800);
  check(n.w.IsoApp.maint().days.length === 0, "Undo Restore: off again, as the phone had it");
  const o = await B.boot({ ls: { "isopod/maint": JSON.stringify({ days: [6], mode: "later" }) } });
  await restore(o, JSON.stringify({ ...doc, maint: undefined })); await tick(400);
  check(JSON.stringify(o.w.IsoApp.maint()) === JSON.stringify({ days: [6], mode: "later" }), "an older backup without it keeps the phone's setting");
  // ---- off again ----
  await a.tab("more"); await a.click('[data-app="maint"]', 80);
  sb().querySelector('[data-md="1"]').click(); await a.click(sb().querySelector("#mdsave"), 300);
  check(a.toast() === "✅ Maintenance Days Off" && W.localStorage.getItem("isopod/maint") === null, `turned off: "${a.toast()}", nothing stored`);
  await a.tab("colonies"); await a.click('[data-open="Rubber Ducky"]', 80); await a.click("#editbtn", 80);
  check(!a.$("#ed_mexact"), "Edit Bin has no Keep Exact Date while they're off");
  done("test2961");
})().catch((e) => { console.log("FAIL - " + (e.stack || e)); process.exit(1); });
