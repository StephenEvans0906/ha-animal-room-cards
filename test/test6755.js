// test6755 (Duet campaign 4, E13 #7): Leaflitter says at start when saved data was damaged, as Siphon does, instead of
// opening with no colonies and no word. tanks.json and its spare tanks.json.new both damaged: the start toast names the
// damage and points to More › Phone Data; the store still holds the problem lines (Phone Data and the Automatic Backup
// read them). A phone with good files gets no such toast.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const files = {};
  const a0 = await L.boot({ files });
  await L.addColony(a0, { name: "Dairy Cow", count: 20 }); await L.addColony(a0, { name: "Rubber Ducky", count: 10 }); await tick(200);
  const seed = { ...files };
  check(!!seed["fishroom/tanks.json"], "setup: 2 colonies saved");
  const good = await L.boot({ files: { ...seed } }); await tick(400);
  check(!/damaged/i.test(good.toast()) && good.bins().length === 2, `good files: no damage toast (${good.toast()})`);
  const bad = { ...seed, "fishroom/tanks.json": "{not json", "fishroom/tanks.json.new": "{not json" };
  const a = await L.boot({ files: bad }); await tick(400);
  const t = a.toast();
  check(/^⚠️ Some saved data was damaged: .+\. Details are in More › Phone Data\.$/.test(t), `damaged files are said at start (${t})`);
  check(a.w.IsoApp.store.problems.length > 0, "and the store keeps the problem lines for Phone Data");
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6755");
})().catch((e) => { console.error(e); process.exit(1); });
