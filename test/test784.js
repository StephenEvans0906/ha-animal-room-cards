// Data safety 5 (docs/launch/data-safety-stress-test.md): the weekly automatic backup on the phone really runs, keeps two generations,
// restores exactly, and never replaces a good copy with a bad one:
//   - first start with data writes it; a start or resume under a week later leaves it; a week later the old one becomes the
//     older copy (two generations, the third is dropped)
//   - Restore Automatic Backup / Restore Older give back exactly what the phone held then; Undo Last Import brings back what
//     was there before the restore
//   - the clock: a phone clock set back (a copy dated in the future) makes a fresh copy, one a few hours off doesn't; time
//     zone changes don't make an extra copy
//   - a write that tears the copy part-way: the last good copy (or the new one, if whole) is what Restore offers, never a torn one
//   - damaged data at start-up, or every tank gone when the last copy had tanks: the good copy is kept
const assert = require("assert");
const A = require("./ds-app.js");
const G = require("./ds-gen.js");
const J = JSON.stringify;
const DAY = 864e5;
const T0 = Date.UTC(2026, 11, 1, 17, 0, 0);
const auto = (h, f = "fishroom/auto-backup.json") => (h.files[f] ? JSON.parse(h.files[f]) : null);
const listsOf = (doc) => ["tanks", "log", "supplies", "deleted"].map((n) => (doc.lists[n] || []).map((x) => ({ summary: x.summary, status: x.status, description: x.description })));
const tapTwice = async (h, id) => { h.$(id).click(); await A.tick(700); h.$(id).click(); await A.tick(600); };

(async () => {
  const data = G.dataSet(11, 1);
  assert.ok(data.tanks.length >= 2 && data.log.length > 5);
  let now = T0;
  const clock = () => now;
  // ---- 1. first start writes it ----
  const h = await A.boot({ lists: data, now: clock });
  const a0 = auto(h);
  assert.ok(a0 && a0.format === "fish-room-backup" && Math.abs(Date.parse(a0.exported) - T0) < 5000, J(a0 && a0.exported));
  assert.strictEqual(J(listsOf(a0)), J(G.shape(data)), "the copy is the phone's data exactly");
  assert.ok(!h.files["fishroom/auto-backup.prev.json"], "no older copy yet");
  assert.ok(/Automatic Backup: /.test(h.$("auto_info").textContent) && !/None/.test(h.$("auto_info").textContent), h.$("auto_info").textContent);
  // ---- 2. under a week later: left alone (start and resume) ----
  now = T0 + 3 * DAY;
  assert.strictEqual(await h.w.SiphonAutoBackup(), false);
  h.w.__ls.resume(); await A.tick(200);
  assert.strictEqual(J(auto(h)), J(a0));
  // ---- 3. a week later, with a change: the old copy becomes the older one ----
  const t1 = JSON.parse(h.list("tanks")[0].description).name;
  assert.ok((await h.send("fish_log", { tank: t1, type: "wc", pct: 40 })).ok !== false);
  const week1 = h.shape();
  now = T0 + 7 * DAY + 60000;
  assert.strictEqual(await h.w.SiphonAutoBackup(), true);
  const a1 = auto(h), p1 = auto(h, "fishroom/auto-backup.prev.json");
  assert.strictEqual(J(listsOf(a1)), J(week1)); assert.strictEqual(J(p1), J(a0), "the first copy is now the older one");
  // ---- 4. another week: two generations kept, the first dropped ----
  assert.ok((await h.send("fish_log", { tank: t1, type: "test", extra: { p_ph: 7.1 } })).ok !== false);
  const week2 = h.shape();
  now = T0 + 14 * DAY + 120000;
  h.w.__ls.resume(); await A.tick(300);
  const a2 = auto(h), p2 = auto(h, "fishroom/auto-backup.prev.json");
  assert.strictEqual(J(listsOf(a2)), J(week2)); assert.strictEqual(J(listsOf(p2)), J(week1));
  assert.ok(!Object.values(h.files).some((t) => t === J(a0, null, 2)), "the first copy is gone");
  // ---- 5. restore each, exactly; Undo Last Import brings back what was there ----
  assert.ok((await h.send("fish_log", { tank: t1, type: "note", note: "after the backup" })).ok !== false);
  const current = h.shape();
  await tapTwice(h, "autoprev");
  assert.ok(/Restored the automatic backup/.test(h.msg()), h.msg());
  assert.strictEqual(J(h.shape()), J(week1), "Restore Older gives back the week-1 data exactly");
  assert.strictEqual(h.card()._items("todo.fish_log").length, week1[1].length, "and the card shows it");
  await tapTwice(h, "autorestore");
  assert.strictEqual(J(h.shape()), J(week2), "Restore gives back the week-2 data exactly");
  await tapTwice(h, "restore");
  assert.ok(/Phone restored/.test(h.msg()), h.msg());
  assert.strictEqual(J(h.shape()), J(current), "Undo Last Import: the real data from before both restores, with the entry logged since");
  // restoring didn't make a new automatic copy over the good ones
  assert.strictEqual(J(auto(h)), J(a2));

  // ---- 6. the clock ----
  {
    // set back 30 days (the copy is dated in the future): a fresh copy is made, and the newer-dated one is kept as the older copy
    now = T0 + 14 * DAY - 30 * DAY;
    assert.strictEqual(await h.w.SiphonAutoBackup(), true, "a copy from the future is replaced");
    assert.strictEqual(J(auto(h, "fishroom/auto-backup.prev.json")), J(a2));
    // a few hours off (a time zone change, the clock corrected): no extra copy
    const a3 = auto(h);
    now -= 5 * 3600e3; assert.strictEqual(await h.w.SiphonAutoBackup(), false);
    now += 10 * 3600e3; assert.strictEqual(await h.w.SiphonAutoBackup(), false);
    assert.strictEqual(J(auto(h)), J(a3));
  }

  // ---- 7. a torn write: Restore offers a whole copy ----
  {
    const files = { ...h.files };
    let n = 0; now = T0 + 40 * DAY;
    const k = await A.boot({ files, now: clock, hooks: { write: (p, d) => { if (p === "fishroom/auto-backup.json" && !n++) { files[p] = d.slice(0, 100); throw new Error("I/O error"); } } } });
    assert.ok(/^\{/.test(files["fishroom/auto-backup.json"]) && files["fishroom/auto-backup.json"].length === 100, "the main copy is torn");
    assert.ok(/Automatic Backup: /.test(k.$("auto_info").textContent) && !/None/.test(k.$("auto_info").textContent), k.$("auto_info").textContent);
    await tapTwice(k, "autorestore");
    assert.ok(/Restored the automatic backup/.test(k.msg()), k.msg());
    assert.strictEqual(J(k.shape()), J(listsOf(JSON.parse(files["fishroom/auto-backup.json.new"]))), "the whole new copy (.new) was restored");
    // the next week's copy is whole again, and the older copy is a whole one
    now = T0 + 48 * DAY;
    assert.strictEqual(await k.w.SiphonAutoBackup(), true);
    assert.ok(JSON.parse(files["fishroom/auto-backup.json"]).lists && JSON.parse(files["fishroom/auto-backup.prev.json"]).lists);
  }

  // ---- 8. damaged data, or every tank gone: the good copy is kept ----
  {
    const good = auto(h);
    const f1 = { ...h.files, "fishroom/log.json": "[{\"uid\":", "fishroom/log.json.new": "garbage" };
    now = T0 + 90 * DAY;
    const d1 = await A.boot({ files: f1, now: clock });
    assert.strictEqual(f1["fishroom/auto-backup.json"], h.files["fishroom/auto-backup.json"], "damaged log: the good copy stays");
    const f2 = { ...h.files, "fishroom/tanks.json": "[]", "fishroom/tanks.json.new": "[]" };
    const d2 = await A.boot({ files: f2, now: clock });
    assert.strictEqual(J(JSON.parse(f2["fishroom/auto-backup.json"])), J(good), "every tank gone: the good copy stays");
    assert.ok(d1 && d2);
  }
  console.log("test784 ok: the weekly automatic backup runs, keeps two generations, restores exactly, and keeps a good copy through clock changes, torn writes and damaged data");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
