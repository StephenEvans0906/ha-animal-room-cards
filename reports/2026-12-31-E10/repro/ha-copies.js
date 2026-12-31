// E10: the Home Assistant voice / chat scripts' JavaScript copies (what the phone runs for "fish_log",
// "fish_tank_update", Corkbark's reptile update and Leaflitter's isopod_add / isopod_log) given hostile names: newlines,
// tabs, NUL and other control characters, 5,000 characters, markup, "__proto__". Pure functions (node), no app.
// REPO=<checkout> node ha-copies.js
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/e10w";
const H = require("./hostile.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const FL = require(path.join(REPO, "app/www/fishlogic.js"));
const RL = require(path.join(REPO, "app/www/reptilelogic.js"));
const show = (s) => { const t = JSON.stringify(String(s)); return t.length > 70 ? `${t.slice(0, 60)}…(${String(s).length} chars)` : t; };
const NAMES = { newline: "Reef\nTank", tab: "Reef\tTank", NUL: "Reef\u0000Tank", "bell + escape": "Reef\u0007\u001bTank", CR: "Reef\rTank", "5,000 characters": H.LONG(5000), markup: H.XSS[0], "__proto__": "__proto__", "only spaces + NBSP": "  \u00A0 ", "line separator U+2028": "Reef\u2028Tank" };
// Siphon
{
  for (const [k, nm] of Object.entries(NAMES)) {
    const lists = { tanks: [], log: [], supplies: [], deleted: [] };
    const r = FL.fishTankUpdate(lists, { add: true, tank: nm, changes: { group: "Fish" } }, { now: 1798700000000 });
    const add = (r.ops || []).find((o) => o.op === "add" && o.list === "tanks");
    say(`Siphon fish_tank_update add tank (${k}): ${r.result.ok ? `added as ${show(add ? add.summary : "?")}` : `refused: ${r.result.error}`}`);
  }
  const lists = { tanks: [{ uid: "u1", summary: "Reef", status: "needs_action", description: JSON.stringify({ id: "t1", name: "Reef", livestock: [], updated: 1, v: 1 }) }], log: [], supplies: [], deleted: [] };
  for (const [k, nm] of Object.entries(NAMES)) {
    const r = FL.fishLog(lists, { tank: "Reef", type: "added", what: nm, count: 2 }, { now: 1798700000000 });
    const e = (r.ops || []).find((o) => o.op === "add" && o.list === "log"); const d = e ? JSON.parse(e.description) : {};
    say(`Siphon fish_log Added, what (${k}): ${r.result.ok ? `saved what ${show(d.what)}, summary ${show(e.summary)}` : `refused: ${r.result.error}`}`);
  }
}
// Corkbark (the reptile update script's copy: add an animal)
{
  for (const [k, nm] of Object.entries(NAMES)) {
    const lists = { "todo.reptiles": [], "todo.reptile_freezer": [], "todo.reptile_log": [] };
    const r = RL.update(lists, { animal: nm, add: true, changes: {} }, 1798700000000);
    const add = (r.adds || [])[0]; const d = add ? JSON.parse(add.description) : {};
    say(`Corkbark update add animal (${k}): ${r.result.ok ? `added as ${show(add.item)} id ${show(d.id)}` : `refused: ${r.result.error}`}`);
  }
}
fs.writeFileSync(path.join(__dirname, "../out/ha-copies.txt"), out.join("\n") + "\n");
