const L = require("./lib.js");
(async () => {
  const h = await L.boot({ tanks: [] });
  for (const n of ["parsePlantNote", "mergePlants", "plNoteDate", "plKey", "plPick", "todayStr"]) { try { console.log(n, typeof h.w.__T[n]); } catch (e) { console.log(n, "ERR", e.message); } }
  const pp = h.w.__T.parsePlantNote;
  console.log(JSON.stringify(pp("Back: Rotala 'Blood Red', Ludwigia repens (added Oct 31). Rotala added 10/31, Ludwigia planted 31.10.2026, Monte Carlo bought Oct. 31, Java fern (added 2026-10-31)")));
  process.exit(0);
})();
