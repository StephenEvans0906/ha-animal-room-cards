// Duet E13 #6, E13 #8, E11 #4 (test6653): Siphon's phone store (app/www/store.js, shared with Leaflitter).
// - E13 #6: a list file that parses but holds damaged records (numbers, a description that's an object, one cut short)
//   gives way to a whole spare (.new): the spare is used, the damaged file kept as <name>.damaged.json, and the start note
//   says which happened. With no good spare: the damaged records are left out, the file kept, and the note says no spare.
// - E13 #8: small settings files (maintdays.json, sitter.json) are written .new first, then the file; a torn or emptied
//   file is read back from the spare, and with no good copy the loss is said (never silent). Both files emptied on
//   purpose (Undo Last Import's "never saved") is not a loss.
// - E11 #4: the list fingerprint is worked out per record and kept with it, so a save no longer hashes the whole log's
//   text; an older build's whole-text fingerprint in a journal is still understood.
const assert = require("assert");
const FS = require("../app/www/store.js");
const J = JSON.stringify;
const item = (d) => ({ uid: `u-${d.id}`, summary: d.name || d.id, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
(async () => {
  // ---- E13 #6 ----
  const good = [item({ id: "a", name: "Alpha" }), item({ id: "b", name: "Beta" })];
  for (const [kind, bad] of [["numbers", [1, 2, 3]], ["descObj", good.map((x) => ({ ...x, description: JSON.parse(x.description) }))], ["descBad", good.map((x) => ({ ...x, description: x.description.slice(0, 10) }))]]) {
    const files = { "tanks.json": J(bad), "tanks.json.new": J(good), "log.json": "[]", "supplies.json": "[]", "deleted.json": "[]" };
    const st = await new FS.Store(FS.memoryBackend(files)).load();
    assert.deepStrictEqual(st.lists.tanks.map((x) => x.uid), ["u-a", "u-b"], `${kind}: the whole spare is used`);
    assert.ok(st._fromSpare.tanks, `${kind}: from the spare`);
    assert.ok(st.problems.some((p) => /^tanks\.json had \d+ damaged records?, so its spare copy was used/.test(p)), `${kind}: ${J(st.problems)}`);
    assert.strictEqual(files["tanks.damaged.json"], J(bad), `${kind}: the damaged file is kept`);
    assert.strictEqual(files["tanks.json"], J(good), `${kind}: the main copy is repaired from the spare`);
    // one more save keeps everything
    await st.applyOps([{ op: "add", list: "log", summary: "x", description: J({ id: "l1", tankId: "a", type: "wc", date: "2026-12-20" }) }]);
    const again = await new FS.Store(FS.memoryBackend(files)).load();
    assert.strictEqual(again.lists.tanks.length, 2, `${kind}: the tanks stay`); assert.strictEqual(again.problems.length, 0, J(again.problems));
  }
  {
    const bad = [good[0], 7]; const files = { "tanks.json": J(bad), "log.json": "[]", "supplies.json": "[]", "deleted.json": "[]" };
    const st = await new FS.Store(FS.memoryBackend(files)).load();
    assert.deepStrictEqual(st.lists.tanks.map((x) => x.uid), ["u-a"], "no spare: the good records are kept");
    assert.ok(st.problems.some((p) => /^1 damaged record in tanks\.json \(no good spare copy/.test(p)), J(st.problems));
    assert.strictEqual(files["tanks.damaged.json"], J(bad));
  }
  // ---- E13 #8 ----
  {
    const files = {}, be = FS.memoryBackend(files);
    await FS.writeSide(be, "maintdays.json", J({ days: [2, 6], mode: "earlier" }));
    assert.ok(files["maintdays.json.new"] && files["maintdays.json"], "both copies written");
    files["maintdays.json"] = '{"days":[2,';
    let r = await FS.readSide(be, "maintdays.json");
    assert.deepStrictEqual(JSON.parse(r.text), { days: [2, 6], mode: "earlier" }, "a torn file: the spare is read");
    assert.ok(r.spare && /spare copy was used/.test(r.problem));
    files["maintdays.json"] = ""; r = await FS.readSide(be, "maintdays.json");
    assert.ok(r.text && r.spare, "an emptied file: the spare is read");
    files["maintdays.json.new"] = "{bad"; files["maintdays.json"] = "{also"; r = await FS.readSide(be, "maintdays.json");
    assert.ok(!r.text && r.damaged && /no good copy/.test(r.problem), "no good copy: said");
    assert.strictEqual(files["maintdays.damaged.json"], "{also", "and the text kept");
    await FS.writeSide(be, "sitter.json", ""); r = await FS.readSide(be, "sitter.json");
    assert.ok(!r.text && !r.problem, "emptied on purpose: not a loss");
    files["old.json"] = J({ a: 1 }); r = await FS.readSide(be, "old.json");
    assert.ok(r.text && !r.problem, "an older build's file with no spare reads as before");
  }
  // ---- E11 #4 ----
  {
    const log = Array.from({ length: 3000 }, (_, i) => item({ id: `l${i}`, tankId: "a", type: "feed", date: "2026-12-20" }));
    const p1 = FS.listPrint(log), p2 = FS.listPrint(log.map((x) => ({ ...x })));
    assert.strictEqual(p1, p2, "the same records give the same fingerprint");
    const changed = log.slice(); changed[5] = { ...changed[5], description: changed[5].description.replace("feed", "wc") };
    assert.notStrictEqual(FS.listPrint(changed), p1, "a changed record changes it");
    const mutated = log.map((x) => ({ ...x })); FS.listPrint(mutated); mutated[7].summary = "edited in place";
    assert.notStrictEqual(FS.listPrint(mutated), p1, "a record edited in place is noticed");
    assert.notStrictEqual(FS.listPrint(log.slice().reverse()), p1, "order counts");
    // a save's journal holds the per-record fingerprints; an older build's whole-text one still replays
    const files = { "tanks.json": J(good), "log.json": J(log), "supplies.json": "[]", "deleted.json": "[]" }, be = FS.memoryBackend(files);
    const st = await new FS.Store(be).load();
    let seen = null; const w0 = be.write.bind(be); be.write = async (n, t) => { if (n === FS.JOURNAL && t) seen = JSON.parse(t); return w0(n, t); };
    await st.applyOps([{ op: "add", list: "log", summary: "x", description: J({ id: "new", tankId: "a", type: "wc", date: "2026-12-21" }) }]);
    assert.ok(seen && /^L/.test(seen.after.log) && seen.after.log === FS.listPrint(st.lists.log), "the journal's fingerprint");
    // an older build's journal (whole-text fingerprints) left by a cut-off save: undone as before
    const before = J(log);
    files[FS.JOURNAL] = J({ at: Date.now(), key: "k", before: { log: FS.hashText(before) }, after: { log: FS.hashText(files["log.json"]) }, back: { log } });
    const st2 = await new FS.Store(FS.memoryBackend(files)).load();
    assert.ok(!st2.undone && st2.lists.log.length === 3001, "an older journal whose save finished: kept");
  }
  console.log("test6653 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
