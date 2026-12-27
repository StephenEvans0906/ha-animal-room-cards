// test2604 (Duet campaign 3, D4 #3, #10, #17): Siphon's import screen.
// An Apex datalog imported into a new tank, the tank renamed (Edit Tank), then the next export (the same 2 days plus a third)
// picked into the renamed tank: only the new day comes in, the rest "Already Imported Before" (the entries carry
// importTank, app.js passes each tank's labels to the plan). A file whose Tank column says "__proto__" imports. A
// 2,000-column file reads only the first 300 columns and says so.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const { bootApp, FREE, P } = require("./import-rig");
const FL = require("../app/www/fishlogic.js");
const apex = (days) => { const rows = ["Date,Tmp,pH"]; for (let d = 1; d <= days; d++) for (let h = 0; h < 24; h++) rows.push(`12/${10 + d}/2026 ${String(h).padStart(2, "0")}:00:00,78.${h % 9},8.${h % 9}`); return rows.join("\n"); };
(async () => {
  let h = await bootApp({}, FREE);
  let { $ } = h;
  await h.open("apex.csv", apex(2));
  h.select("si_q_tank", "__new__"); h.type("si_q_tankname", "Reef 40");
  await h.check();
  assert.ok($("si_go"), $("si_warn") && $("si_warn").textContent);
  await h.go();
  assert.ok(/^✅ Imported/.test(h.toast()), h.toast());
  assert.strictEqual(h.log().length, 48);
  assert.ok(h.log().every((e) => e.importTank === "reef 40"));
  // rename it (as Edit Tank does), then a fresh start of the app on the same phone
  const files = h.files, lists = { tanks: P(files["fishroom/tanks.json"]), log: P(files["fishroom/log.json"]) };
  const tid = h.tanks()[0].id;
  const r = FL.fishTankUpdate(lists, { tank: tid, changes: { name: "Display Reef" } }, { now: Date.now() });
  assert.ok(r.result.ok, r.result.error);
  const tk = P(files["fishroom/tanks.json"]); tk[0].summary = "Display Reef"; tk[0].description = r.ops[0].description;
  files["fishroom/tanks.json"] = JSON.stringify(tk);
  h = await bootApp(files, FREE); ({ $ } = h);
  await h.open("apex.csv", apex(3));
  h.select("si_q_tank", tid);
  await h.check();
  assert.ok($("si_go"), $("si_warn") && $("si_warn").textContent);
  assert.ok(/48 Entries Already Imported Before/.test($("si_dupes").textContent), $("si_dupes") && $("si_dupes").textContent);
  assert.strictEqual($("si_go").textContent, "Import 24 Entries");
  await h.go();
  assert.strictEqual(h.log().filter((e) => e.tankId === tid).length, 72, "every reading once");

  // ---- a tank called "__proto__" ----
  h = await bootApp({}, FREE); ({ $ } = h);
  await h.open("tanks.csv", "Date,Tank,pH\n12/20/2026,__proto__,8.1\n12/20/2026,constructor,8.2\n");
  await h.check();
  assert.ok($("si_go"), $("si_warn") && $("si_warn").textContent);
  assert.ok(/2 Tanks \(2 New\)/.test($("si_sum").textContent), $("si_sum").textContent);
  await h.go();
  assert.ok(/^✅ Imported 2 Water Tests Into 2 Tanks \(2 New\)/.test(h.toast()), h.toast());
  assert.deepStrictEqual(h.tanks().map((t) => t._summary).sort(), ["Constructor", "__proto__"]);
  assert.deepStrictEqual(h.log().map((e) => e.p_ph).sort(), [8.1, 8.2]);

  // ---- a 2,000-column file ----
  h = await bootApp({}, FREE); ({ $ } = h);
  const t0 = Date.now();
  await h.open("wide.csv", ["Date," + Array.from({ length: 2000 }, (_, i) => `P${i}`).join(","), "12/01/2026," + Array.from({ length: 2000 }, (_, i) => i).join(",")].join("\n"));
  assert.ok(/Only The First 300 Columns Are Read: 1,701 More Left Out/.test($("si_fnote").textContent), $("si_fnote") && $("si_fnote").textContent);
  assert.ok(h.w.document.querySelectorAll("#si_body select").length <= 305);
  assert.ok(Date.now() - t0 < 5000, `${Date.now() - t0} ms`);
  console.log("test2604 ok: a renamed tank keeps its imports' duplicates, odd tank names, wide files");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
