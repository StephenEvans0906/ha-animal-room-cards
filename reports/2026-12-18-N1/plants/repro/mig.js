// Migration from messy real-world Plants notes. For each note: the tank popup offer, Edit Tank's review (nothing written
// before Save), Use These + close without Save (nothing written), then Use These + Save and what plants2 holds.
// Output: repro/out/mig.txt (per note: the count offered, the names/cells/tags/notes saved, write calls seen before Save).
const L = require("./lib.js");
const { J, P, tick, rec, boot } = L;
const fs = require("fs");
const big = Array.from({ length: 2500 }, (_, i) => `${["Back", "Mid", "Front"][i % 3]}: Plant ${i} (added Oct ${1 + (i % 28)}), Other ${i}`).join("; ");
const NOTES = {
  spec: "Back: Rotala 'Blood Red', Ludwigia repens (added Oct 31). Mid: Crypts wendtii; Java fern on the trunk. Front: Monte Carlo",
  lines: "Background\nVallisneria spiralis\nRotala rotundifolia\n\nMidground\nCryptocoryne wendtii 'Green'\nAnubias nana petite\n\nForeground\nMonte Carlo\nDwarf sag",
  dupes: "Java fern, java fern, JAVA FERN (on wood), Java Fern ; Anubias, anubias nana, Anubias",
  emoji: "🌿 Back: Rotala; 🍀 Front: Monte Carlo 🌱, 🪴 Pothos",
  empty: ",,, ;; . Rotala,, ,Ludwigia ;; . .,",
  unclosed: "Back: Rotala (red, Ludwigia, Monte Carlo, Java fern",
  sp: "Ludwigia sp. 'Red', Hygrophila sp. 'Araguaia', Bucephalandra sp. Kedagang, Rotala sp. Vietnam H'ra",
  numbered: "1. Rotala 2. Ludwigia 3. Java fern",
  bgplants: "Background plants: Vallisneria, Rotala. Back wall: Java moss. Front left: Monte Carlo",
  bullets: "• Rotala\n* Ludwigia\n- Java fern\n– Anubias",
  dates: "Rotala added 10/31, Ludwigia planted 31.10.2026, Monte Carlo bought Oct. 31, Java fern (added 2026-10-31)",
  xss: "<img src=x onerror=alert(1)>, Rotala <b>bold</b>, \"quoted\" & co",
  emersed: "Emersed: pothos, Monstera. Back: Rotala, Ludwigia",
  emersed2: "Back: Rotala, Pothos (emersed), Ludwigia",
  onlyWords: "Back:, Mid:, Front: ; Carpet.",
  unknown: "Unknown: red stem by the trunk, Unknown: tiny floater",
  huge: big,
};

(async () => {
  const out = [];
  for (const [key, note] of Object.entries(NOTES)) {
    const h = await boot({ tanks: [rec("T", { id: "t", name: "T", group: "Fish", plants: note })] });
    const w0 = h.writes.length;
    let t0 = Date.now();
    await h.open("T");
    const popupMs = Date.now() - t0;
    const offer = h.$("plreview") ? h.$("plreview").textContent : "(no offer)";
    const line = [`== ${key} (${note.length} chars) popup ${popupMs} ms`, `   offer: ${offer}`];
    if (!h.$("plreview")) { line.push(`   writes: ${h.writes.length - w0}`); out.push(line.join("\n")); continue; }
    t0 = Date.now();
    await h.click(h.$("plreview"));
    const rv = h.q(".plreview");
    line.push(`   review: ${rv ? rv.querySelector(".elabel").textContent : "(none)"} (${Date.now() - t0} ms)`);
    // Use These, then close without Save
    await h.click(h.$("pl_use"));
    line.push(`   toast: ${h.last()}`);
    await h.closeModal();
    // a close that asks "discard?" — answer it if present
    const disc = h.qa("button").find((b) => /Discard|Close Without|Leave/i.test(b.textContent)); if (disc) await h.click(disc);
    line.push(`   writes before any Save (open, review, Use, close): ${h.writes.length - w0} ${J(h.writes.slice(w0))}`);
    line.push(`   plants2 after close: ${J(h.tankRaw("T").plants2)}`);
    // now Use + Save
    await h.open("T"); await h.click(h.$("editbtn")); await h.click(h.$("pl_use"));
    t0 = Date.now(); await h.save();
    line.push(`   save: ${h.last()} (${Date.now() - t0} ms)`);
    const pl = h.tankRaw("T").plants2 || [];
    line.push(`   saved ${pl.length}: ${pl.slice(0, 12).map((p) => `${J(p.name)}[${p.cells.join(",")}|${p.tags.join(",")}]${p.note ? ` note=${J(p.note)}` : ""}`).join("  ")}${pl.length > 12 ? " …" : ""}`);
    line.push(`   note kept: ${h.tankRaw("T").plants === note}`);
    // XSS: anything run?
    await h.open("T");
    line.push(`   html <img in map: ${!!h.q(".plmap img, .plstrip img")}, alerts: ${J(h.w.__xss)}, errors: ${J(h.errs)}`);
    out.push(line.join("\n"));
  }
  fs.writeFileSync(__dirname + "/out/mig.txt", out.join("\n") + "\n");
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
