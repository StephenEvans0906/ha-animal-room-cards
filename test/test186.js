// Spreadsheet import (test186): a 10,000-row file stays responsive (the work is done in chunks with a progress bar that
// moves, the page can still run timers) and is saved as one journalled batch: a save that fails changes nothing; one
// Undo takes all of it back out; a second import of the same file finds every row a duplicate.
const assert = require("assert");
const { bootApp, tick } = require("./import-rig");
const I = require("../app/www/importer.js");
const N = 10000;
const rows = ["Date,Tank,Temp (°F),pH,Ammonia,Nitrite,Nitrate,Water Change %,Notes"];
const start = Date.UTC(2000, 0, 1);
for (let i = 0; i < N; i++) { const t = new Date(start + Math.floor(i / 2) * 86400000); rows.push(`${t.getUTCMonth() + 1}/${t.getUTCDate()}/${t.getUTCFullYear()},Tank ${(i % 4) + 1},${76 + (i % 5)},7.${i % 9},0,0,${i % 40},${i % 7 === 0 ? 25 : ""},${i % 50 === 0 ? `"note ${i}, with comma"` : ""}`); }
const CSV = rows.join("\r\n") + "\r\n";
(async () => {
  // pure: plan is chunked (yields to the page) and reports progress
  {
    const sh = (await I.readFile({ name: "big.csv", text: CSV })).sheets[0];
    const an = I.analyze(sh);
    let ticks = 0, prog = []; const iv = setInterval(() => ticks++, 0);
    const t0 = Date.now();
    const p = await I.plan([{ sheet: sh, an, mapping: an.mapping }], {}, { tanks: [], onProgress: (d, t) => prog.push(d) });
    clearInterval(iv);
    assert.strictEqual(p.counts.test, N); assert.strictEqual(p.counts.wc, Math.ceil(N / 7));
    assert.ok(prog.length >= 15 && prog[prog.length - 1] === N, `progress ${prog.length}`);
    assert.ok(ticks >= 5, `the page ran timers meanwhile (${ticks})`);
    assert.ok(Date.now() - t0 < 20000, `planned in ${Date.now() - t0} ms`);
  }
  // in the app: a failed save changes nothing
  const files = {};
  const h = await bootApp(files);
  const { $, w } = h;
  await h.open("big.csv", CSV);
  const realWrite = w.Capacitor.Plugins.Filesystem.writeFile;
  w.Capacitor.Plugins.Filesystem.writeFile = async (o) => { if (/log\.json/.test(o.path)) throw new Error("disk full"); return realWrite(o); };
  await h.check();
  assert.ok(/^4 Tanks \(4 New\) · 10,000 Water Tests · 1,429 Water Changes$/.test($("si_sum").textContent), $("si_sum").textContent);
  await h.go();
  assert.ok($("si_warn") && /⚠️ Not Imported: Couldn't save on this phone: disk full\. Nothing changed\./.test($("si_warn").textContent), $("si_warn") && $("si_warn").textContent);
  assert.strictEqual(h.log().length, 0); assert.strictEqual(h.tanks().length, 0, "no half-saved tanks");
  // now it saves: one batch, progress shown while building
  w.Capacitor.Plugins.Filesystem.writeFile = realWrite;
  const t0 = Date.now();
  let sawBar = false;
  const iv = setInterval(() => { const b = $("si_pbar"); if (b && parseInt(b.style.width) > 0 && parseInt(b.style.width) < 100) sawBar = true; }, 5);
  await h.go();
  clearInterval(iv);
  assert.ok($("sheetimp").classList.contains("hidden"), $("si_warn") ? $("si_warn").textContent : "");
  assert.ok(sawBar, "the progress bar moved");
  assert.ok(Date.now() - t0 < 60000, `saved in ${Date.now() - t0} ms`);
  assert.strictEqual(h.log().length, N + Math.ceil(N / 7));
  assert.strictEqual(h.tanks().length, 4);
  assert.ok(!files["fishroom/journal.json"], "the journal is cleared after the save");
  const ids = new Set(h.log().map((e) => e.id)); assert.strictEqual(ids.size, h.log().length, "every id unique");
  // same file again: all duplicates
  await h.open("big.csv", CSV);
  await h.check();
  assert.ok(/11,429 Entries Already Imported Before/.test($("si_dupes").textContent), $("si_dupes").textContent);
  h.$("si_close").click(); await tick();
  // one Undo takes all of it back
  w.SiphonSheetImport.isOpen();
  const undoBtn = $("toastact");
  assert.strictEqual(undoBtn.textContent, "Undo");
  await h.undo(); await tick(500);
  assert.strictEqual(h.log().length, 0); assert.strictEqual(h.tanks().length, 0);
  assert.strictEqual(h.deleted().length, N + Math.ceil(N / 7) + 4, "a deletion marker for each");
  console.log("test186 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
