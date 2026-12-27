const L = require("/root/w/d9U/repro/lib.js");
(async () => {
  const dir = process.argv[2];
  const h = await L.boot({ read: L.dirReader(dir), label: "x", ios: process.argv[3] === "ios" });
  console.log("errors", h.errors);
  console.log(L.text(h.R()).slice(0, 600));
  const ids = [...h.R().querySelectorAll("[id]")].map((e) => e.id); console.log(ids.slice(0, 80).join(" "));
  const b = h.$("firsttank") || h.$("addtankbtn"); console.log("add", !!b);
  if (b) { b.click(); await L.tick(200); console.log([...h.R().querySelectorAll("input,select,textarea")].map((e) => e.id || e.className).join(" ")); console.log(L.modal(h).slice(0, 800)); }
  process.exit(0);
})();
