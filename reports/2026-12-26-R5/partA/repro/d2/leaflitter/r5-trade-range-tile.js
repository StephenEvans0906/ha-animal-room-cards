// R5 (D2 L3): after a Traded with no How Many from a bin counted "20-30", what count does the bin show and store?
//   REPO=<checkout> node r5-trade-range-tile.js
const L = require("./lib.js");
(async () => {
  const env = { files: {}, now: Date.parse("2026-05-08T15:00:00"), freeColonies: 50 };
  const h = await L.boot(env); const { w, card } = h; const R = card.shadowRoot, $ = (s) => R.querySelector(s) || w.document.querySelector(s);
  const click = async (el) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("none"); env.now += 700; el.click(); await L.tick(120); };
  const type = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const rec = () => JSON.parse(w.IsoApp.store.lists.tanks[0].description);
  await click("#addbtn"); type("#newname", "Dairy Cow"); type("#newcount", "20-30"); await click("#addgo");
  const tile = () => { const t = R.querySelector('[data-open="Dairy Cow"]'); return t ? t.textContent.replace(/\s+/g, " ").trim().slice(0, 120) : "(no tile)"; };
  console.log("before:", JSON.stringify({ count: rec().count, countNote: rec().countNote }), "| tile:", tile());
  await click('[data-tab="money"]'); await click("#saleopen"); type("#stype", "Traded"); await L.tick(60); type("#sfor", "Dairy Cow"); type("#sqty", "");
  await click("#ssave"); if (/Again/.test(h.toasts.slice(-1)[0] || "")) await click("#ssave");
  console.log("toast:", h.toasts.slice(-1)[0]);
  await click('[data-tab="colonies"]');
  console.log("after:", JSON.stringify(rec()));
  const card2 = R.querySelector('[data-open="Dairy Cow"]'); console.log("colony row text:", card2 ? (card2.closest(".bin, .tile, li, .card, div") || card2).textContent.replace(/\s+/g, " ").trim().slice(0, 200) : "-");
  await click('[data-open="Dairy Cow"]'); const pop = (R.querySelector("#modal, .modal, [role=dialog]") || R).textContent.replace(/\s+/g, " ");
  console.log("popup start:", pop.slice(0, 260)); const m = pop.match(/.{0,40}(20-30|20–30|\b25\b).{0,40}/g); console.log("colony popup, count mentions:", JSON.stringify(m && m.slice(0, 4)));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
// (appended) what the colony popup says about the count afterwards
