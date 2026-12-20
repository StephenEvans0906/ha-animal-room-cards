// The 50 cap is shared by all groups in order (Tanks, Livestock, Plants, Log): with 60 tanks that keep Neon Tetras,
// a search for "neon" shows 50 livestock rows and none of the log entries about neons.
const { boot, rec, lg } = require("./harness");
(async () => {
  const tanks = [], log = [];
  for (let i = 0; i < 60; i++) tanks.push(rec(`Tank ${i}`, { id: `t${i}`, name: `Tank ${i}`, group: "Fish", livestock: [{ name: "Neon Tetra", count: 6 }] }));
  for (let j = 0; j < 5; j++) log.push(lg(`e${j}`, "t1", "loss", j + 1, { what: "Neon Tetra", count: 1, note: "found a dead neon" }));
  const h = await boot({ tanks, log });
  const box = await h.search("neon");
  const heads = [...box.querySelectorAll(".sect, .sect2, h3, .sh")].map((e) => e.textContent.trim());
  console.log("groups shown:", JSON.stringify(heads), "| log rows:", box.querySelectorAll("[data-sle]").length, "|", (box.textContent.match(/Showing \d+ Of \d+/) || [""])[0]);
  const box2 = await h.search("dead neon");
  console.log("'dead neon': log rows:", box2.querySelectorAll("[data-sle]").length);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
