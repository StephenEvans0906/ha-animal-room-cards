// R11 part C: the Pet Sitter Sheet and a trip, on this build and on 594b96e: dates typed, Away ticked, Save, then Today and
// the animal page during the trip, then the trip ended. Run: REPO=<checkout> TAG=<name> node r11-sitter.js
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { item, seedStore, sleep } = L;
const TAG = process.env.TAG || "new", out = [];
const say = (s) => { out.push(s); console.log(s); };
(async () => {
  const rex = { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", care: { water: 3 }, careSet: { water: "2026-12-20" }, gear: [{ name: "Thermostat", every: 30, last: "2026-12-01" }], updated: 1, v: 1 };
  const log = [item("2026-12-20 · Rex · Fed", { id: "f1", animalId: "rex", type: "feed", date: "2026-12-20", prey: "Small Rat", updated: 1, v: 1 }, "u-f1")];
  const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], log, settings: { pro: true } }), now: Date.parse("2026-12-24T15:00:00") });
  T.R.openSitter(); await sleep(300);
  const d = T.w.document, set = (id, v) => { const e = d.getElementById(id); e.value = v; e.dispatchEvent(new T.w.Event("input", { bubbles: true })); e.dispatchEvent(new T.w.Event("change", { bubbles: true })); };
  say("sheet ids: " + ["st_from", "st_to", "st_away", "stsave", "stclose", "stpdf"].map((i) => `${i}:${d.getElementById(i) ? "yes" : "no"}`).join(" "));
  set("st_from", "2026-12-26"); await sleep(50); set("st_to", "2027-01-01"); await sleep(50); set("st_on", "Stephen"); set("st_op", "555-0100");
  const aw = d.getElementById("st_away"); if (aw) { aw.checked = true; aw.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(200); }
  say("after Away ticked: toast " + JSON.stringify(T.toast()));
  d.getElementById("stsave").click(); await sleep(300);
  say("after Save: toast " + JSON.stringify(T.toast()) + " · sheet still open " + !!d.getElementById("stsave"));
  const s = JSON.parse(JSON.stringify(T.R.db.settings));
  say("settings.sitter: " + JSON.stringify(s.sitter) + " · settings.away: " + JSON.stringify(s.away));
  if (d.getElementById("stclose")) { d.getElementById("stclose").click(); await sleep(100); }
  for (const day of ["2026-12-27", "2026-12-31", "2027-01-02"]) {
    T.setNow(Date.parse(day + "T15:00:00")); T.R.refresh && T.R.refresh(); await sleep(60);
    await T.tab("today"); say(`Today ${day}: ` + T.text("#app").replace(/AnimalsToday.*$/, "").slice(0, 260));
    await T.openAnimal("rex"); say(`  Rex page ${day}: ` + (T.$$("#app .trow").map((r) => r.textContent.replace(/\s+/g, " ").trim()).join(" | ")).slice(0, 300));
  }
  say("errors: " + JSON.stringify(T.errors).slice(0, 300));
  const OUT = path.join(__dirname, "..", "..", "out"); fs.writeFileSync(path.join(OUT, `r11-sitter-${TAG}.txt`), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
