// D2 Leaflitter: a colony named "__proto__" (or "constructor", "toString", …: typed as the name in Add Species, Edit Bin or a
// split's New Bin) makes the home-screen widget's update throw (TypeError: … reading 'includes', isoapp.js widgetJson →
// dayOf: a plain {} keyed by bin name) whenever that colony has care due: after every change, 400 ms later.
// REPO=<checkout> node repro-proto-bin.js
const L = require("./lib.js");
(async () => {
  const env = { files: {}, now: Date.parse("2026-05-05T15:00:00"), freeColonies: 50 };
  const h = await L.boot(env); const { w, card } = h; const R = card.shadowRoot, $ = (s) => R.querySelector(s);
  const click = async (el, ms = 150) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("none"); env.now += 700; el.click(); await L.tick(ms); };
  const type = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  await click("#addbtn"); type("#newname", process.argv[2] || "__proto__"); type("#newcount", "40"); await click("#addgo", 400);
  console.log("1.", h.toasts.slice(-1)[0], "· errors so far:", h.errors.length);
  env.now += 9 * 86400000; // (nine days on: misting is due)
  await click("#addbtn"); type("#newname", "Zebra"); type("#newcount", "10"); await click("#addgo", 900); // (any change updates the widget)
  console.log("2. nine days later, another colony added:", h.toasts.slice(-1)[0]);
  console.log("errors:", h.errors.length ? "\n" + h.errors.map((e) => e.slice(0, 700)).join("\n---\n") : "none");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
