const { boot } = require("../repro/lib.js");
(async () => {
  const T = await boot({});
  await T.click('[data-act="addanimal"]');
  T.fill("a_name", "Noodle"); T.fill("a_species", "ball py"); await T.sleep(300);
  console.log("SUGG:", T.acts("#sheethost").filter(x=>!/^pick|^close|^save|^sheetbg/.test(x)).join("\n"));
  const g = T.$('#sheethost [data-act="guse"]'); console.log("first g:", g && g.outerHTML.slice(0,300));
  if (g) { await T.click(g); }
  console.log("feed", T.$("#a_feed").value, "prey", T.$("#a_prey").value, "guide", T.$("#a_guide").value, "species", T.$("#a_species").value, "type", T.$$('[data-act="pickt"][aria-pressed="true"]').map(b=>b.dataset.v));
  await T.click('[data-act="save"]', 200);
  console.log("TOASTS", T.toasts, "toastgo", T.$("#toastgo") && T.$("#toastgo").textContent);
  console.log("SCREEN:", T.text().slice(0,1500));
  await T.tab("today"); console.log("TODAY:", T.text().slice(0,1500));
  console.log("errors", T.errors);
  process.exit(0);
})();
