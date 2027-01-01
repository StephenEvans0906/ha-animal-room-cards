// test6756 (Duet campaign 4, E13 #8): Leaflitter's settings files (buyers.json, sitter.json, room.json) are written with a
// spare first, so a write cut off by a kill or a full phone keeps the Buyer Book: a torn or emptied buyers.json reads the
// spare. With no good copy at all, the start toast says it (and Phone Data keeps the line), the damaged text is kept as
// buyers.damaged.json, and the next save doesn't pretend nothing happened.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const files = {};
  const a0 = await L.boot({ files });
  await L.addColony(a0, { name: "Dairy Cow", count: 20 });
  const book = { b: { sam: { name: "Sam", note: "waitlist" }, kit: { name: "Kit", note: "pays fast" }, lee: { name: "Lee", note: "local pickup" } } };
  await a0.w.IsoApp.buyersSave(book); await tick(50);
  const names = (a) => JSON.stringify(a.w.IsoApp.buyersLoad()).match(/"(Sam|Kit|Lee)"/g) || [];
  check(names(a0).length === 3 && files["fishroom/buyers.json.new"] && files["fishroom/buyers.json"], `setup: 3 buyers saved, with a spare (${Object.keys(files).filter((k) => /buyers/.test(k))})`);
  const seed = { ...files };
  for (const [kind, t] of [["torn", (x) => x.slice(0, Math.floor(x.length / 2))], ["emptied", () => ""]]) {
    const f = { ...seed, "fishroom/buyers.json": t(seed["fishroom/buyers.json"]) };
    const a = await L.boot({ files: f }); await tick(300);
    check(names(a).length === 3, `${kind === "emptied" ? "an" : "a"} ${kind} buyers.json reads the spare: 3 buyers (${names(a)})`);
    check(!/damaged/i.test(a.toast()), `and nothing is said (${a.toast()})`);
  }
  // no good copy at all
  const f = { ...seed, "fishroom/buyers.json": '{"b":{"sam":', "fishroom/buyers.json.new": "" };
  const a = await L.boot({ files: f }); await tick(400);
  check(/buyers\.json couldn't be read and had no good spare/.test(a.toast()) && /Phone Data/.test(a.toast()), `no good copy: the start toast says so (${a.toast()})`);
  check(f["fishroom/buyers.damaged.json"] === '{"b":{"sam":', "the damaged text is kept as buyers.damaged.json");
  check(a.w.IsoApp.store.problems.some((p) => /buyers\.json/.test(p)), "and Phone Data's problem lines hold it");
  check(!a.errs.length && !a0.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6756");
})().catch((e) => { console.error(e); process.exit(1); });
