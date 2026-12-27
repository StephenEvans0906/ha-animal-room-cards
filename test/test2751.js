// Leaflitter restore (Duet D2 L0, D1 #7, D4 #11): a bin name over 200 characters comes back whole (two long names stay two
// bins with their logs; Edit Bin and a Split's New Bin Name are capped at 200 when typed); fields a newer build adds to
// sitter.json, room.json and buyers.json are kept through a save and a restore; a room reading dated in the future is left
// out (it hid every new reading); a Buyer Book note nested deep can't stop the restore.
const B = require("./iso-boot.js");
const { check, done, tick } = B;
const J = JSON.stringify, P = JSON.parse;

(async () => {
  const long = (end) => `Dairy Cow From The Spring Show, Bought From The Table By The Door ${"Very Long Name ".repeat(10)}Line ${end}`;
  const nA = long("A"), nB = long("B");
  check(nA.length > 200 && nB.length > 200 && nA.slice(0, 200) === nB.slice(0, 200), `two names that share their first 200 characters (${nA.length})`);
  const bin = (id, name) => ({ uid: id, summary: name, status: "needs_action", description: J({ id, added: "2026-12-01", count: "40", v: 1 }) });
  const ev = (id, sp) => ({ uid: id, summary: `Dec 20 · ${sp.slice(0, 20)} · Protein`, status: "needs_action", description: J({ type: "event", id, date: "2026-12-20", sortKey: 1, species: sp, event: "Protein", v: 1 }) });
  const a = await B.boot();
  const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T10:00:00Z", lists: { bins: [bin("bin-a", nA), bin("bin-b", nB)], log: [ev("e1", nA), ev("e2", nB)], supplies: [], deleted: [], notes: [] },
    sitter: { v: 1, owner: { name: "Sam", phone: "" }, from: "2026-12-26", to: "2026-12-30", away: true, futureField: { mode: "x" } },
    room: { v: 1, readings: [{ at: Date.parse("2026-12-24T09:00:00"), t: 74 }, { at: Date.parse("2099-01-01T00:00:00"), t: 99 }], roomFuture: [1, 2] },
    buyers: { v: 1, b: { "sam rivera": { name: "Sam Rivera", note: "Pays fast", wants: [], tier: "gold" } }, bookFuture: true } };
  const r = a.w.IsoApp.readBackup(J(doc));
  check(r.ok, `the backup reads (${r.error || ""})`);
  a.w.IsoApp.restore(J(doc)); await tick(80);
  a.w.document.getElementById("rgo").click(); await tick(400);
  check(/Restored: 2 Colonies, 2 Log Entries/.test(a.toast()), `restored (${a.toast()})`);
  const names = a.lists().tanks.map((x) => x.summary);
  check(names.length === 2 && names.includes(nA) && names.includes(nB), `both long names come back whole (${names.map((n) => n.length).join(", ")})`);
  const m = a.card._model(), byName = new Set(m.bins.map((b) => b.summary));
  check(a.lists().log.every((x) => byName.has(P(x.description).species)), "every log entry still finds its bin");
  // the files: a newer build's fields kept
  const sit = P(a.files["fishroom/sitter.json"]), room = P(a.files["fishroom/room.json"]), buy = P(a.files["fishroom/buyers.json"]);
  check(sit.away === true && sit.futureField && sit.futureField.mode === "x", `sitter.json keeps a field it doesn't know (${J(sit.futureField)})`);
  check(J(room.roomFuture) === "[1,2]" && J(buy.bookFuture) === "true" && buy.b["sam rivera"].tier === "gold", "room.json and buyers.json keep fields they don't know (the file and a buyer)");
  // a reading dated in the future is left out, so a new one shows
  check(room.readings.length === 1 && room.readings[0].t === 74, `the 2099 reading is left out (${J(room.readings)})`);
  check(a.w.IsoRoom.latest().t === 74, "the latest reading is the real one");
  // saving the sitter sheet's settings keeps the unknown field
  await a.w.IsoApp.sitterSave({ ...a.w.IsoApp.sitterLoad(), notes: "feed lightly" });
  const sit2 = P(a.files["fishroom/sitter.json"]);
  check(sit2.notes === "feed lightly" && sit2.futureField && sit2.futureField.mode === "x", "and a save keeps it too");
  check(a.w.SitterSheet.norm(JSON.parse('{"__proto__":{"x":1},"ok":1}')).ok === 1 && !Object.prototype.x && !("big" in a.w.SitterSheet.norm({ big: "x".repeat(5000) })), "an unknown field too big to keep is left out");
  // a deeply nested Buyer Book note: the restore still works
  let deep = []; for (let i = 0; i < 100000; i++) deep = [deep];
  const doc2 = { ...doc, buyers: { v: 1, b: { "sam rivera": { name: "Sam Rivera", note: deep, wants: [] } } } };
  let threw = ""; let r2; try { r2 = a.w.IsoApp.readBackup(J({ ...doc2, buyers: undefined }).replace(/}$/, `,"buyers":{"v":1,"b":{"sam rivera":{"name":"Sam Rivera","note":${"[".repeat(100000)}${"]".repeat(100000)},"wants":[]}}}}`)); } catch (e) { threw = e.message; }
  check(!threw && r2 && r2.ok, `a note nested 100,000 deep doesn't stop the restore (${threw || (r2 && r2.error) || "ok"})`);
  // typing: Edit Bin's Name and a Split's New Bin Name are capped at 200
  const src = B.read("cards/isopod-room-card.js");
  check(/id="ed_name" maxlength="200"/.test(src) && /id="fsplitnew" maxlength="200"/.test(src), "Edit Bin's Name and a Split's New Bin Name take 200 characters at most");
  done("test2751");
})().catch((e) => { console.error(e); process.exit(1); });
