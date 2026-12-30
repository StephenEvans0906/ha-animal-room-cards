// Leaflitter Away Dates (test2241, isoroom.js + the Pet Sitter Sheet's opt-in box in app/www/sitter.js): the box is on the
// sheet's Dates Away card (48px), saves at once with a toast and refuses dates that aren't a trip; while away (fixed clock:
// Thu Dec 24 2026) Today shows one Away card instead of the due lists, the tab badge is 0, the daily reminder and the widget
// have nothing on trip days and carry what fell due to the day back; opening the sheet mid-trip keeps the Leave date;
// I'm Back ends the trip (Undo puts it back); after the trip a Welcome Back card (entries logged, room range) shows until
// Got It; days late count from the day back. Older sitter.json (no `away`) loads as off; `away` is kept only when true.
const B = require("./iso-boot.js");
const { check, done, tick } = B;
const bin = (name, last) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: JSON.stringify({ id: `bin-${name}`, added: "2026-12-01", last_care: last, protein: "2026-12-20", calcium: "2026-12-20", count: 20, v: 1, every: { mist: 3 } }) });
const sitter = (o) => JSON.stringify({ v: 1, owner: { name: "Sam", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "", itemNotes: {}, skip: [], ...o });
const files = (s) => ({ "fishroom/tanks.json": JSON.stringify([bin("Rubber Ducky", "2026-12-21"), bin("Zebra", "2026-12-23")]), "fishroom/log.json": "[]", ...(s ? { "fishroom/sitter.json": s } : {}) });
const badge = (h) => { const n = h.$('.iso-nav [data-tab="today"] .nb'); return n ? n.textContent : "0"; };
(async () => {
  // ---- an older sitter.json (no `away`): off, everything as before ----
  const o = await B.boot({ files: files(sitter({ from: "2026-12-26", to: "2027-01-02" })) }); await tick(300);
  check(o.w.IsoApp.sitterLoad().away === undefined, "an older sitter.json loads with Away Dates off (no `away` key)");
  await o.tab("today");
  check(!o.$(".iso-away") && o.$('[data-tjob="mist"][data-bin="Rubber Ducky"]'), "Today lists what's due as before");
  check(JSON.stringify(o.w.SitterSheet.norm({ away: false })).indexOf("away") < 0 && o.w.SitterSheet.norm({ away: true }).away === true, "norm keeps `away` only when ticked (other apps' files unchanged)");

  // ---- the box on the sheet ----
  await o.tab("more"); await o.click('[data-app="sitter"]', 200);
  const D = o.w.document, $ = (id) => D.getElementById(id);
  const box = $("st_away");
  check(box && box.type === "checkbox" && !box.checked && /Pause Today And Reminders While I'm Away/.test(box.closest("label").textContent), "the sheet's Dates Away card has the box, unticked");
  check(/stcheck/.test(box.closest("label").className) && /min-height:48px/.test(D.getElementById("sitterstyle").textContent.match(/label\.stcheck\{[^}]+\}/)[0]), "its whole row is a 48px tap target");
  $("st_from").value = "2026-12-20"; $("st_to").value = "2026-12-22"; // (an old trip: refused)
  box.checked = true; box.dispatchEvent(new o.w.Event("change", { bubbles: true })); await tick(120);
  check(!box.checked && /Already Over/.test(o.toast()), `a trip that's over: refused, unticked (${o.toast()})`);
  $("st_from").value = "2026-12-23"; $("st_to").value = "2026-12-27";
  box.checked = true; box.dispatchEvent(new o.w.Event("change", { bubbles: true })); await tick(150);
  const sv = JSON.parse(o.files["fishroom/sitter.json"]);
  check(sv.away === true && sv.from === "2026-12-23" && sv.to === "2026-12-27", `ticked: saved at once with the dates (${o.files["fishroom/sitter.json"]})`);
  check(/Away Dates On: Wed, Dec 23 – Sun, Dec 27/.test(o.toast()), `toast confirms (${o.toast()})`);
  $("stclose").click(); await tick(150);
  // ---- reopening mid-trip keeps the Leave date ----
  await o.click('[data-app="sitter"]', 200);
  check($("st_from").value === "2026-12-23" && $("st_away").checked, `mid-trip the sheet keeps Dec 23 and the box (${$("st_from").value})`);
  $("stclose").click(); await tick(150);
  check(JSON.parse(o.files["fishroom/sitter.json"]).from === "2026-12-23", "and closing it doesn't move the trip");

  // ---- Today while away ----
  await o.tab("today");
  const aw = o.$(".iso-away");
  check(aw && /Away Until Sat, Dec 26/.test(aw.textContent) && /Sun, Dec 27/.test(aw.textContent), `Today: the Away card (${aw && aw.textContent.replace(/\s+/g, " ")})`);
  check(!o.$("[data-tjob=\"mist\"]") && !o.$("[data-tjob]"), "no due lists while away");
  check(badge(o) === "0", `the Today badge is 0 (${badge(o)})`);
  check(o.$("#tendall").disabled, "Tend All has nothing to do");
  // reminders: nothing on Dec 24-26 (Back, Dec 27, is the first day home: Duet D3 #10), the day back has everything that fell due
  const plan = o.w.IsoApp.remPlan(), days = plan.map((n) => n.extra.wall.slice(0, 10));
  check(!days.some((d) => d >= "2026-12-24" && d <= "2026-12-26"), `no reminder on trip days (${days.join(",")})`);
  // (one per colony since 29 Dec 2026, test4530: the day's reminders together)
  const dayN = plan.filter((n) => n.extra.wall.startsWith("2026-12-28")), back = dayN.length ? { body: dayN.map((n) => n.body).join(" · ") } : null;
  check(back && /Rubber Ducky/.test(back.body) && /Zebra/.test(back.body), `the day back reminds about both (${back && back.body})`);
  // the widget
  await tick(600);
  const wj = o.widget[o.widget.length - 1];
  check(wj && wj.count === 0 && (!wj.days["2026-12-26"] || wj.days["2026-12-26"].count === 0) && wj.days["2026-12-27"] && wj.days["2026-12-27"].count === 2, `widget: nothing today or on trip days; 2 on the day back (${wj && JSON.stringify({ c: wj.count, d27: wj.days["2026-12-27"] && wj.days["2026-12-27"].count })})`);
  check(wj.days["2026-12-27"].rows.every((r) => r.late === 0), "the day back: nothing counts as days late");

  // ---- I'm Back (early), Undo ----
  await o.click('[data-app="awayback"]', 150);
  const s2 = JSON.parse(o.files["fishroom/sitter.json"]);
  check(s2.to === "2026-12-24" && s2.away === true, `I'm Back makes today the day back (${s2.to})`);
  check(/Welcome Back: Today Shows What's Due Again/.test(o.toast()), `toast (${o.toast()})`);
  check(o.$('[data-tjob="mist"][data-bin="Rubber Ducky"]') && badge(o) !== "0", "Today lists what's due again");
  const wb = o.$(".iso-away");
  check(wb && /Welcome Back/.test(wb.textContent) && /away \(Dec 23\)/.test(wb.textContent) && /nothing was logged/.test(wb.textContent), `the Welcome Back card (${wb && wb.textContent.replace(/\s+/g, " ")})`);
  D.getElementById("toastact").click(); await tick(150);
  check(JSON.parse(o.files["fishroom/sitter.json"]).to === "2026-12-27" && o.$(".iso-away") && /Away Until/.test(o.$(".iso-away").textContent), "Undo: away again until Dec 27");

  // ---- after a trip: Welcome Back with the sitter's entries and the room ----
  const logs = [{ uid: "l1", summary: "Dec 21 · Zebra · Misted & Fed", status: "needs_action", description: JSON.stringify({ type: "event", id: "e1", date: "2026-12-21", sortKey: 1, species: "Zebra", event: "Misted & Fed", v: 1 }) }, { uid: "l2", summary: "Dec 22 · Zebra · Protein", status: "needs_action", description: JSON.stringify({ type: "event", id: "e2", date: "2026-12-22", sortKey: 2, species: "Zebra", event: "Protein", v: 1 }) }];
  const room = JSON.stringify({ v: 1, readings: [{ at: Date.parse("2026-12-21T12:00:00"), t: 71 }, { at: Date.parse("2026-12-22T12:00:00"), t: 84 }] });
  const a = await B.boot({ files: { ...files(sitter({ from: "2026-12-19", to: "2026-12-23", away: true })), "fishroom/log.json": JSON.stringify(logs), "fishroom/room.json": room } }); await tick(300);
  await a.tab("today");
  const w2 = a.$(".iso-away");
  check(w2 && /Welcome Back/.test(w2.textContent) && /2 entries logged/.test(w2.textContent) && /71°F–84°F/.test(w2.textContent), `Welcome Back: 2 entries, the room 71–84°F (${w2 && w2.textContent.replace(/\s+/g, " ")})`);
  check(a.$('[data-tjob="mist"][data-bin="Rubber Ducky"]'), "with what's due below it");
  // days late count from the day back (Dec 23): Rubber Ducky was due Dec 24 anyway; widget lates never pass 1
  const p2 = a.w.IsoApp.remPlan(); check(p2.length > 0, "reminders carry on after the trip");
  await a.click('[data-app="welcomeok"]', 150);
  check(!a.$(".iso-away") && /Welcome Back Put Away/.test(a.toast()) && JSON.parse(a.files["fishroom/room.json"]).wb === "2026-12-19..2026-12-23", `Got It puts it away for good (${a.toast()})`);
  // plan(): days late after the trip count from the day back
  const P = a.w.IsoRoom.plan([{ date: "2026-12-24", items: [{ bin: "X", kind: "Misting", late: 9 }], named: [] }], "2026-12-24", { away: true, from: "2026-12-10", to: "2026-12-20" });
  check(P[0].items[0].late === 4, `late counts from the day back, Dec 20 (${P[0].items[0].late})`);
  const P2 = a.w.IsoRoom.plan([{ date: "2026-12-24", items: [{ bin: "X", kind: "Misting", late: 9 }], named: [] }], "2026-12-24", { away: false, from: "2026-12-10", to: "2026-12-20" });
  check(P2[0].items[0].late === 9, "with the box off nothing changes");
  // ---- the backup carries `away` (in sitter) ----
  const bk = a.w.IsoApp.backupDoc();
  check(bk.sitter.away === true && bk.room.wb === "2026-12-19..2026-12-23", "the backup has Away Dates and the Welcome Back state");
  done("test2241");
})().catch((e) => { console.log("FAIL - crashed:", e && e.stack); process.exit(1); });
