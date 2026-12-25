// Controller imports in the app, readings to keep (test2302): a 15-minute datalog shows Readings To Keep on the check step
// (One Per Hour picked); changing it reads the file again, the summary and the Import button follow, a toast says it,
// the Import toast names the choice, and Undo removes the whole import. A file with 2 tests a day has no such choice.
const assert = require("assert");
const { bootApp, tick, PRO } = require("./import-rig");
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: JSON.stringify({ updated: 1, v: 1, ...d }) });
const pad = (n) => String(n).padStart(2, "0");
const rows = []; for (const day of [18, 19]) for (let m = 0; m < 1440; m += 15) rows.push(`12/${day}/2026 ${pad(Math.floor(m / 60))}:${pad(m % 60)}:00,78.${m % 10},8.1`);
(async () => {
  const h = await bootApp({ "fishroom/tanks.json": JSON.stringify([rec("Reef 40", { id: "reef-40", group: "Fish" })]) }, PRO);
  const { $ } = h;
  await h.open("apex-15min.csv", `Date,Tmp,pH\n${rows.join("\n")}\n`);
  h.select("si_q_tank", "reef-40");
  await h.check();
  assert.ok($("si_go"), $("si_warn") && $("si_warn").textContent);
  const thin = $("si_thin");
  assert.ok(thin && thin.value === "hour", "Readings To Keep, One Per Hour picked");
  assert.deepStrictEqual([...thin.options].map((o) => o.textContent), ["Every Reading", "One Per Hour (The First In Each)", "One Per Day (The First In Each)"]);
  assert.ok(/Readings To Keep/.test(h.w.document.querySelector('label[for="si_thin"]').textContent));
  assert.strictEqual($("si_sum").textContent, "1 Tank · 96 Readings In 48 Water Tests · 144 Tests Left Out: One Per Hour");
  assert.strictEqual($("si_go").textContent, "Import 48 Entries");
  h.select("si_thin", "day"); for (let i = 0; i < 100 && !($("si_thin") && $("si_thin").value === "day"); i++) await tick(20); await tick(40);
  assert.strictEqual($("si_sum").textContent, "1 Tank · 2 Water Tests · 190 Tests Left Out: One Per Day");
  assert.strictEqual($("si_go").textContent, "Import 2 Entries");
  assert.ok(/✅ Keeping One Per Day: 2 Water Tests To Import/.test(h.toast()), h.toast());
  h.select("si_thin", "all"); for (let i = 0; i < 100 && !($("si_thin") && $("si_thin").value === "all"); i++) await tick(20); await tick(40);
  assert.strictEqual($("si_go").textContent, "Import 192 Entries");
  h.select("si_thin", "hour"); for (let i = 0; i < 100 && !($("si_thin") && $("si_thin").value === "hour"); i++) await tick(20); await tick(40);
  assert.strictEqual($("si_go").textContent, "Import 48 Entries");
  await h.go();
  assert.strictEqual(h.toast(), "✅ Imported 96 Readings Into 1 Tank · One Per Hour Kept");
  assert.strictEqual(h.log().length, 48);
  await h.undo();
  assert.ok(/Import Undone: 48 Entries Removed/.test(h.toast()), h.toast());
  assert.strictEqual(h.log().length, 0);
  // 2 tests a day: no choice
  await h.open("twice.csv", "Date,Tmp,pH\n12/18/2026 08:00:00,78,8.1\n12/18/2026 20:00:00,78,8.1\n12/19/2026 08:00:00,78,8.1\n");
  h.select("si_q_tank", "reef-40");
  await h.check();
  assert.ok($("si_go") && !$("si_thin"), "no Readings To Keep");
  console.log("test2302 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
