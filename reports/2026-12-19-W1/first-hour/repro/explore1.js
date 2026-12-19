const L = require("./lib.js");
(async () => {
  const h = await L.boot({});
  console.log("PAGE:", h.pageText().slice(0, 600));
  console.log("data visible?", !h.$a("dataview").classList.contains("hidden"));
  L.click(h, "firsttank"); await L.tick();
  console.log("FORM:", h.modalText());
  console.log("ids:", [...h.R().querySelectorAll(".modal [id]")].map((e) => e.id).join(" "));
  process.exit(0);
})();
