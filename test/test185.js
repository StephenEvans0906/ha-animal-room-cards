// Spreadsheet import (test185): free for everyone; on Siphon Free (3 active tanks) new tanks past the free slots come in
// archived as a restore does (most used stay active, `archivedWhy: "limit"`, the restore's wording), said in the preview
// before saving; the tanks already on the phone are never archived; Pro archives nothing.
const assert = require("assert");
const { bootApp, rec, FREE, PRO } = require("./import-rig");
// five tanks in the file: E most used, then D, C; A and B one entry each
const rows = ["Date,Tank,pH"];
for (const [t, n] of [["E Tank", 6], ["D Tank", 5], ["C Tank", 4], ["B Tank", 1], ["A Tank", 1]]) for (let i = 0; i < n; i++) rows.push(`12/${i + 1}/2026,${t},7.${i}`);
const CSV = rows.join("\n") + "\n";
(async () => {
  // Free, one tank already on the phone: 2 slots left → E and D active, C, B, A archived
  {
    const files = { "fishroom/tanks.json": JSON.stringify([rec("Home Tank", { id: "home", name: "Home Tank" })]) };
    const h = await bootApp(files, FREE);
    const { $ } = h;
    assert.strictEqual(h.w.SiphonPro.active, false);
    await h.open("five.csv", CSV);
    await h.check();
    assert.ok(/^5 Tanks \(5 New\) · 17 Water Tests$/.test($("si_sum").textContent), $("si_sum").textContent);
    const warn = $("si_limit").textContent;
    assert.ok(/⚠️ 3 Tanks Past The Free Limit Of 3 Will Be Archived \(The 3 Most Used Stay Active; Nothing Deleted\): C Tank, B Tank, A Tank/.test(warn), warn);
    assert.strictEqual($("si_body").querySelectorAll(".sitanks .arch").length, 3);
    await h.go();
    const tanks = h.tanks();
    assert.strictEqual(tanks.length, 6, "nothing left out");
    assert.deepStrictEqual(tanks.filter((t) => !t.archived).map((t) => t.name).sort(), ["D Tank", "E Tank", "Home Tank"]);
    assert.ok(tanks.filter((t) => t.archived).every((t) => t.archivedWhy === "limit"));
    assert.strictEqual(h.log().length, 17, "every entry kept, archived tanks too");
    assert.ok(/3 Tanks Past The Free Limit Of 3 Were Archived \(Nothing Deleted\): Unarchive Them With Siphon Pro/.test(h.toast()), h.toast());
  }
  // Free, phone already full (3 active): every new tank archived, the old ones stay active; mapping onto a phone tank archives nothing
  {
    const files = { "fishroom/tanks.json": JSON.stringify(["X", "Y", "Z"].map((n) => rec(n, { id: n.toLowerCase(), name: n }))) };
    const h = await bootApp(files, FREE);
    await h.open("five.csv", CSV.split("\n").slice(0, 7).join("\n"));
    await h.check();
    assert.ok(/1 Tank Past The Free Limit Of 3 Will Be Archived/.test(h.$("si_limit").textContent));
    h.select("si_tm0", "x");
    assert.ok(!h.$("si_limit"), "imported into X: no new tank, nothing archived");
    await h.go();
    assert.ok(h.tanks().every((t) => !t.archived));
    assert.ok(h.log().every((e) => e.tankId === "x"));
  }
  // Pro: no archiving
  {
    const h = await bootApp({}, PRO);
    await h.open("five.csv", CSV);
    await h.check();
    assert.ok(!h.$("si_limit"));
    await h.go();
    assert.ok(h.tanks().every((t) => !t.archived) && h.tanks().length === 5);
  }
  console.log("test185 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
