// test6757 (Duet campaign 4, E14 #4 and #5, Leaflitter).
// #4: on Free at 5 colonies, Add A Colony says the limit before anything is typed (with ⭐ See Leaflitter Pro), and it goes
// when Kind is Springtails (a culture still adds); Split › ➕ New Bin says it too. Under the limit, nothing is said.
// #5: Weekly Tending counts a week as missed only when Misted + Fed was due in it: a colony on a 14-day schedule, tended on
// time, shows no ✗ for the weeks between mistings ("Tended 2 of the last 2 weeks").
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ pro: false });
  for (const n of ["Rubber Ducky", "Dairy Cow", "Powder Orange", "Zebra"]) await L.addColony(a, { name: n, count: 20 });
  await a.tab("colonies"); await a.click("#addbtn", 120);
  check(a.$("#newfree") && !a.$("#newfree").textContent.trim(), "at 4 of 5, Add A Colony says nothing about the limit");
  await L.closeAll(a);
  await L.addColony(a, { name: "Cubaris Murina", count: 20 });
  await a.tab("colonies"); await a.click("#addbtn", 120);
  const f = () => a.$("#newfree").textContent.replace(/\s+/g, " ").trim();
  check(/The Free Version Keeps 5 Active Colonies, And You Have 5\./.test(f()) && /Springtail cultures don't count/.test(f()), `at 5, the form says the limit before typing (${f()})`);
  await a.click("#freepro", 80);
  check(/⭐ Leaflitter Pro/.test(a.w.document.getElementById("sheett").textContent) && !a.w.document.getElementById("appsheet").classList.contains("hidden"), "⭐ See Leaflitter Pro opens the Pro sheet");
  a.w.document.getElementById("sheetx").click(); await tick(60);
  a.put("#newkind", "springtail"); await tick(30);
  check(!f(), "Kind Springtails: the line goes (cultures don't count)");
  a.put("#newname", "Pink Springtails"); await a.click("#addgo", 400);
  check(a.bins().some((b) => b.name === "Pink Springtails"), `and a culture still adds (${a.toast()})`);
  await L.closeAll(a);
  // Split › New Bin
  await L.open(a, "Dairy Cow"); a.put("#ev", "Split"); await tick(80); a.put("#fsplit", "\u0001new"); await tick(60);
  check(/The Free Version Keeps 5 Active Colonies/.test(a.$("#fsplitwarn").textContent), `Split › ➕ New Bin says the limit at once (${a.$("#fsplitwarn").textContent.trim().slice(0, 80)})`);
  await L.closeAll(a);
  // #5: 14-day misting
  const J = JSON.stringify;
  const files = { "fishroom/tanks.json": J([{ uid: "u1", summary: "Slow Bin", status: "needs_action", description: J({ id: "bin-slow", added: "2026-11-30", count: 20, v: 1, every: { mist: 14 } }) }]),
    "fishroom/log.json": J(["2026-12-14", "2026-12-28"].map((d, i) => ({ uid: `l${i}`, summary: `x · Slow Bin · Misted & Fed`, status: "needs_action", description: J({ type: "event", id: `iso-${i}`, date: d, species: "Slow Bin", event: "Misted & Fed", v: 1 }) }))) };
  const b = await L.boot({ files, now: "2027-01-04T09:00:00" }); await tick(200);
  await L.open(b, "Slow Bin");
  const wk = (/Weekly Tending.*?(Tended [^.]*\.|No Weekly History Yet)/.exec(L.vis(b)) || [""])[0];
  check(!/✗/.test(wk) && /Tended 2 of the last 2 weeks/.test(wk), `a 14-day bin tended on time has no missed weeks (${wk})`);
  check(!a.errs.length && !b.errs.length, `no script errors (${a.errs.concat(b.errs).slice(0, 2).join(" | ")})`);
  done("test6757");
})().catch((e) => { console.error(e); process.exit(1); });
