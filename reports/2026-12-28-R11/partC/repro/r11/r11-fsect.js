// R11 part C (new look): Add / Edit Animal's collapsible sections (Basics, Feeding, More Details). A refusal names a box
// that sits in a closed section: is the section opened, and does the box get focus?
// Run: REPO=<checkout> TAG=<name> node r11-fsect.js   (output OUT/out/r11-fsect-<TAG>.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js"); const { item, seedStore, sherr } = L;
const TAG = process.env.TAG || "new", out = []; const say = (s) => { out.push(s); console.log(s); };
(async () => {
  const rex = { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 };
  const cases = [["Feeds Every 'abc' with Feeding collapsed", "a_feed", "abc", "feeding"], ["Feeds Every 'abc' (sections as they open)", "a_feed", "abc", null], ["gear Every 'abc' (More Details closed)", "a_gevery0", "abc", null], ["Paid '-5' (More Details closed)", "a_paid", "-5", null], ["Quarantine Days 'x'", "a_qdays", "x", null], ["name blank with Basics collapsed", "a_name", "", "basics"]];
  for (const [label, id, v, closeFirst] of cases) {
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], settings: { pro: true } }) });
    await T.openAnimal("rex"); await T.click('[data-act="editanimal"][data-id="rex"]', 80);
    const secs = T.$$("#sheethost details").map((d) => `${((d.querySelector("summary") || {}).textContent || "?").trim()}:${d.open ? "open" : "closed"}`);
    if (closeFirst) { const d = T.$(`#sheethost details[data-ksec="${closeFirst}"]`); if (d) d.open = false; }
    const el = T.w.document.getElementById(id);
    if (!el) { say(`${label}: no box ${id}`); continue; }
    if (id === "a_gevery0") T.fill("a_gear0", "Thermostat");
    T.fill(id, v); await T.click('#sheethost [data-act="save"]', 80);
    const det = el.closest("details");
    say(`${label}: sections ${secs.join(", ") || "none"} · error "${sherr(T)}" · the box's section ${det ? (det.open ? "open" : "CLOSED") : "(none)"} · focus on the box ${T.w.document.activeElement === el}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.writeFileSync(path.join(OUT, `r11-fsect-${TAG}.txt`), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
