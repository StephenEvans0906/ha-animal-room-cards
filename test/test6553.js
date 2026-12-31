// test6553 (Duet campaign 4, E5 #9, #10, #11): Weekly Tending leaves out the weeks of a trip (Away Mode, or a gap marked as
// away) and the week the colony arrived: untended, they show ✈️ / · and aren't counted as missed. After Mark The Gap As
// Away, Welcome Back says nothing about a sitter. A springtail culture's count may be words ("Lots", "Booming") on Add,
// Count Update and Edit Bin (kept as typed, shown Not Counted); a colony's still needs a number.
const L = require("./e5leaf.js"), { tick, vis } = L;
const { check, done } = require("./iso-boot.js");
const lsOf = (a) => { const o = {}; for (let i = 0; i < a.w.localStorage.length; i++) { const k = a.w.localStorage.key(i); o[k] = a.w.localStorage.getItem(k); } return o; };
(async () => {
  // ---- #9: Away Mode Jan 23 – Feb 13 ----
  let a = await L.boot({ now: "2027-01-04T19:00:00" });
  await L.addColony(a, { name: "Dairy Cow", count: 40 });
  for (const d of ["2027-01-11", "2027-01-18"]) { a = await L.boot({ files: a.files, ls: lsOf(a), now: `${d}T19:00:00` }); await L.logAllDue(a); }
  await L.closeAll(a); await a.tab("more"); a.$('[data-app="away"]').click(); await tick(150);
  a.put("#aw_from", "2027-01-23"); a.put("#aw_to", "2027-02-13"); a.w.document.getElementById("aw_save").click(); await tick(300);
  check(/Away Mode On/.test(a.toast()), `Away Mode on (${a.toast()})`);
  a = await L.boot({ files: a.files, ls: lsOf(a), now: "2027-02-13T17:00:00" });
  await L.logAllDue(a);
  await L.open(a, "Dairy Cow");
  const strip = (vis(a).match(/Weekly Tending.{0,220}?(weeks?\.|Yet)/) || [""])[0];
  check(/✈️ Feb 1/.test(strip) && /✈️ Jan 25/.test(strip) && !/✗/.test(strip), `the trip's weeks show ✈️, nothing ✗ (${strip})`);
  check(/✓ Jan 18/.test(strip) && /✓ Jan 11/.test(strip) && /· Jan 4/.test(strip), "tended weeks ✓, the week it arrived ·");
  check(/Tended 2 of the last 2 weeks/.test(strip), "and only tended or missed weeks are counted");
  // a week missed outside the trip still shows ✗
  a = await L.boot({ files: a.files, ls: lsOf(a), now: "2027-03-01T17:00:00" });
  await L.open(a, "Dairy Cow");
  const strip2 = (vis(a).match(/Weekly Tending.{0,220}?(weeks?\.|Yet)/) || [""])[0];
  check(/✗ Feb 22/.test(strip2), `a week missed after the trip is ✗ (${strip2})`);
  // ---- #11: Mark The Gap As Away, then Welcome Back ----
  let g = await L.boot({ now: "2027-01-04T19:00:00" });
  await L.addColony(g, { name: "Zebra", count: 40 });
  g = await L.boot({ files: g.files, ls: lsOf(g), now: "2027-02-02T19:00:00" });
  await L.today(g); const gb = g.$('[data-app="gapaway"]');
  check(!!gb, "a month away: Were You Away? with Mark The Gap As Away");
  gb.click(); await tick(300);
  const t = vis(g);
  check(/Welcome Back/.test(t) && !/what the sitter did/.test(t), `Welcome Back says nothing about a sitter (${(t.match(/Welcome Back.{0,200}/) || [""])[0]})`);
  // ---- #10: springtail words ----
  const s = await L.boot({ now: "2027-01-05T19:00:00" });
  check(/Added Temperate Springtails/.test(await L.addColony(s, { name: "Temperate Springtails", kind: "springtail", count: "lots" })), "a culture added with Rough Count \"lots\"");
  const sp = () => s.bins().find((x) => x.name === "Temperate Springtails").d;
  check(String(sp().count).toLowerCase() === "lots", `kept as typed (${sp().count})`);
  const t1 = await L.logEv(s, "Temperate Springtails", "Count Update", { qty: "booming" });
  check(/Count Update Booming/.test(t1) && sp().count === "Booming" && sp().countNote === "Booming", `a Count Update "booming" (${t1} · ${sp().count})`);
  await L.open(s, "Temperate Springtails");
  check(/Not Counted \(Booming\)/.test(vis(s)), "the culture shows Not Counted (Booming)");
  const t2 = await L.editBin(s, "Temperate Springtails", { count: "thousands" });
  check(/Saved/.test(t2) && /thousands/i.test(String(sp().count)), `Edit Bin's Count "thousands" (${t2} · ${sp().count})`);
  const t3 = await L.logEv(s, "Temperate Springtails", "Count Update", { qty: "500" });
  check(+sp().count === 500, "a number still counts");
  const t4 = await L.logEv(s, "Temperate Springtails", "Count Update", { qty: "lots of 5" });
  check(/Words Like Lots/.test(t4), `a count with digits in words is refused (${t4})`);
  await L.addColony(s, { name: "Dairy Cow", count: 40 });
  check(/Rough Count Must Be A Number, A Range Like 20-30, Or 1\.5k/.test(await L.addColony(s, { name: "Rubber Ducky", count: "lots" })), "a colony's Rough Count still needs a number");
  check(/^⚠️ Count Must Be A Number, A Range Like 20-30, Or 1\.5k$/.test(await L.logEv(s, "Dairy Cow", "Count Update", { qty: "lots" })), "and its Count Update");
  check(s.w.IsopodLogic.cultureWords("Lots") && !s.w.IsopodLogic.cultureWords("40") && !s.w.IsopodLogic.cultureWords(""), "cultureWords reads words only");
  const r = s.w.IsopodLogic.isoLog({ description: JSON.stringify({ kind: "springtail", count: 100 }), status: "needs_action" }, { species: "T", event: "Count Update", quantity: "Lots" }, { today: "2027-01-05" });
  check(r.ok && r.next && r.next.count === "Lots", `isoLog (the script's copy) takes words for a culture (${JSON.stringify(r.next && r.next.count)})`);
  const r2 = s.w.IsopodLogic.isoLog({ description: JSON.stringify({ count: 100 }), status: "needs_action" }, { species: "T", event: "Count Update", quantity: "Lots" }, { today: "2027-01-05" });
  check(r2.ok === false, "and refuses them for a colony");
  for (const x of [a, g, s]) check(!x.errs.length, `no script errors (${x.errs.slice(0, 2).join(" | ")})`);
  done("test6553");
})().catch((e) => { console.error(e); process.exit(1); });
