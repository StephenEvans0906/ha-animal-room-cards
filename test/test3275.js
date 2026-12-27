// test3275 (R6 #35, Corkbark importer): a Hatched / Acquired shaped like a date that isn't one ("2026-02-30",
// "13/40/2025", "12/26") is still kept as typed, and now named under Rows Skipped ("Isn't A Date: Kept As Typed");
// text that was never a date ("Spring 2024", "2024") is kept without a note, as before (test3201).
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const enc = (s) => new TextEncoder().encode(s);
(async () => {
  const T = await boot({ "reptileroom/settings.json": JSON.stringify({ pro: true }) }, undefined, (w) => { if (!w.TextDecoder) w.TextDecoder = TextDecoder; });
  const { $, R } = T;
  await R.addFileBytes("animals.csv", enc("Name,Species,Hatched,Acquired\nBo,Corn Snake,12/26,12/26\nCy,Corn Snake,2026-02-30,2024\nDi,Corn Snake,13/40/2025,Spring 2024\n")); await sleep(30);
  const s = $("#sheethost").textContent;
  for (const x of ["Row 2: Hatched 12/26 Isn't A Date: Kept As Typed", "Row 2: Acquired 12/26 Isn't A Date: Kept As Typed", "Row 3: Hatched 2026-02-30 Isn't A Date: Kept As Typed", "Row 4: Hatched 13/40/2025 Isn't A Date: Kept As Typed"]) assert.ok(s.includes(x), `${x} in ${s.slice(0, 400)}`);
  assert.ok(!/Spring 2024 Isn't|2024 Isn't A Date/.test(s.replace("13/40/2025", "")), "never-a-date text isn't named");
  $('#sheethost [data-act="save"]').click(); await sleep(60);
  const raw = (n) => JSON.parse(R.db.lists.animals.find((x) => x.summary === n).description);
  assert.deepStrictEqual([raw("Bo").hatched, raw("Cy").hatched, raw("Di").hatched, raw("Di").acquired], ["12/26", "2026-02-30", "13/40/2025", "Spring 2024"]);
  console.log("test3275 ok: the importer keeps and names a date-shaped Hatched / Acquired it can't read");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
