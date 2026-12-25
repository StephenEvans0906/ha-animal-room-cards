// Isopod app (test951): the scripts the card calls run on the phone. isopod_add does what script.isopod_add does (name check
// ignoring case, a bin with an id and stamps, checked off, a JSON "Added" entry; no care research), isopod_log is
// IsopodLogic.isoLog with phone ids ("app-"), research and the Ask box say they need Home Assistant, and a failed save
// leaves the lists as they were.
const { check, done } = require("./iso-boot.js");
global.window = undefined;
const IsopodLogic = require("../app/www/isopodlogic.js");
global.IsopodLogic = IsopodLogic;
const S = require("../apps/isopod/src/isoscripts.js");
const FishStore = require("../app/www/store.js");
const now = Date.parse("2026-12-24T17:00:00Z"), today = "2026-12-24";
(async () => {
  const st = new FishStore.Store(FishStore.memoryBackend({})); await st.load();
  let r = await S.runScript(st, "isopod_add", { species: "  rubber   ducky ", count: "20-30", starterSize: "10", starterPrice: "$24.50" }, { now, today });
  check(r.ok && r.summary === "Added rubber ducky.", "add works and says so");
  const b = st.lists.tanks[0], d = JSON.parse(b.description);
  check(b.summary === "rubber ducky" && b.status === "completed", "bin saved by name, checked off like the script");
  check(d.id === `bin-app-${now}` && d.added === "Dec 24, 2026" && d.count === "20-30" && d.starterSize === 10 && d.starterPrice === 24.5 && d.updated === now && d.v === 1, "bin fields as script.isopod_add writes them");
  const e = JSON.parse(st.lists.log[0].description);
  check(st.lists.log[0].summary === "Dec 24 · rubber ducky · Added · ~20-30" && e.event === "Added" && e.qty === "20-30" && e.id === `app-${now}` && e.date === today, "JSON Added entry");
  r = await S.runScript(st, "isopod_add", { species: "RUBBER DUCKY" }, { now, today });
  check(!r.ok && /already a bin named rubber ducky/.test(r.error) && st.lists.tanks.length === 1, "name check ignores case");
  r = await S.runScript(st, "isopod_add", { species: "   " }, { now, today });
  check(!r.ok && st.lists.tanks.length === 1, "blank name refused");

  // isopod_log = isoLog, with the phone's ids
  let k = 0;
  for (const [inp, why] of [[{ species: "rubber ducky", event: "Sold", quantity: "5", price: "20" }, "sale"], [{ species: "rubber ducky", event: "Count Update", quantity: "1.5k" }, "count"], [{ species: "rubber ducky", event: "Misted & Fed", date: "2026-12-10" }, "backdated misting"], [{ species: "", event: "Bought", what: "Leaf Litter", price: "9.99", cat: "Supplies" }, "general purchase"]]) {
    const t = now + ++k, bin = inp.species ? st.lists.tanks.find((x) => x.summary === inp.species) : null;
    const want = IsopodLogic.isoLog(bin, inp, { now: t, today });
    const res = await S.runScript(st, "isopod_log", inp, { now: t, today });
    const last = st.lists.log[st.lists.log.length - 1], got = JSON.parse(last.description);
    check(res.ok && last.summary === want.summary && JSON.stringify({ ...got, id: "" }) === JSON.stringify({ ...want.entry, id: "" }) && got.id === `app-${t}` && res.id === got.id, `isopod_log ${why} matches isoLog`);
    if (bin) { const nb = st.lists.tanks.find((x) => x.uid === bin.uid); check(nb.description === JSON.stringify(want.next) && nb.status === want.status, `bin after ${why} matches isoLog`); }
  }
  r = await S.runScript(st, "isopod_log", { species: "Nobody", event: "Protein" }, { now, today });
  check(!r.ok && /No bin named Nobody/.test(r.error), "unknown bin refused");
  // two saves in the same millisecond get different ids
  await S.runScript(st, "isopod_log", { species: "rubber ducky", event: "Protein" }, { now: now + 50, today });
  await S.runScript(st, "isopod_log", { species: "rubber ducky", event: "Calcium" }, { now: now + 50, today });
  await S.runScript(st, "isopod_add", { species: "Zebra" }, { now: now + 50, today }); await S.runScript(st, "isopod_add", { species: "Panda King" }, { now: now + 50, today });
  const ids = [...st.lists.tanks, ...st.lists.log].map((x) => JSON.parse(x.description).id);
  check(new Set(ids).size === ids.length && ids.includes(`app-${now + 50}-2`) && ids.includes(`bin-app-${now + 50}-2`), "ids stay unique within one millisecond");
  r = await S.runScript(st, "isopod_research", { species: "rubber ducky" });
  check(!r.ok && /isn't in the phone app/.test(r.error), "research isn't in the phone app");
  r = await S.runScript(st, "isopod_assistant", {});
  check(!r.ok, "Ask box needs Home Assistant");
  r = await S.runScript(st, "page_settings_update", {});
  check(!r.ok, "other scripts refused");

  // a save that fails changes nothing
  const be = FishStore.memoryBackend({}); const st2 = new FishStore.Store(be); await st2.load();
  const w0 = be.write; be.write = async () => { throw new Error("disk full"); };
  r = await S.runScript(st2, "isopod_add", { species: "Zebra" }, { now, today });
  be.write = w0;
  check(!r.ok && /Couldn't save on this phone/.test(r.error) && !st2.lists.tanks.length && !st2.lists.log.length, "failed save: not added, nothing changed");
  done("test951");
})().catch((e) => { console.error(e); process.exit(1); });
