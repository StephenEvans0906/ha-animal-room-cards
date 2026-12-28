// R9 part U (3), two readers: a Corkbark gear piece whose Replace Every is stored as text that both pages read since R7
// ("2 weeks" = every 14, "monthly" = 30, "6 months" = 180, "10-14" = 10 in Corkbark), and whose Last is in an older shape,
// as Home Assistant's chat or an older card wrote it. The page reads the text; does Edit Animal (Corkbark) and the card's
// Edit popup take it back when only the NAME is changed? (R9 blocker rule: a rename changes only the name.)
//   REPO=<main> node cork-gear-text.js     (output OUT/out/cork-gear-text.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js");
const rig = require("./card-rig.js");
const { J, P, sleep } = C;
const OUT = path.resolve(__dirname, "..");
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const GEAR = [{ name: "Screen Clean", every: "2 weeks", last: "12/01/2026" }, { name: "Heat Mat", kind: "heat", every: "monthly", last: "Dec 5, 2026", note: "Herpstat" }, { name: "UVB", kind: "uvb", every: "6 months", last: "Jun 1, 2026" }];
const GEAR2 = [{ name: "Water Bowl", every: "10-14", last: "2026-12-10" }, { name: "Hide", every: "every 3 weeks", last: "2026-12-01" }, { name: "Mister", every: " 30 ", last: "2026-12-01" }];
const store = (gear) => ({ "reptileroom/animals.json": J([{ uid: "u-gus", summary: "Gus", status: "needs_action", description: J({ id: "gus", name: "Gus", species: "Leopard Gecko", feedDays: 7, gear, updated: 1, v: 1 }) }]), "reptileroom/log.json": "[]", "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" });
const GUS = (st) => P(P(st["reptileroom/animals.json"])[0].description);
const NOW = Date.parse("2026-12-21T12:00:00");
const diffG = (b, a) => { const r = []; for (let i = 0; i < Math.max(b.length, (a || []).length); i++) { const x = b[i] || {}, y = (a || [])[i] || {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (J(x[k]) !== J(y[k])) r.push(`${k} ${J(x[k])} -> ${J(y[k])}`); } return r.join(", ") || "nothing"; };
(async () => {
  say(`# Corkbark gear Every as text: page vs Edit; ${C.REPO}`);
  for (const gear of [GEAR, GEAR2]) {
    const h0 = await C.boot(C.REPO, store(gear), NOW); await h0.openAnimal("Gus");
    const rows = h0.$$(".trow").filter((r) => r.querySelector('[data-act="gearrep"]')).map((r) => `${sq(r.querySelector(".tn").textContent)}: ${sq((r.querySelector(".tdue") || {}).textContent)} · ${sq((r.querySelector(".tx") || {}).textContent)}`);
    say(`\nstored gear ${J(gear)}\nCorkbark page: ${J(rows)}`);
    await h0.click('[data-act="editanimal"]', 80); say(`Corkbark Edit Animal's Replace Every boxes show: ${J([0, 1, 2].map((i) => h0.$(`#a_gevery${i}`).value))}`);
    await h0.click('#sheethost [data-act="save"]', 120); say(`Corkbark no-change Save: ${J(h0.toast())} · gear changed: ${diffG(gear, GUS(C.keepStore(h0)).gear)}`);
    for (let i = 0; i < 3; i++) {
      const h = await C.boot(C.REPO, store(gear), NOW); await h.openAnimal("Gus"); await h.click('[data-act="editanimal"]', 80);
      h.fill(`a_gear${i}`, gear[i].name + " 2"); await h.click('#sheethost [data-act="save"]', 150);
      const err = sq((h.$("#sheethost .err, #sheethost .sheeterr, #sheethost [role=alert]") || {}).textContent);
      say(`Corkbark: rename ${J(gear[i].name)} → ${J(gear[i].name + " 2")} only: toast ${J(h.toast())}${err ? ` · sheet ${J(err)}` : ""} · gear changed: ${diffG(gear, GUS(C.keepStore(h)).gear)}`);
    }
    const seed = () => ({ "todo.reptiles": [{ uid: "a1", summary: "Gus", description: { id: "gus", name: "Gus", species: "Leopard Gecko", feedDays: 7, gear } }] });
    for (const cfg of [{}, { use_logic: true }]) {
      const r0 = rig.make(seed(), { config: cfg }); await r0.ready();
      const a = r0.card._model().animals.find((x) => x.name === "Gus"); const div = r0.w.document.createElement("div"); div.innerHTML = r0.card._careHtml(a);
      if (!cfg.use_logic) say(`card page: ${J([...div.querySelectorAll(".kv.care")].map((k) => sq(k.textContent)))}`);
      await r0.click("[data-open='a1']"); await r0.click("#editbtn");
      if (!cfg.use_logic) say(`card Edit's Every / Last boxes: ${J([0, 1, 2].map((i) => [r0.$(`ed_gevery_${i}`).value, r0.$(`ed_glast_${i}`).value]))}`);
      let t0 = r0.toasts.length; await r0.click("#edsave", 120); say(`card (${cfg.use_logic ? "script copy" : "stand-in"}) no-change Save: ${J(r0.toasts.slice(t0).map((x) => x.message).join(" | ") || "(no toast)")} · gear changed: ${diffG(gear, r0.animal("Gus").gear)}`);
      for (let i = 0; i < 3; i++) {
        const r = rig.make(seed(), { config: cfg }); await r.ready(); await r.click("[data-open='a1']"); await r.click("#editbtn");
        r.set(`ed_gname_${i}`, gear[i].name + " 2"); t0 = r.toasts.length; await r.click("#edsave", 120);
        say(`card (${cfg.use_logic ? "script copy" : "stand-in"}): rename ${J(gear[i].name)} only: ${J(r.toasts.slice(t0).map((x) => x.message).join(" | "))} · gear changed: ${diffG(gear, r.animal("Gus").gear)}`);
      }
    }
  }
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out", "cork-gear-text.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
