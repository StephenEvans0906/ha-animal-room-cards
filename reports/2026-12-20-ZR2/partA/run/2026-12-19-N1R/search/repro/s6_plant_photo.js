// A plant with a saved photo: is there any thumbnail (or any way to view / delete it) in the popup, Tank Map or Edit Tank?
const { tick } = require("./harness");
const { combo } = require("./s4_combo_dump");
(async () => {
  const h = await combo();
  console.log("plant:tc:p1 photos stored:", (await h.PH.list("plant:tc:p1")).length);
  await h.open("Combo");
  const scan = (where) => console.log(where, "| plant thumbs:", h.R.querySelectorAll('[data-thumb^="plant:"]').length, "| plant 📷 buttons:", h.R.querySelectorAll('[data-photo^="plant:"]').length, "| row thumbs:", h.R.querySelectorAll('[data-thumb^="row:"]').length);
  scan("tank popup (Tank Map)");
  h.R.querySelector('[data-plhist="p1"]').click(); await tick(); scan("plant history open");
  h.$("editbtn").click(); await tick(); scan("Edit Tank");
  const plRow = [...h.R.querySelectorAll("#rows_pl button")].find((b) => b.textContent.includes("Java Fern"));
  plRow.click(); await tick(); scan("Edit Tank, Java Fern row opened");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
