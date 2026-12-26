// D8: Siphon's Money tab: is it drawn inside the popup layer (#ov), and what does that do to the bar, the tabs and focus?
const L = require("./lib.js"), SEED = require("./seeds.js");
const chain = (e) => { const ch = []; for (let x = e; x && x.nodeType === 1; x = L.upC(x)) ch.push(x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (typeof x.className === "string" && x.className ? "." + x.className.trim().split(/\s+/).join(".") : "") + ["role", "aria-modal", "inert", "aria-hidden", "aria-labelledby"].map((a) => (x.hasAttribute(a) ? `[${a}${x.getAttribute(a) ? "=" + x.getAttribute(a) : ""}]` : "")).join("")); return ch.join(" < "); };
(async () => {
  const h = await L.bootSiphon({ now: SEED.NOW });
  for (const [svc, data] of SEED.siphonKeeper()) await h.call(svc, data);
  h.d.getElementById("nav_money").click(); await L.tick(800);
  const R = h.root(), m = R.querySelector(".mmodal");
  console.log("money body:", chain(m));
  console.log("ha-card inert:", R.querySelector("ha-card.app").hasAttribute("inert"), " #ov:", !!R.getElementById("ov"));
  console.log("appnav inert:", h.d.getElementById("appnav").hasAttribute("inert"));
  console.log("focus:", L.who(L.deepActive(h.d)));
  const at = L.allEls(h.d).find((e) => e.id === "apptitle"); console.log("apptitle:", chain(at));
  const bar = at.closest(".appbar"); console.log("app bar controls:", [...bar.querySelectorAll("button")].map((b) => L.accName(b)).join(" | "));
  console.log("Money tab controls in the region:", [...m.querySelectorAll("button")].filter((b) => L.rendered(b)).length);
  console.log("drawn controls inside the inert ha-card on the Money tab:", [...R.querySelector("ha-card.app").querySelectorAll("button, a[href], input, select")].filter((b) => L.rendered(b)).map((b) => L.who(b).slice(0, 50)).join(" | ") || "none");
  console.log("drawn: app bar title", L.rendered(at), JSON.stringify(L.txt(at)), "· region title", L.rendered(R.getElementById("mtitle")), JSON.stringify(L.txt(R.getElementById("mtitle"))));
  console.log("headings:", L.a11y(h.d).headings.join(" | "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
