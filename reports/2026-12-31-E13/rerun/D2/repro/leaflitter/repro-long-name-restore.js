// D2 Leaflitter: a bin name over 200 characters (Edit Bin's Name and a Split's New Bin Name have no length limit) is kept
// on the phone, but a restore of the app's own backup cuts every name to 200 (app/www/store.js NAME_MAX). Two bins whose
// names differ only after character 200 come back with the same name, and their log entries (which point at a bin by its
// name, and keep the long one) no longer belong to any bin.
// REPO=<checkout> node repro-long-name-restore.js
const L = require("./lib.js");
(async () => {
  const env = { files: {}, now: Date.parse("2026-05-08T15:00:00"), freeColonies: 50 };
  const h = await L.boot(env); const { w, card } = h; const R = card.shadowRoot, $ = (s) => R.querySelector(s);
  const click = async (el, ms = 200) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("none"); env.now += 700; el.click(); await L.tick(ms); };
  const type = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const long = "Dairy Cow From The Spring Show, Bought From The Table By The Door, The Ones With The Brightest White Patches We Have Seen, Kept On Oak Leaves And Rotten Wood, Fed Fish Flakes Twice A Week, Line Started In April";
  console.log("a name of", long.length, "characters (no limit on Edit Bin's Name)");
  await click("#addbtn"); type("#newname", "Dairy Cow"); type("#newcount", "40"); await click("#addgo", 400);
  await click('[data-open="Dairy Cow"]'); await click("#editbtn"); type("#ed_name", long + " A"); await click("#edsave", 400);
  console.log("1. Edit Bin:", h.toasts.slice(-1)[0].slice(0, 80));
  await click("#close"); await click("#addbtn"); type("#newname", "Dairy Cow"); type("#newcount", "30"); await click("#addgo", 400);
  await click('[data-open="Dairy Cow"]'); await click("#editbtn"); type("#ed_name", long + " B"); await click("#edsave", 400);
  await click("#close");
  const bins = () => w.IsoApp.store.lists.tanks.map((t) => t.summary);
  for (const b of bins()) { await click(`[data-open="${b}"]`); type("#ev", "Protein"); await L.tick(60); await click("#logbtn", 300); await click("#close"); }
  console.log("2. two bins:", bins().map((n) => `${n.length} chars, ends "${n.slice(-6)}"`).join(" · "), "· log entries:", w.IsoApp.store.lists.log.length);
  { const env2 = { files: { ...h.files }, now: env.now, freeColonies: 50 }; const h2 = await L.boot(env2);
    console.log("   (closing and opening the app keeps them:", h2.w.IsoApp.store.lists.tanks.map((t) => t.summary.length).join(", "), "chars)"); h2.close(); }
  const text = JSON.stringify(await w.IsoApp.backupFile());
  await w.IsoApp.restore(text); await L.tick(50); w.document.getElementById("rgo").click(); await L.tick(900);
  console.log("3. restored from the app's own backup:", h.toasts.slice(-1)[0]);
  const after = bins();
  console.log("   bins:", after.map((n) => `${n.length} chars, ends "${n.slice(-6)}"`).join(" · "), "· distinct names:", new Set(after).size);
  const ents = w.IsoApp.store.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.species);
  console.log("   log entries whose bin name matches a bin:", ents.filter((d) => after.includes(d.species)).length, "of", ents.length);
  console.log("   the card's colonies:", card._model().bins.map((b) => `${b.summary.length} chars, count ${b._d.count}`).join(" · "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
