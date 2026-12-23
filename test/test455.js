// Plant Guide and sync: the guide id (`plant`) rides on the plant row, so sync's per-plant join keeps it: a link made
// on the phone survives an edit of another plant on Home Assistant; the newer `upd` wins per plant (an unlink too);
// a merge of two same-name plants keeps the link either had; the tank's `plantLight` joins like any setting.
const assert = require("assert");
const Sync = require("../app/www/sync.js");
const J = JSON.stringify, P = JSON.parse;
const item = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const plan = (base, phoneD, haD) => {
  const p = Sync.planSync({ phone: { ...empty(), tanks: [item("A", phoneD)] }, ha: { ...empty(), tanks: [item("A", haD)] }, base: Sync.baseOf({ tanks: [item("A", base)] }) });
  const op = (ops) => (ops[0] ? P(ops[0].description) : null);
  return { toHA: op(p.haOps), toPhone: op(p.phoneOps) };
};
const pl = (id, name, o = {}) => ({ id, name, cells: ["bc"], tags: [], upd: 10, ...o });
const base = { id: "a", name: "A", livestock: [], plants2: [pl("p1", "Rotala 'Pearl'"), pl("p2", "Monte Carlo")], updated: 10 };
// phone linked p1 (newer upd); HA changed p2's cells and is the newer record overall
{
  const phone = { ...base, plants2: [pl("p1", "Rotala 'Pearl'", { plant: "rotala-pearl", upd: 50 }), pl("p2", "Monte Carlo")], updated: 50 };
  const ha = { ...base, plants2: [pl("p1", "Rotala 'Pearl'"), pl("p2", "Monte Carlo", { cells: ["fl", "fc"], upd: 60 })], updated: 60 };
  const { toHA, toPhone } = plan(base, phone, ha);
  const joined = toHA || toPhone; assert.ok(joined, "a joined record");
  const by = (id) => joined.plants2.find((x) => x.id === id);
  assert.strictEqual(by("p1").plant, "rotala-pearl", "the phone's link is kept although HA's record won");
  assert.deepStrictEqual(by("p2").cells, ["fl", "fc"], "HA's edit of the other plant is kept");
  if (toHA && toPhone) assert.deepStrictEqual(toPhone, toHA, "both sides get the same record");
}
// an unlink made later (newer upd) beats the older link
{
  const phone = { ...base, plants2: [pl("p1", "Rotala 'Pearl'", { plant: "rotala-pearl", upd: 50 }), pl("p2", "Monte Carlo")], updated: 50 };
  const ha = { ...base, plants2: [pl("p1", "Rotala 'Pearl'", { plant: null, upd: 70 }), pl("p2", "Monte Carlo")], updated: 70 };
  const { toHA, toPhone } = plan({ ...base, plants2: [pl("p1", "Rotala 'Pearl'", { plant: "rotala-pearl", upd: 40 }), pl("p2", "Monte Carlo")] }, phone, ha);
  const joined = toPhone || toHA;
  assert.ok(joined && joined.plants2.find((x) => x.id === "p1").plant == null, "the newer unlink wins");
}
// a newer edit from a copy that never saw the link (no `plant` key: an older build moved a cell) keeps the link
{
  const phone = { ...base, plants2: [pl("p1", "Rotala 'Pearl'", { plant: "rotala-pearl", upd: 50 }), pl("p2", "Monte Carlo")], updated: 50 };
  const ha = { ...base, plants2: [pl("p1", "Rotala 'Pearl'", { cells: ["bl"], upd: 70 }), pl("p2", "Monte Carlo")], updated: 70 };
  const { toHA, toPhone } = plan(base, phone, ha);
  const p1 = (toHA || toPhone).plants2.find((x) => x.id === "p1");
  assert.strictEqual(p1.plant, "rotala-pearl", "link kept"); assert.deepStrictEqual(p1.cells, ["bl"], "the newer cell edit kept");
}
// both sides added the same plant (same name, different ids); only one copy was linked: the merged plant keeps the link
{
  const m = Sync.mergePlants([pl("x1", "Java Fern", { added: "2026-01-01" }), pl("x2", "java fern", { added: "2026-02-01", plant: "java-fern" })]);
  assert.strictEqual(m.list.length, 1); assert.strictEqual(m.list[0].id, "x1", "the older one kept"); assert.strictEqual(m.list[0].plant, "java-fern", "with the link");
  const m2 = Sync.mergePlants([pl("x1", "Java Fern", { added: "2026-01-01", plant: "java-fern-narrow" }), pl("x2", "Java Fern", { added: "2026-02-01", plant: "java-fern" })]);
  assert.strictEqual(m2.list[0].plant, "java-fern-narrow", "the kept one's own link wins");
}
// the tank's light for plants: one side set it, the other changed something else
{
  const phone = { ...base, plantLight: "high", updated: 50 };
  const ha = { ...base, wcDays: 7, updated: 60 };
  const { toHA, toPhone } = plan(base, phone, ha);
  const joined = toHA || toPhone;
  assert.strictEqual(joined.plantLight, "high", "light kept"); assert.strictEqual(joined.wcDays, 7, "other change kept");
}
console.log("test455 ok");
