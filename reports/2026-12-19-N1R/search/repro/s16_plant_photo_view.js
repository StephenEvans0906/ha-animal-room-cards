// N1R: a plant's photo — where it shows, and whether tapping it opens the viewer with Delete.
const { tick } = require("./harness");
const { combo } = require("./s4_combo_dump");
(async () => {
  const h = await combo();
  await h.open("Combo");
  h.R.querySelector('[data-plhist="p1"]').click(); await tick(80);
  const th = [...h.R.querySelectorAll('[data-thumb^="plant:"]')];
  console.log("plant history thumbs:", th.map((e) => e.dataset.thumb + (e.querySelector("img") ? " (filled)" : " (empty)")));
  if (th[0]) { th[0].click(); await tick(80); console.log("tap -> viewer:", !!h.$("phv"), "|", h.$("phv") && h.$("phv").textContent.replace(/\s+/g, " ").trim()); }
  if (h.card._phClose) { h.card._phClose(); await tick(); }
  h.$("close").click(); await tick(); await h.open("Combo");
  h.$("editbtn").click(); await tick(80);
  console.log("Edit Tank thumbs:", [...h.R.querySelectorAll('[data-thumb^="plant:"]')].map((e) => e.dataset.thumb + " in " + (e.closest("[id]") ? e.closest("[id]").id : "?")));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
