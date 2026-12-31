// Leaflitter reminder buttons (test4510): a day's reminder about one colony's one job has Misted + Fed (misting) or Done
// (Protein, Calcium, Top-Up), registered as Capacitor action types before scheduling (foreground: iPhone opens the app); a
// day's summary (several colonies, test4530) has none. extra.bin / extra.binId: a tap opens that colony, a grouped reminder Today. The
// buttons log through Today's own Done (card._tendBin / card._quickLog: same entry, toast with Undo, reminders planned
// again); the same press delivered twice logs once; a job not due any more logs nothing.
const { boot, check, done, tick } = require("./iso-boot.js");
const withLN = (w) => {
  const L = w.Capacitor.Plugins.LocalNotifications, sched = L.schedule;
  w.__ln = { listeners: {}, types: null, early: 0 };
  L.addListener = (ev, fn) => { w.__ln.listeners[ev] = fn; return { remove() {} }; };
  L.registerActionTypes = async ({ types }) => { w.__ln.types = JSON.parse(JSON.stringify(types)); };
  L.schedule = async (o) => { if (!w.__ln.types) w.__ln.early++; return sched(o); };
};
const log = (a, species, event, date) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species, event, date } });
const entries = (a, name, ev) => a.lists().log.map((x) => JSON.parse(x.description)).filter((d) => d.species === name && d.event === ev);
const shape = (d) => JSON.stringify(Object.fromEntries(Object.entries({ ...d, fx: d.fx && { ...d.fx, at: 0 } }).filter(([k]) => !["id", "date", "at", "ts", "sortKey", "updated", "stamp", "time"].includes(k)).sort()));
(async () => {
  const a = await boot({ setup: withLN });
  await a.w.IsoApp.samples(); await tick(250);
  a.w.localStorage.setItem("isopod/remind", "on");
  a.w.localStorage.setItem("isopod/remEach", "1"); // (One Per Colony: the buttons are on those; the default is one summary, test5952)
  await log(a, "Rubber Ducky", "Misted & Fed", "2026-12-10"); await tick(900);
  const fire = (ev) => a.w.__ln.listeners.localNotificationActionPerformed(JSON.parse(JSON.stringify(ev)));
  check(typeof (a.w.__ln.listeners.localNotificationActionPerformed) === "function", "the app listens for reminder taps and buttons");
  const T = a.w.__ln.types || [];
  check(JSON.stringify(T.map((x) => [x.id, x.actions.map((y) => [y.id, y.title, y.foreground])])) === JSON.stringify([["lf-mist", [["tend", "Misted + Fed", true]]], ["lf-done", [["done", "Done", true]]]]), "action types: Misted + Fed, Done: " + JSON.stringify(T));
  check(a.w.__ln.early === 0, "registered before anything is scheduled");
  let plan = a.w.IsoApp.remPlan();
  const ducky = a.bins().find((b) => b.name === "Rubber Ducky");
  // (Dec 30 2026: two samples added Thursday and never misted are due the next Monday, Dec 28, as the weekly reset leaves them; Rubber Ducky is due every day)
  const d25 = plan.find((n) => n.extra.day === "2026-12-25"), d31 = plan.find((n) => n.extra.day === "2026-12-28" && n.groupSummary);
  const c31 = plan.filter((n) => n.extra.day === "2026-12-28" && !n.groupSummary);
  check(d25 && d25.actionTypeId === "lf-mist" && d25.extra.bin === "Rubber Ducky" && d25.extra.binId === ducky.d.id && d25.extra.ev === "Misted & Fed", "one colony's misting: Misted + Fed, its id in extra: " + JSON.stringify(d25));
  check(d31 && /^Leaflitter · 3 Colonies To Tend$/.test(d31.title) && !d31.actionTypeId && !d31.extra.bin && !d31.extra.binId, "three colonies: a summary with no button and no colony: " + JSON.stringify(d31));
  check(c31.length === 3 && c31.every((n) => n.actionTypeId === "lf-mist" && n.extra.bin && n.group === d31.group && n.threadIdentifier === d31.group), "and one per colony, each with Misted + Fed, in its group: " + JSON.stringify(c31.map((n) => n.extra.bin)));
  // taps: one colony → its page; grouped → Today
  fire({ actionId: "tap", notification: d25 }); await tick(80);
  check(a.card._state.open === "Rubber Ducky", "a one-colony reminder opens that colony");
  fire({ actionId: "tap", notification: d31 }); await tick(80);
  check(a.card._state.tab === "today" && !a.card._state.open, "the summary opens Today");
  // Misted + Fed, delivered twice (a cold start): logged once, with the toast and Undo
  const n0 = entries(a, "Rubber Ducky", "Misted & Fed").length;
  fire({ actionId: "tend", notification: d25 }); fire({ actionId: "tend", notification: d25 }); await tick(900);
  const viaRem = entries(a, "Rubber Ducky", "Misted & Fed");
  check(viaRem.length === n0 + 1, `logged once (${n0} → ${viaRem.length})`);
  check(/^✅ Logged: /.test(a.toast()) && /Rubber Ducky/.test(a.toast()), "the app's own toast says so: " + a.toast());
  check(!!a.w.document.querySelector("#toast:not(.hidden) #toastundo:not(.hidden), #toast:not(.hidden) [id*=undo]") || /Undo/.test(a.w.document.getElementById("toast").textContent), "with Undo");
  await tick(1000);
  plan = a.w.IsoApp.remPlan();
  check(!plan.some((n) => n.extra.day < "2026-12-31" && /Rubber Ducky/.test(n.body)), "planned again: Rubber Ducky isn't due before Dec 31 now");
  check([...a.pending.values()].every((n) => !(n.extra.day < "2026-12-31" && /Rubber Ducky/.test(n.body))), "and the phone's reminders were replaced");
  fire({ actionId: "tend", notification: d25 }); await tick(500);
  check(entries(a, "Rubber Ducky", "Misted & Fed").length === n0 + 1, "a later delivery of the same press: still once");
  fire({ actionId: "tend", notification: { ...d25, id: 9113 } }); await tick(500);
  check(entries(a, "Rubber Ducky", "Misted & Fed").length === n0 + 1 && /Nothing To Log/.test(a.toast()), "not due any more: nothing logged, said so: " + a.toast());
  // the same entry as Today's 💧 Done (another phone, same colonies)
  const b = await boot({ setup: withLN });
  await b.w.IsoApp.samples(); await tick(250);
  await log(b, "Rubber Ducky", "Misted & Fed", "2026-12-10"); await tick(900);
  await b.tab("today");
  await b.click('[data-tjob="mist"][data-bin="Rubber Ducky"]', 900);
  const viaToday = entries(b, "Rubber Ducky", "Misted & Fed").pop(), mine = viaRem[viaRem.length - 1];
  check(shape(mine) === shape(viaToday), "the reminder's Misted + Fed is Today's Done: " + shape(mine) + " / " + shape(viaToday));
  // Protein overdue for one colony: Done logs Today's quick Protein
  await log(a, "Powder Orange", "Protein", "2026-12-08"); await tick(900);
  plan = a.w.IsoApp.remPlan();
  const p25 = plan.find((n) => n.extra.day === "2026-12-25");
  check(p25 && p25.actionTypeId === "lf-done" && p25.extra.bin === "Powder Orange" && p25.extra.ev === "Protein", "one colony's Protein: Done: " + JSON.stringify(p25));
  const p0 = entries(a, "Powder Orange", "Protein").length;
  fire({ actionId: "done", notification: p25 }); fire({ actionId: "done", notification: p25 }); await tick(900);
  check(entries(a, "Powder Orange", "Protein").length === p0 + 1, `Protein logged once (${p0} → ${entries(a, "Powder Orange", "Protein").length}) ${a.toast()}`);
  check(a.card._state.open === "Powder Orange", "on Powder Orange's page");
  // a colony that's gone: nothing logged, Today
  fire({ actionId: "done", notification: { ...p25, id: 9112, extra: { ...p25.extra, bin: "Nope", binId: "nope" } } }); await tick(300);
  check(/Not Logged: That Colony Isn't On This Phone/.test(a.toast()) && a.card._state.tab === "today", "a gone colony: not logged, said so");
  done("test4510");
})().catch((e) => { console.error(e); process.exit(1); });
