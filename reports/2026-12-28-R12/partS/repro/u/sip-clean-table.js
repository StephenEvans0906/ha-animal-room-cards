// R8 part U (3): which old shapes Siphon's sync cleaner (app/www/store.js cleanItem → cleanRecord, called by sync.js for
// every record it reads from Home Assistant) drops or skips, next to what the Fish Room card reads from the same value
// (the card's own model: cleanTank / cleanLog with ARC.oldDate / oldNum / oldDays). One line per value.
// Run: REPO=<checkout> node sip-clean-table.js   (output OUT/out/sip-clean-table.txt)
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r12wS");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const S = require(path.join(REPO, "app/www/store.js"));
const J = JSON.stringify;
const out = []; const say = (s) => { out.push(s); console.log(s); };
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window; w.ARC_DEVICE_DATES = true;
const RD = w.Date, t0 = RD.now(), fixed = new RD("2026-12-22T12:00:00").getTime();
w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8"));
// the card's own schedule reader (cards/animal-room-cards.js, lines OLD_NUM .. oldDays), as sched-text.js runs it
{ const lines = fs.readFileSync(path.join(REPO, "cards/animal-room-cards.js"), "utf8").split("\n"), a0 = lines.findIndex((l) => l.startsWith("const OLD_NUM")), a1 = lines.findIndex((l, i) => i > a0 && l.startsWith("// a number with a unit"));
  w.eval(lines.slice(a0, a1).join("\n") + "\n;window.__oldDays = oldDays;"); }
const base = { id: "pl", name: "Planted", group: "Fish", wcDays: 7, started: "2026-01-01", livestock: [{ name: "Neons", count: 10 }], equipmentList: [] };
const TANK = [
  ["gear every", (v) => ({ equipmentList: [{ name: "Sponge", kind: "sponge", every: v, last: "2026-12-01" }] }), ["2 weeks", "monthly", "every 10 days", "10", "30 days"], (d) => d.equipmentList[0] && d.equipmentList[0].every],
  ["gear last", (v) => ({ equipmentList: [{ name: "Sponge", kind: "sponge", every: 14, last: v }] }), ["12/01/2026", "Dec 1, 2026", "2026-12-01T09:00:00", "2026/12/01"], (d) => d.equipmentList[0] && d.equipmentList[0].last],
  ["Water Change Every", (v) => ({ wcDays: v }), ["every 7 days", "weekly", "7", "2 weeks"], (d) => d.wcDays],
  ["Feed Every", (v) => ({ feedDays: v }), ["daily", "2 days", "1"], (d) => d.feedDays],
  ["Started", (v) => ({ started: v }), [2025, "2025", "12/26/2025"], (d) => d.started],
];
const LOG = [
  ["log date", (v) => ({ id: "x", type: "wc", tankId: "pl", date: v, pct: 30 }), ["12/19/2026", "Dec 19, 2026", "2026-12-19T09:00:00", "2026-12-19"], (d) => d.date],
  ["log pct", (v) => ({ id: "x", type: "wc", tankId: "pl", date: "2026-12-19", pct: v }), ["30%", "30", "about 30"], (d) => d.pct],
  ["sale price", (v) => ({ id: "x", type: "sale", tankId: "pl", date: "2026-12-19", what: "Neons", count: 2, price: v }), ["$12.50", "12.50", "1,250.00", "12.5 each"], (d) => d.price],
  ["log count", (v) => ({ id: "x", type: "added", tankId: "pl", date: "2026-12-19", what: "Neons", count: v }), ["5 fish", "5", "about 5"], (d) => d.count],
];
const sy = (list, d) => { const r = S.cleanItem(list, { uid: "u", summary: "x", status: "needs_action", description: J(d) }); return r.bad ? { bad: r.bad } : { d: JSON.parse(r.description) }; };
say("value | stored on Home Assistant | after the phone's sync reads it (store.js cleanItem) | what ARC.oldDate / oldNum / oldDays read it as (the card)");
for (const [label, mk, vals, get] of TANK) for (const v of vals) {
  const d = { ...base, ...mk(v) }, r = sy("tanks", d);
  const cr = /date|last|Started/i.test(label) ? w.ARC.oldDate(String(v)) : /Every/.test(label) || label === "gear every" ? w.__oldDays(v) : w.ARC.oldNum(v);
  say(`${label} | ${J(v)} | ${r.bad ? "record left alone: " + r.bad : J(get(r.d))} | ${J(cr)}`);
}
for (const [label, mk, vals, get] of LOG) for (const v of vals) {
  const d = mk(v), r = sy("log", d);
  const cr = label === "log date" ? w.ARC.oldDate(String(v)) : w.ARC.oldNum(v);
  say(`${label} | ${J(v)} | ${r.bad ? "entry left alone: " + r.bad : J(get(r.d))} | ${J(cr)}`);
}
fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "..", "out", "sip-clean-table.txt"), out.join("\n") + "\n");
