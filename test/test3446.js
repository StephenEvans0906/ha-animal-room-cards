// R9 finding 22 (S 8, S 11) (test3446):
//  - the shared Pet Sitter Sheet (sitter.js, all three apps) reads a saved trip day with the cards' one date reader,
//    ARC.oldDate: "12/28/26", "28 Dec 2026", "28 December 2026", "2026.12.28", "2026-12-28T09:00:00", "December 28th, 2026";
//    its own copy (a page without ARC) gives the same answers
//  - Siphon: a Started of a month and a day with no year ("Dec 15", "Mar 24", "Dec 5") counts schedules from that day in the
//    latest year it has passed (Dec 15, 2026 on Dec 20, 2026; Dec 25 is Dec 25, 2025), never December 2015; "Nov '24" is still
//    November 2024
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const SS = require("../app/www/sitter.js"); // (Node: no ARC, its own copy of the rules)
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
for (const f of ["cards/shared.js", "app/www/sitter.js"]) dom.window.eval(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const W = dom.window, A = W.ARC;
const shapes = ["12/28/26", "28 Dec 2026", "28 December 2026", "2026.12.28", "2026-12-28T09:00:00", "December 28th, 2026", "12/28/2026", "2026/12/28", "Dec 28, 2026", "2026-12-7"];
for (const s of shapes) {
  const want = s === "2026-12-7" ? "2026-12-07" : "2026-12-28";
  assert.strictEqual(W.SitterSheet.dayOf(s), want, `with ARC: ${s}`);
  assert.strictEqual(SS.dayOf(s), want, `own copy: ${s}`);
  assert.strictEqual(A.oldDate(s), want, `ARC.oldDate: ${s}`);
}
for (const s of ["13/45/2026", "Dec 99 2026", "abc", "", "2026-02-30"]) { assert.strictEqual(W.SitterSheet.dayOf(s), "", s); assert.strictEqual(SS.dayOf(s), "", s); }

(async () => {
  const { boot } = require("./app-boot.js");
  const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
  const T = [["a", "Dec 15"], ["b", "Mar 24"], ["c", "Dec 5"], ["d", "Dec 25"], ["e", "Nov '24"], ["f", "Dec 2024"]].map(([id, started]) => mk(`u-${id}`, `T ${id}`, { id, name: `T ${id}`, group: "Fish", wcDays: 7, started, livestock: [] }));
  const h = await boot({ files: { "fishroom/tanks.json": J(T) } });
  const from = Object.fromEntries(h.card()._model().tanks.map((t) => [t.id, t._from]));
  assert.deepStrictEqual(from, { a: "2026-12-15", b: "2026-03-24", c: "2026-12-05", d: "2025-12-25", e: "2024-11-01", f: "2024-12-01" }, J(from));
  h.w.close();
  console.log("test3446: the sitter sheet reads trip days with ARC.oldDate; \"Dec 15\" is this year's Dec 15");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
