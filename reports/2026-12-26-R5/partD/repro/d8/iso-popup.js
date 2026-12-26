// D8: Leaflitter, a colony popup open: what is drawn outside it, and is any of it inert or aria-hidden?
const L = require("./lib.js");
const chain = (e) => { const ch = []; for (let x = e; x && x.nodeType === 1; x = L.upC(x)) ch.push(x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (typeof x.className === "string" && x.className ? "." + x.className.trim().split(/\s+/).join(".") : "") + ["role", "aria-modal", "inert", "aria-hidden"].map((a) => (x.hasAttribute(a) ? `[${a}${x.getAttribute(a) ? "=" + x.getAttribute(a) : ""}]` : "")).join("") + (x.inert === true ? "{inert prop}" : "")); return ch.join(" < "); };
(async () => {
  const T = await L.bootLeaflitter({});
  const d = T.w.document, sr = T.sr();
  await T.click("[data-app=samples]").catch(() => {}); 
  const s = L.allEls(d).find((e) => e.matches("[data-app=samples]")); if (s) { s.click(); await L.tick(400); }
  const tile = L.allEls(d).find((e) => e.matches(".tile, .iso-row[data-open], [data-open]") && L.rendered(e)); tile.click(); await L.tick(400);
  const dlg = L.allEls(d).find((e) => e.matches("[role=dialog]") && L.rendered(e));
  console.log("dialog:", chain(dlg));
  const outside = L.allEls(d).filter((e) => L.rendered(e) && e.matches("button, input, select, a[href]") && !L.within(e, dlg));
  console.log(outside.length, "controls drawn outside it; first three:"); outside.slice(0, 3).forEach((e) => console.log("  ", chain(e).slice(0, 300)));
  console.log("active:", L.who(L.deepActive(d)));
  const f = d.getElementById("file") || L.allEls(d).find((e) => e.id === "file"); if (f) console.log("#file:", f.outerHTML.slice(0, 200));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
