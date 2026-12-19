const L = require("./lib.js");
(async () => {
  const d = L.bigData();
  console.log("trim with plantIds:", d.log.filter((x) => /"plantIds"/.test(x.description)).length);
  const h = await L.bootApp(d, { photos: L.photoRows(d) });
  console.log("start ms", h.start.toFixed(0));
  const ids = (root) => [...root.querySelectorAll("button, input, select, textarea, [data-thumb]")].map((b) => `${b.tagName.toLowerCase()}#${b.id || ""}${Object.keys(b.dataset).length ? "[" + Object.entries(b.dataset).map(([k, v]) => `${k}=${String(v).slice(0, 20)}`).join(",") + "]" : ""}:${(b.textContent || b.placeholder || "").trim().slice(0, 25)}`);
  const uniq = (a) => [...new Map(a.map((x) => [x.split(":")[0].replace(/=[^,\]]*/g, ""), x.replace(/\s+/g, " ")])).values()];
  console.log("MAIN:", uniq(ids(h.R())).join(" | "));
  h.openTank("Tank 025"); await L.tick(50);
  console.log("\nTANK:", uniq(ids(h.R().querySelector(".modal"))).join(" | "));
  process.exit(0);
})();
