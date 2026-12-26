// R5 (D2 L0): 1) Edit Bin now caps the Name at 200: what does the second bin's rename to a name that only differs after 200 say?
// 2) a phone that already holds two bins with 250-character names (saved by the earlier build, which had no cap) and their
// log entries: Backup -> Restore keeps both names whole and every entry on its bin.   REPO=<checkout> node r5-long-name.js
const L = require("./lib.js");
const J = JSON.stringify;
(async () => {
  const long = "Dairy Cow From The Spring Show, Bought From The Table By The Door, The Ones With The Brightest White Patches We Have Seen, Kept On Oak Leaves And Rotten Wood, Fed Fish Flakes Twice A Week, Line Started In April Of This Year, Second Shelf";
  {
    const env = { files: {}, now: Date.parse("2026-05-08T15:00:00"), freeColonies: 50 };
    const h = await L.boot(env); const { w, card } = h; const R = card.shadowRoot, $ = (s) => R.querySelector(s);
    const click = async (el, ms = 200) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("none " + el); env.now += 700; el.click(); await L.tick(ms); };
    const type = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
    await click("#addbtn"); type("#newname", "Dairy Cow"); type("#newcount", "40"); await click("#addgo", 400);
    await click('[data-open="Dairy Cow"]'); await click("#editbtn"); console.log("Edit Bin's Name maxlength:", $("#ed_name").getAttribute("maxlength")); type("#ed_name", long + " A"); await click("#edsave", 400);
    console.log("1. first rename:", h.toasts.slice(-1)[0].slice(0, 60), "…");
    await click("#close"); await click("#addbtn"); type("#newname", "Dairy Cow"); type("#newcount", "30"); await click("#addgo", 400);
    await click('[data-open="Dairy Cow"]'); await click("#editbtn"); type("#ed_name", long + " B"); await click("#edsave", 400);
    const err = R.querySelector(".err, .ferr, [role=alert]");
    console.log("   second rename (same first 200 characters):", (h.toasts.slice(-1)[0] || "").slice(0, 90), "| on the form:", err ? err.textContent.slice(0, 90) : "(none)");
    console.log("   bins:", w.IsoApp.store.lists.tanks.map((t) => `${t.summary.length} chars`).join(", "));
    h.close();
  }
  {
    const bin = (name, n) => ({ summary: name, status: "needs_action", description: J({ id: "b" + n, count: "30", added: "May 1, 2026" }) });
    const ent = (name, n) => ({ summary: `May 2 · ${name.slice(0, 20)} · Protein`, status: "needs_action", description: J({ id: "l" + n, species: name, event: "Protein", date: "2026-05-02", sortKey: Date.parse("2026-05-02T09:00:00") + n }) });
    const A = long + " Shelf A", B = long + " Shelf B";
    const env = { files: { "fishroom/tanks.json": J([bin(A, 1), bin(B, 2)]), "fishroom/log.json": J([ent(A, 1), ent(B, 2)]) }, now: Date.parse("2026-05-08T15:00:00"), freeColonies: 50 };
    const h = await L.boot(env); const { w } = h;
    console.log("2. a phone with two", A.length, "character names (the earlier build's data):", w.IsoApp.store.lists.tanks.map((t) => t.summary.length).join(", "));
    const text = J(await w.IsoApp.backupFile());
    await w.IsoApp.restore(text); await L.tick(50); const go = w.document.getElementById("rgo"); if (go) go.click(); await L.tick(900);
    console.log("   restore:", h.toasts.slice(-1)[0]);
    const names = w.IsoApp.store.lists.tanks.map((t) => t.summary), ents = w.IsoApp.store.lists.log.map((x) => JSON.parse(x.description));
    console.log("   after:", names.map((n) => `${n.length} chars, ends "${n.slice(-7)}"`).join(" · "), "| entries on a bin:", ents.filter((d) => names.includes(d.species)).length, "of", ents.length);
    console.log(names.length === 2 && new Set(names).size === 2 && names.includes(A) && names.includes(B) && ents.every((d) => names.includes(d.species)) ? "ok: names whole, entries on their bins" : "FAIL");
    h.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
