// D9 #33 (Leaflitter): an older phone has no line checks. When a sync brings its changes onto this phone, the bins are checked
// again and any that got another species or line (a Split of Rubber Ducky into a Dairy Cow bin, a Purchase of "Orange Dairy
// Cow" into Dairy Cow) are named once in a plain ⚠️ toast; a Split into a Mixed Bin is fine; the same issue isn't said twice.
// From Duet's D9 part U leaf-twophones.js part A.
const { app, tick, check, done } = require("./d9leaf.js");
let hooks = null;
const setup = (w) => { w.LeaflitterLink = { attach(o) { hooks = o; return { changed() {}, resume() {}, imported() {}, isOwner: () => false, section: () => "", tap() {} }; } }; };
(async () => {
  const a = await app({ setup, freeColonies: 100 });
  check(!!hooks && typeof hooks.changed === "function", "the link gets the after-sync hook");
  const ev = (id, sp, event, more) => ({ summary: `${sp} · ${event}`, d: { type: "event", id, date: "2026-12-23", sortKey: 1798000000000 + id.length, species: sp, event, ...more } });
  await a.seed({
    tanks: [
      { summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 56, line: "Line A", guide: "laevis-dairy-cow" } },
      { summary: "Dairy Cow #2", d: { id: "b2", added: "2026-12-20", count: 8, guide: "laevis-dairy-cow" } },
      { summary: "Rubber Ducky", d: { id: "b3", added: "2026-12-01", count: 20, guide: "nasatum-rubber-ducky" } },
      { summary: "Cleanup Crew", d: { id: "b4", added: "2026-12-01", count: 10, mixed: true } },
    ],
    log: [
      ev("s1", "Rubber Ducky", "Split", { qty: 3, pair: "p1" }), ev("s1i", "Dairy Cow #2", "Split In", { qty: 3, pair: "p1" }),
      ev("b1x", "Dairy Cow", "Bought", { qty: 4, what: "Orange Dairy Cow", cat: "Isopods" }),
      ev("s2", "Dairy Cow", "Split", { qty: 3, pair: "p2" }), ev("s2i", "Cleanup Crew", "Split In", { qty: 3, pair: "p2" }),
    ],
  });
  const issues = a.A.lineIssues(a.A.store.lists.tanks, a.A.store.lists.log);
  check(issues.length === 2 && issues.some((x) => x.kind === "split" && x.bin === "Dairy Cow #2") && issues.some((x) => x.kind === "buy" && x.bin === "Dairy Cow"), `found: ${JSON.stringify(issues)}`);
  hooks.changed(); await tick(2700);
  const t = a.toast();
  check(/^⚠️ After The Sync, /.test(t) && /Dairy Cow #2 Got Rubber Ducky \(A Split\)/.test(t) && /Dairy Cow Got Orange Dairy Cow \(A Purchase\)/.test(t) && !/Cleanup Crew/.test(t), `the warning: ${t}`);
  // said once: the next sync with nothing new says nothing more
  a.A.toast("x"); hooks.changed(); await tick(2700);
  check(a.toast() === "x", `not said again: ${a.toast()}`);
  check(a.A.syncLineCheck() === "", "nothing new to say");
  done("test3230");
})().catch((e) => { console.error(e); process.exit(1); });
