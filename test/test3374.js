// R7 findings 15 and 17 (Leaflitter script copies; the live YAML: docs/playbook/ha-prompt-2026-12-27-r7-leaflitter.md):
// isoLog reads the event as the log spells it ("sold", "Sold ", "protein", "Misted & Fed ", "count update" are those events,
// stored that way, and move the count, Money or care date); an event the log doesn't take ("Teleported", "Added", blank)
// is refused. "split in" still meets the pair rule. isopodAdd refuses a species name over 80 characters (Add Species's box).
// From Duet's r7L-event-case.js and r7L-voice.js.
const { app, check, done, filesOf } = require("./r6leaf.js");
const LISTS = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }] };
(async () => {
  const a = await app({ files: filesOf(LISTS), freeColonies: 99 });
  const W = a.w, L = W.IsopodLogic, S = W.IsoScripts;
  const bin = { description: JSON.stringify({ id: "b1", added: "2026-12-01", count: 40 }), status: "needs_action" };
  const log = (input) => L.isoLog(bin, { species: "Dairy Cow", ...input }, { today: "2026-12-24", now: Date.UTC(2026, 11, 24, 17) });
  for (const ev of ["sold", "Sold ", " SOLD"]) {
    const r = log({ event: ev, quantity: "5", price: "10" });
    check(r.ok && r.entry.event === "Sold" && r.next.count === 35 && / · Sold 5 · \$10$/.test(r.summary), `"${ev}" is a Sold that counts: ${r.ok ? `${r.entry.event} ${r.next.count} ${r.summary}` : r.error}`);
  }
  const p = log({ event: "protein" });
  check(p.ok && p.entry.event === "Protein" && p.next.protein === "2026-12-24", `"protein" moves the Protein date: ${JSON.stringify(p.next)}`);
  const m = log({ event: "Misted & Fed " }), m2 = log({ event: "misted  &  fed" });
  check(m.ok && m.entry.event === "Misted & Fed" && m.next.last_care === "2026-12-24" && m2.ok && m2.entry.event === "Misted & Fed", `"Misted & Fed " is a misting: ${m.ok ? m.next.last_care : m.error}`);
  const c = log({ event: "count update", quantity: "0" });
  check(c.ok && c.entry.event === "Count Update" && c.next.count === 0, `"count update" 0 sets the count: ${c.ok ? c.next.count : c.error}`);
  for (const ev of ["Teleported", "Added", "", "Sold Out"]) {
    const r = log({ event: ev, quantity: "1" });
    check(!r.ok && /Isn't An Event The Log Takes|Pick An Event/.test(r.error), `"${ev}" is refused: ${r.error}`);
  }
  const si = log({ event: "split in", quantity: "5" });
  check(!si.ok && /A split is made in the app/.test(si.error), `"split in" still needs its pair: ${si.error}`);
  check(L.evOf("litter / substrate top-up") === "Litter / Substrate Top-Up" && L.evOf("Added") === "" && L.evOf("added", true) === "Added", "evOf");
  // isopodAdd: the name's length
  const lists = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
  const long = S.isopodAdd(lists(), { species: "N".repeat(3000) }, { today: "2026-12-24" }).result;
  check(!long.ok && long.error === "A Species Name Can Be At Most 80 Characters", `a 3,000-character name: ${long.error}`);
  check(!S.isopodAdd(lists(), { species: "N".repeat(81) }, { today: "2026-12-24" }).result.ok, "81 characters is refused");
  check(S.isopodAdd(lists(), { species: "N".repeat(80) }, { today: "2026-12-24" }).result.ok, "80 characters is kept");
  done("test3374");
})().catch((e) => { console.error(e); process.exit(1); });
