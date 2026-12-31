// E8 (keepers): a blind keeper and a low-vision keeper each do a week of real tasks in each app. Both go only by what they get:
// the blind keeper by the accessibility tree (role + accessible name, sr.js; no CSS selectors anywhere), the low-vision keeper
// by the same controls with text at 200% (the cascade's text zoom) and checks on every screen they reach: text contrast
// under 4.5:1 (3:1 large), words cut off by nowrap + ellipsis at 200% (estimated: 0.55 em a letter, no layout), text under
// 12px at 100%, and focus they can't see (a control whose focus ring the cascade removes). Each place they get stuck is listed:
// a control they can't find by its name, two controls with the same name, a result never announced, focus lost after an action.
//   REPO=<checkout> node keepers.js [blind|lowvision] [siphon|corkbark|leaflitter]
const fs = require("fs"), path = require("path");
const { BOOT, tick } = require("./boot"); const { SR } = require("./sr"); const A = require("./a11ylib"); const C = require("./color"); const { cascadeFor } = require("./csfor");
const OUT = path.resolve(__dirname, "../out");
const DAY = 864e5;
const T = (r, n, o) => ({ op: "tap", r, n, o: o || {} }), Y = (r, n, v) => ({ op: "type", r, n, v }), H = (re) => ({ op: "hear", re }), ADV = { op: "adv" }, READ = { op: "read" }, ESC = { op: "esc" }, BACK = { op: "back" };
const WEEK = {
  siphon: [
    ["Sun: what's due, then feed Black Rose", [T("tab", /^Today/), READ, T("button", /^Log: Feed Micro Pellets, Black Rose/), T("button", /^Tap Again To Log: Feed Micro/), H(/Logged/)]],
    ["Mon: 50% water change on Murder Bowl", [ADV, T("button", /^Log Something$/), T("radio", /^Murder Bowl/), T("button", /^Water Change$/), Y(/textbox|spinbutton/, /^Percent Changed/, "50"), T("button", /^Log$/), H(/Logged|Water Change/)]],
    ["Tue: nitrate test on Black Rose", [ADV, T("button", /^Black Rose/), T("button", /^Test$/), READ, Y(/textbox|spinbutton/, /Nitrate/, "10"), T("button", /^(Log|Save)( Test)?$/), H(/Logged|Saved|Test/), BACK]],
    ["Wed: add a shrimp tank", [ADV, T("button", /^Add A Tank$/), Y("textbox", /^Name/, "Shrimp Cube"), READ, T("button", /^(Save|Add Tank)\b/), H(/Added/)]],
    ["Thu: log a sale of 10 shrimp", [ADV, T("tab", /^Money/), T("button", /Sale/), READ, Y(/textbox|combobox/, /^What/, "Cherry Shrimp"), Y(/textbox|spinbutton/, /^How Many/, "10"), Y(/textbox|spinbutton/, /Price|Amount|Total/, "25"), T("button", /^(Save|Log Sale|Log)\b/), H(/Logged|Sale|Saved/)]],
    ["Fri: delete a wrong entry", [ADV, T("tab", /^Log$/), T("button", /^Delete /), T("button", /^Tap Again To Delete/), H(/Deleted/)]],
    ["Sat: check the backup", [ADV, T("tab", /^More/), T("button", /^Backup & Restore/), READ, T("button", /^(Back|Close)\b/)]],
  ],
  corkbark: [
    ["Thu: feed Mango from Today", [T("button", /^Today/), READ, T("button", /^Fed: Sample: Mango$/), T("menuitem", /^Fed$/), H(/Logged/)]],
    ["Fri: spot clean done", [ADV, T("button", /^Today/), READ, T("button", /^Done$/, { want: "Spot Clean for Mango" }), H(/Logged/)]],
    ["Sat: weigh Noodle", [ADV, T("button", /^Sample: Noodle/), T("button", /^Weigh/), READ, Y(/textbox|spinbutton/, /Weight|Grams|\(g\)/, "402"), T("button", /^Save$/), H(/Logged|Saved/), T("button", /^Back$/)]],
    ["Sun: add a new animal", [ADV, T("button", /^Add Animal$/), Y("textbox", /^Name$/, "Pickle"), Y("textbox", /^Species/, "Corn Snake"), READ, T("button", /^Add Animal$/), H(/Added/)]],
    ["Mon: log a sale", [ADV, T("button", /^Money$/), T("button", /^Sale$/), READ, Y(/textbox|combobox/, /^What/, "Hatchling"), Y(/textbox|spinbutton/, /Price|Amount|Total|\$/, "60"), T("button", /^Save$/), H(/Logged|Sale|Saved/)]],
    ["Tue: delete a wrong entry", [ADV, T("button", /^Log$/), READ, T("button", /^Delete Entry$/), T("button", /^Tap Again/), H(/Deleted/)]],
    ["Wed: check reminders in Settings", [ADV, T("button", /^More$/), T("button", /^Settings/), READ, T("button", /^(Back|Close)\b/)]],
  ],
  leaflitter: [
    ["Thu: the Today round", [T("button", /^Today/), READ, T("button", /^Looks Fine: Dairy Cow/), H(/Looks Fine/)]],
    ["Fri: mist and feed Dairy Cow", [ADV, T("button", /^Dairy Cow/), T("button", /^Misted \+ Fed$/), READ, T("menuitem", /./), H(/Logged|Misted/), T("button", /^Back$/)]],
    ["Sat: count Powder Orange", [ADV, T("button", /^Log Something$/), T("radio", /^Powder Orange/), T("button", /^Count$/), READ, Y(/textbox|spinbutton/, /Count|How Many|Number/, "30"), T("button", /^(Save|Log)\b/), H(/Logged|Count|Saved/)]],
    ["Sun: add a colony", [ADV, T("button", /^Add A Colony$/), Y(/textbox|combobox/, /^Species/, "Zebra"), READ, T("button", /^(Add|Save)\b/), H(/Added/)]],
    ["Mon: log a sale", [ADV, T("button", /^Money$/), T("button", /Sale/), READ, Y(/textbox|combobox/, /Colony|What|Species/, "Dairy Cow"), Y(/textbox|spinbutton/, /How Many|Count/, "10"), Y(/textbox|spinbutton/, /Price|Amount|Total|\$/, "30"), T("button", /^(Save|Log)\b/), { op: "again", re: /Tap Save again/i, r: "button", n: /^(Save|Log)\b/ }, H(/Logged|Sold|Sale|Saved/)]],
    ["Tue: delete a wrong entry", [ADV, T("button", /^Log$/), T("button", /^Delete /), T("button", /^Tap Again To Delete/), H(/Deleted/)]],
    ["Wed: turn on Maintenance Days", [ADV, T("button", /^More$/), T("button", /^Maintenance Days/), READ, T("button", /^(Back|Close|Cancel|Done)\b/)]],
  ],
};
// the low-vision checks on one screen
function lvChecks(h, sr, out, where) {
  const cs = cascadeFor(h, { zoom: 2 }), cs1 = cascadeFor(h); const doc = h.w.document; const mods = A.modals(doc, cs); const top = mods[mods.length - 1];
  for (const e of A.walk(doc)) {
    if (/^(STYLE|SCRIPT|HEAD|svg|path|OPTION)$/.test(e.tagName) || e.closest("svg")) continue;
    if (top && !A.within(e, top) && !e.closest(".k-nav, #toast, .k-toast")) continue;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    if (!own || !/[\p{L}\p{N}]/u.test(own) || !cs.shown(e) || /\b(vh|k-vh)\b/.test(String(e.className)) || e.closest(".vh, .k-vh, #toast.hidden, .k-toast.hidden")) continue;
    const r = C.textContrast(e, cs1); if (!r.image && !r.unknown && r.ratio + 1e-9 < r.need && !e.closest("[disabled]")) out.add(`contrast ${r.ratio.toFixed(2)}:1 "${own.slice(0, 40)}" (${r.fg} on ${r.bg}) ← ${where}`);
    const f1 = cs1.fontSize(e); if (f1 < 12) out.add(`tiny text ${f1.toFixed(1)}px at 100% "${own.slice(0, 40)}" <${A.describe(e)}> ← ${where}`);
    // cut off: an element (or its parent) that doesn't wrap and ends in an ellipsis, with more text than its width holds at 200%
    for (const x of [e, cs.parentOf(e)]) { if (!x || x.nodeType !== 1) continue; if (cs.value(x, "text-overflow") === "ellipsis" && /nowrap/.test(cs.value(x, "white-space") || "")) { const w = cs.contentWidth(x); const need = A.vtext(x, cs).length * 0.55 * cs.fontSize(x); if (w && need > w * 1.02) out.add(`cut off at 200%: "${A.vtext(x, cs).slice(0, 50)}" needs ~${Math.round(need)}px, has ~${Math.round(w)}px <${A.describe(x)}> ← ${where}`); break; } }
  }
}
async function day(app, who, h, sr, name, ops, R) {
  sr.task = name; const hb = sr.heard.length; const stuck = []; const notes = [];
  for (const o of ops) {
    if (o.op === "adv") { h.w.__advance(DAY); continue; }
    if (o.op === "read") { const its = sr.items(); const ctl = its.filter((x) => A.CONTROL.has(x.role)); const unnamed = ctl.filter((x) => !x.name); const fields = ctl.filter((x) => /textbox|combobox|spinbutton|searchbox/.test(x.role)); if (unnamed.length) stuck.push(`${unnamed.length} unnamed control(s) here: ${unnamed.map((x) => x.role + " " + A.describe(x.e)).slice(0, 4).join(", ")}`); notes.push(`reads: ${its.filter((x) => x.role === "heading").map((x) => x.name).slice(0, 8).join(" / ")}${fields.length ? ` · fields: ${fields.map((x) => x.name || "(no name)").join(", ")}` : ""}`); if (who === "lowvision") lvChecks(h, sr, R.lv, `${app} ${name}`); continue; }
    if (o.op === "hear") { const got = sr.heard.slice(hb); const ok = got.filter((x) => o.re.test(x.text)); if (!ok.length) stuck.push(`never heard a result matching ${o.re} (heard: ${got.map((x) => `"${x.text.slice(0, 60)}"`).join(", ") || "nothing"})`); else if (ok.every((x) => x.outside)) stuck.push(`the result "${ok[0].text.slice(0, 60)}" came from outside the open dialog (${ok[0].modal}): may not be read`); continue; }
    if (o.op === "again") { if (sr.heard.slice(hb).some((x) => o.re.test(x.text))) { notes.push(`asked to confirm ("${sr.heard.slice(hb).find((x) => o.re.test(x.text)).text.slice(0, 70)}"): taps Save again`); await sr.act(o.r, o.n); } continue; }
    if (o.op === "esc") { await sr.escape(); continue; }
    if (o.op === "back") { await sr.back(); continue; }
    // ambiguity: several controls with the wanted name
    const its = sr.items().filter((x) => (o.r instanceof RegExp ? o.r.test(x.role) : x.role === o.r) && o.n.test(x.name));
    if (o.op === "tap" && its.length > 1 && o.o.want) notes.push(`${its.length} controls are named "${its[0].name}": the keeper can't tell which is ${o.o.want} without reading around it`);
    let r = o.op === "tap" ? await sr.act(o.r, o.n, o.o) : await sr.type(o.r, o.n, o.v);
    if (!r) { const s = sr.stuck[sr.stuck.length - 1]; stuck.push(`STUCK: no ${o.r} named like ${o.n}${s ? `; reachable here: ${s.near.slice(0, 18).join(" | ")}` : ""}`); break; }
    if (o.op === "tap") { const f = await sr.settle(500); if (f.lost) stuck.push(`focus lost after "${o.n.source}" (reader starts over from the top)`); }
    if (who === "lowvision") lvChecks(h, sr, R.lv, `${app} ${name}`);
  }
  return { stuck, notes };
}
(async () => {
  const who = process.argv[2] || "blind"; const apps = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(WEEK);
  const lines = [`== ${who} keeper: a week in each app, by accessible names only${who === "lowvision" ? ", text at 200%" : ""}`]; const R = { lv: new Set() }; let nstuck = 0;
  for (const app of apps) {
    lines.push(`\n######## ${app}`);
    for (const [name, ops] of WEEK[app]) {
      // each day starts from the app as left the day before, in one boot (a real week): days advance the clock
      if (!R.h || R.h.app !== app) { if (R.h) R.h.w.close(); R.h = await BOOT[app](); R.h.app = app; R.sr = new SR(R.h, { zoom: who === "lowvision" ? 2 : 1, who }); }
      // start each day on the first tab, as opening the app does
      const home = R.sr.items().find((x) => /tab|button/.test(x.role) && /^(Tanks|Animals|Colonies)$/.test(x.name)); if (home) { home.e.click(); await tick(200); }
      for (let i = 0; i < 3 && A.modals(R.h.w.document, cascadeFor(R.h)).length; i++) await R.sr.escape();
      const res = await day(app, who, R.h, R.sr, name, ops, R);
      lines.push(`\n-- ${name}`); for (const n of res.notes) lines.push(`   ${n}`); for (const s of res.stuck) lines.push(`   ✗ ${s}`); if (!res.stuck.length) lines.push("   ✓ done, nothing in the way");
      nstuck += res.stuck.length;
    }
  }
  if (R.h) R.h.w.close();
  if (who === "lowvision") { lines.push("\n== what the low-vision keeper met on the screens they reached"); for (const x of [...R.lv].sort()) lines.push("   " + x); }
  lines.push(`\n${nstuck} place(s) where the ${who} keeper got stuck or got no answer`);
  fs.writeFileSync(path.join(OUT, `keeper-${who}${apps.length < 3 ? "-" + apps.join("-") : ""}.txt`), lines.join("\n") + "\n"); console.log(lines.join("\n").slice(0, 6000)); process.exit(0);
})();
