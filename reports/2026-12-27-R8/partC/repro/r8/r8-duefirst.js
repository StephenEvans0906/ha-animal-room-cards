// R8 part C: copy of R7 part C r7-duefirst.js with the checks updated to the R7 wording (AGENTS.md rule 10: "Due In 1d",
// "Never Logged"), plus: Maintenance Days on (Mon + Thu), a UVB bulb due after the trip, and the Today rows' wording.
// R7 part C (3): the new "Due First" schedule rows in Corkbark (animal page Care Schedule, Gear, UVB & Heat Bulbs) and the
// Reptiles card (animal popup Care block). For each row prints: big line (text + class), small line, buttons, and checks the
// spec: big line = Due In / Due Today / Overdue colored by urgency (late red, due today or within 3 days amber); small line =
// what was last done + the schedule; no schedule = last done leads.
// Run: REPO=<checkout> node r7-duefirst.js   (output out/r7-duefirst.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
const J = JSON.stringify;
(async () => {
  // ---------------- Corkbark: today = Dec 24, 2026 ----------------
  const care = { mist: 3, water: 7, spot: 30, soak: 2, dust: 7, substrate: 8, own_drip: 5 };
  const duo = item("Duo", { id: "duo", name: "Duo", species: "Leopard Gecko", group: "lizard", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", care, careSet: { spot: "2026-12-24" }, careOwn: [{ k: "own_drip", name: "Check Drip", every: 5 }],
    gear: [{ name: "Thermostat", every: 180, last: "2026-06-01" }, { name: "Mister Filter", every: 90 }, { name: "Cork Hide", last: "2026-11-01" }],
    bulbs: [{ id: "b1", kind: "uvb", type: "t5", strength: "6%", installed: "2026-01-10" }, { id: "b2", kind: "heat", name: "Basking Bulb", installed: "2026-11-01" }, { id: "b3", kind: "uvb", type: "t8", installed: "2025-11-01" }], updated: 1, v: 1 }, "u-duo");
  const ce = (k, date, n) => item(`${date} · Duo · Care`, { id: "c" + n, animalId: "duo", type: "care", care: k, what: k, date, sortKey: sk(date, n), ts: n, updated: 1, v: 1 }, "u-c" + n);
  const log = [ce("mist", "2026-12-22", 1), ce("water", "2026-12-12", 2), ce("soak", "2026-12-22", 3), ce("dust", "2026-12-20", 4), ce("substrate", "2026-12-20", 5)];
  const T = await L.boot({ store: seedStore({ animals: [duo], log, settings: { pro: true } }) });
  await T.openAnimal("duo"); await sleep(100);
  say("== Corkbark (today Dec 24, 2026): animal page → Overview");
  const secOf = (row) => { let n = row.previousElementSibling; while (n && !n.classList.contains("sect")) n = n.previousElementSibling; return n ? sq(n.textContent) : "?"; };
  const out = [];
  T.$$("#app .trow").forEach((r) => {
    const tt = r.querySelector(".tt"); if (!tt) return;
    const kids = [...tt.children].map((x) => ({ cls: x.className, t: sq(x.textContent) }));
    const btns = [...r.querySelectorAll(".tdo button")].map((b) => sq(b.textContent));
    out.push({ sect: secOf(r), kids, btns });
    say(`   [${secOf(r)}] ${kids.map((k) => `<${k.cls}> "${k.t}"`).join("  ")}  buttons: ${btns.join(" | ")}`);
  });
  // ---------------- the card: today = Dec 21, 2026 ----------------
  const seed = { "todo.reptiles": [{ uid: "a1", summary: "Duo", description: { id: "duo", name: "Duo", species: "Leopard Gecko", feedDays: 7, acquired: "2025-01-01", care: { mist: 3, water: 7, spot: 30, soak: 2, dust: 7, substrate: 8 }, careSet: { spot: "2026-12-21" },
    gear: [{ name: "Thermostat", kind: "other", every: 180, last: "2026-06-01" }, { name: "Mister Filter", kind: "other", every: 90 }, { name: "Cork Hide", kind: "other", last: "2026-11-01" }] } }],
    "todo.reptile_log": [["mist", "2026-12-19"], ["water", "2026-12-09"], ["soak", "2026-12-19"], ["dust", "2026-12-17"], ["substrate", "2026-12-17"]].map(([k, d], i) => ({ uid: "l" + i, summary: `${d} · Duo · Care`, description: { id: "l" + i, animalId: "duo", type: "care", care: k, what: k, date: d, sortKey: Date.parse(d + "T12:00:00-07:00") + i, ts: i } })) };
  const h = CR.make(seed); await h.ready();
  await h.click("[data-open='a1']");
  say("\n== Reptiles card (today Dec 21, 2026): Duo popup → Care");
  const cout = [];
  h.qa(".modal .kv.care").forEach((r) => {
    const name = sq(r.firstElementChild.textContent), right = r.children[1];
    const kids = [...right.children].map((x) => ({ tag: x.tagName, cls: x.className, t: sq(x.textContent) }));
    cout.push({ name, kids });
    say(`   ${name}: ${kids.map((k) => `<${k.tag.toLowerCase()}.${k.cls.replace(/ /g, ".")}> "${k.t}"`).join("  ")}`);
  });
  // ---------------- checks ----------------
  say("\n== Checks against the spec");
  const chk = (ok, s) => say(`${ok ? "ok  " : "FAIL"} ${s}`);
  const C = (n) => out.find((x) => x.kids[0] && x.kids[0].t.includes(n));
  const cases = [["Misting", /^Due In 1d$/, /warn/], ["Fresh Water", /Overdue|Late/, /late/], ["Spot Clean", /^Due In 30d$/, /^tdue\s*$/], ["Soak", /^Due Today$/, /warn/], ["Calcium", /^Due In 3d$/, /warn/], ["Substrate", /^Due In 4d$/, /^tdue\s*$/], ["Check Drip", /^Due Today$/, /warn/]];
  for (const [n, re, cre] of cases) { const r = C(n); const d = r && r.kids[1]; chk(!!d && re.test(d.t) && cre.test(d.cls), `Corkbark ${n}: big line "${d && d.t}" class "${d && d.cls}" · small "${r && r.kids[2] && r.kids[2].t}"`); }
  { const r = C("Fresh Water"); chk(r && /^Overdue/.test(r.kids[1].t), `Corkbark overdue wording: "${r && r.kids[1].t}" (spec and the card: "Overdue 5d")`); }
  { const r = C("Mister Filter"); chk(r && r.kids.length >= 2 && /tdue/.test(r.kids[1].cls), `Corkbark gear with a schedule but never logged: ${J(r && r.kids)}`); }
  { const r = C("Cork Hide"); chk(r && r.kids[1] && /tdue/.test(r.kids[1].cls), `Corkbark gear with no schedule leads with its last date as the big line: ${J(r && r.kids)}`); }
  out.filter((x) => /Bulb/.test(x.sect)).forEach((b) => chk(b.kids.some((k) => /tdue/.test(k.cls)), `Corkbark bulb row leads with a due line: ${J(b.kids)}`));
  const K = (n) => cout.find((x) => x.name.includes(n));
  const kcases = [["Misting", /^Due In 1d$/, /warnc/], ["Water Change", /^Overdue 5d$/, /late/], ["Spot Clean", /^Due In 30d$/, /^duebig\s*$/], ["Soak", /^Due Today$/, /warnc/], ["Dusting", /^Due In 3d$/, /warnc/], ["Substrate", /^Due In 4d$/, /^duebig\s*$/]];
  for (const [n, re, cre] of kcases) { const r = K(n); const d = r && r.kids[0]; chk(!!d && re.test(d.t) && cre.test(d.cls), `card ${n}: big line "${d && d.t}" class "${d && d.cls}" · small "${r && r.kids[1] && r.kids[1].t}"`); }
  { const r = K("Mister Filter"); chk(r && /^Never Logged$/.test(r.kids[0].t), `card gear with a schedule but never logged (Never Logged, as Corkbark): ${J(r && r.kids)}`); }
  { const r = K("Cork Hide"); chk(r && /Ago/.test(r.kids[0].t), `card gear with no schedule leads with its last date: ${J(r && r.kids)}`); }
  // ---------------- Corkbark on a Pet Sitter trip (Dec 22 - Dec 28, today Dec 24) ----------------
  const T2 = await L.boot({ store: seedStore({ animals: [duo], log, settings: { pro: true, sitter: { from: "2026-12-22", to: "2026-12-28" } } }) });
  await T2.openAnimal("duo"); await sleep(100);
  say("\n== Corkbark on a Pet Sitter trip (Leave Dec 22, Back Dec 28; today Dec 24): animal page rows");
  T2.$$("#app .trow").forEach((r) => { const tt = r.querySelector(".tt"); if (!tt) return; say(`   [${secOf(r)}] ${[...tt.children].map((x) => `<${x.className}> "${sq(x.textContent)}"`).join("  ")} · row class ${r.className}`); });
  const th = T2.$$("#app .trow").find((r) => /Thermostat/.test(r.textContent)), sp = T2.$$("#app .trow").find((r) => /Fresh Water/.test(r.textContent));
  chk(th && /With The Sitter/.test(th.textContent), `Corkbark on a trip: overdue gear says With The Sitter like care: "${th && sq(th.querySelector(".tt").textContent)}" (care: "${sp && sq(sp.querySelector(".tt").textContent)}")`);
  say(`   Today tab rows: ${J(T2.R.model.todayRows ? T2.R.model.todayRows.map((r) => r.text) : "(n/a)")}`);
  // ---------------- R8: a UVB bulb due after the trip, Today wording, Maintenance Days ----------------
  { const t5 = T2.$$("#app .trow").find((r) => /T5 HO/.test(r.textContent)), mi = T2.$$("#app .trow").find((r) => /Misting/.test(r.textContent));
    chk(t5 && !/With The Sitter/.test(t5.textContent), `Corkbark on a trip (Back Dec 28): a UVB bulb due Jan 10 isn't "With The Sitter": "${t5 && sq(t5.querySelector(".tt").textContent)}" (Misting, due Dec 25 on the trip: "${mi && sq(mi.querySelector(".tt").textContent)}")`); }
  say(`\n== Corkbark Today rows (no trip): ${J(T.R.model.todayRows.map((r) => r.text))}`);
  chk(!T.R.model.todayRows.some((r) => /Days Late|Day Late/.test(r.text)), "Corkbark Today rows use the Due First wording (no \"Days Late\", AGENTS.md rule 10)");
  const T3 = await L.boot({ store: seedStore({ animals: [duo], log, settings: { pro: true, maint: { days: [1, 4], mode: "later" } } }) });
  await T3.openAnimal("duo"); await sleep(100);
  say("\n== Corkbark with Maintenance Days Mon + Thu (Later), today Thu Dec 24: animal page rows");
  T3.$$("#app .trow").forEach((r) => { const tt = r.querySelector(".tt"); if (!tt) return; say(`   [${secOf(r)}] ${[...tt.children].map((x) => `<${x.className}> "${sq(x.textContent)}"`).join("  ")}`); });
  const moved = T3.R.model.byId.duo.careDue.filter((c) => c.moved).concat(T3.R.model.byId.duo.gearList.filter((g) => g.moved));
  say(`   moved onto a Maintenance Day: ${J(moved.map((c) => [c.name, c.due]))}`);
  for (const c of moved) { const r = T3.$$("#app .trow").find((x) => x.querySelector(".tn") && sq(x.querySelector(".tn").textContent) === c.name); chk(r && /\(Maintenance Day\)/.test(r.querySelector(".tdue").textContent), `Corkbark ${c.name} moved to ${c.due}: due line "${r && sq(r.querySelector(".tdue").textContent)}" says (Maintenance Day)`); }
  say(`\nCorkbark errors ${J(T.errors.concat(T2.errors))}`);
  fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "r8-duefirst.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "r8-duefirst.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
