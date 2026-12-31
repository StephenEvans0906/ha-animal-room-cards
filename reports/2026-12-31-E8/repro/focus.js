// E8 (focus): where focus, and so a screen reader's place, is after each action, in all three apps. Every step goes by role and
// accessible name (sr.js). After each step, and again after 0.7 s (the kit's APPKIT.closing() puts focus back up to 600 ms
// later): on a control (which), lost (the page body or a removed element: TalkBack / VoiceOver then start again from the
// top or wherever the cursor falls), or outside the open dialog. Also what was announced (live regions), and whether it was
// announced from outside an open aria-modal dialog.   REPO=<checkout> node focus.js
const fs = require("fs"), path = require("path");
const { BOOT, tick } = require("./boot"); const { SR } = require("./sr");
const OUT = path.resolve(__dirname, "../out");
const T = (r, n, o) => ["tap", r, n, o], Y = (r, n, v) => ["type", r, n, v];
const SC = {
  siphon: {
    "tab change": [T("tab", /^Today/)],
    "filter chip": [T("button", /^Fish 1$/)],
    "view switch": [T("button", /^Photo Cards$/)],
    "open a tank, then its Close": [T("button", /^Black Rose/), T("button", /^(Close|Back)\b/)],
    "open a tank, then Escape": [T("button", /^Black Rose/), ["esc"]],
    "open a tank, then Android Back": [T("button", /^Black Rose/), ["back"]],
    "tank page tab change": [T("button", /^Black Rose/), T(/tab|button/, /^Water$/)],
    "Today ✓ (Log, Tap Again)": [T("tab", /^Today/), T("button", /^Log: Feed Micro/), T("button", /^Tap Again To Log: Feed Micro/)],
    "Today ✓ then Undo": [T("tab", /^Today/), T("button", /^Log: Feed Micro/), T("button", /^Tap Again To Log: Feed Micro/), T("button", /^Undo$/)],
    "Today: Log All (tap twice)": [T("tab", /^Today/), T("button", /^Log All: Water Change/), T("button", /^Tap Again To Log All/)],
    "+ Log sheet, then its Close": [T("button", /^Log Something$/), T("button", /^(Close|Cancel)$/)],
    "+ Log sheet, then Escape": [T("button", /^Log Something$/), ["esc"]],
    "Log: delete (tap twice; no Undo on a delete)": [T("tab", /^Log/), T("button", /^Delete Sun, Dec 20/), T("button", /Tap Again|^Delete Sun, Dec 20/), ["settle"]],
    "Log: Edit, then Cancel": [T("tab", /^Log/), T("button", /^Edit Sun, Dec 20/), T("button", /^Cancel$/)],
    "Log: Edit, then Save": [T("tab", /^Log/), T("button", /^Edit Sun, Dec 20/), T("button", /^Save/)],
    "Add A Tank: Save empty (refused)": [T("button", /^Add A Tank$/), T("button", /^(Save|Add Tank|Add)\b/)],
    "Add A Tank: fill and Save": [T("button", /^Add A Tank$/), Y("textbox", /^(Tank )?Name/, "Shrimp Cube"), T("button", /^(Save|Add Tank)\b/)],
    "+ Log: Water Change → Log": [T("button", /^Log Something$/), T("button", /Water Change/), T("button", /^(Log|Save)\b/)],
    "More: a page, then Back": [T("tab", /^More/), T("button", /^Calculators/), T("button", /^(Back|Close)\b/)],
  },
  corkbark: {
    "tab change": [T("button", /^Today/)],
    "filter chip": [T("button", /^Snakes 1$/)],
    "view switch": [T("button", /^Photo Cards$/)],
    "open an animal, then its Back": [T("button", /^Sample: Noodle/), T("button", /^(Back|Close)\b/)],
    "open an animal, then Escape": [T("button", /^Sample: Noodle/), ["esc"]],
    "open an animal, then Android Back": [T("button", /^Sample: Noodle/), ["back"]],
    "animal page tab change": [T("button", /^Sample: Noodle/), T(/tab|button/, /^(Feeding|Log|History|Weights)$/)],
    "Today ✓ (Done)": [T("button", /^Today/), T("button", /^Done$/)],
    "Today: Fed (quick menu)": [T("button", /^Today/), T("button", /^Fed: Sample: Mango$/), T("menuitem", /./)],
    "Today ✓ then Undo": [T("button", /^Today/), T("button", /^Done$/), T("button", /^Undo$/)],
    "+ Log sheet, then its Close": [T("button", /^Log Something$/), T("button", /^(Close|Cancel)$/)],
    "+ Log sheet, then Escape": [T("button", /^Log Something$/), ["esc"]],
    "+ Log sheet, then Android Back": [T("button", /^Log Something$/), ["back"]],
    "Log: delete (tap twice), then Undo": [T("button", /^Log$/), T("button", /^Delete Entry$/), T("button", /Tap Again|^Delete Entry$/), ["settle"], T("button", /^Undo$/)],
    "Log: Edit, then Cancel": [T("button", /^Log$/), T("button", /^Edit Entry$/), T("button", /^Cancel$/)],
    "Log: Edit, then Save": [T("button", /^Log$/), T("button", /^Edit Entry$/), T("button", /^Save/)],
    "Add Animal: Save empty (refused)": [T("button", /^Add Animal$/), T("button", /^Add Animal$/, { nth: 0 })],
    "Add Animal: fill and Save": [T("button", /^Add Animal$/), Y("textbox", /^Name$/, "Pickle"), T("button", /^Add Animal$/)],
    "+ Log: something → Save": [T("button", /^Log Something$/), T("button", /./, { nth: 2 }), T("button", /^(Save|Log)\b/)],
    "More: a page, then Back": [T("button", /^More$/), T("button", /^Settings/), T("button", /^(Back|Close)\b/)],
  },
  leaflitter: {
    "tab change": [T("button", /^Today/)],
    "filter chip (Log: Sales)": [T("button", /^Log$/), T("button", /^Sales$/)],
    "Today: By Job": [T("button", /^Today/), T("button", /^By Job$/)],
    "view switch": [T("button", /^Photo Cards$/)],
    "open a colony, then its Back": [T("button", /^Dairy Cow/), T("button", /^(Back|Close)\b/)],
    "open a colony, then Escape": [T("button", /^Dairy Cow/), ["esc"]],
    "open a colony, then Android Back": [T("button", /^Dairy Cow/), ["back"]],
    "colony page tab change": [T("button", /^Dairy Cow/), T("tab", /^History$/)],
    "colony page: Misted + Fed pill (R11 #6)": [T("button", /^Dairy Cow/), T("button", /^Misted \+ Fed$/)],
    "+ Log sheet, then its Close": [T("button", /^Log Something$/), T("button", /^(Close|Cancel)$/)],
    "+ Log sheet, then Escape": [T("button", /^Log Something$/), ["esc"]],
    "+ Log sheet, then Android Back": [T("button", /^Log Something$/), ["back"]],
    "Today ✓ (Looks Fine)": [T("button", /^Today/), T("button", /^Looks Fine: Dairy Cow/)],
    "Today ✓ then Undo": [T("button", /^Today/), T("button", /^Looks Fine: Dairy Cow/), T("button", /^Undo$/)],
    "Log: delete (tap twice; no Undo on a delete)": [T("button", /^Log$/), T("button", /^Delete Dec 24 · Dairy Cow · Protein/), T("button", /Tap Again|^Delete Dec 24 · Dairy Cow · Protein/), ["settle"]],
    "Log: Edit, then Cancel": [T("button", /^Log$/), T("button", /^Edit Dec 24 · Dairy Cow · Protein/), T("button", /^Cancel$/)],
    "Log: Edit, then Save": [T("button", /^Log$/), T("button", /^Edit Dec 24 · Dairy Cow · Protein/), T("button", /^Save/)],
    "Add A Colony: Save empty (refused)": [T("button", /^Add A Colony$/), T("button", /^(Save|Add)\b/)],
    "Add A Colony: fill and Save": [T("button", /^Add A Colony$/), Y(/textbox|combobox/, /Species|Name/, "Zebra"), T("button", /^(Save|Add)\b/)],
    "+ Log: something → Save": [T("button", /^Log Something$/), T("button", /./, { nth: 2 }), T("button", /^(Save|Log)\b/)],
    "More: a page, then Back": [T("button", /^More$/), T("button", /^Maintenance Days/), T("button", /^(Back|Close|Cancel)\b/)],
  },
};
(async () => {
  const lines = []; const sum = [];
  for (const [app, scs] of Object.entries(SC)) {
    lines.push(`\n======== ${app}`);
    for (const [nm, ops] of Object.entries(scs)) {
      const h = await BOOT[app](); const sr = new SR(h); sr.task = nm; await tick(50); sr.heard.length = 0;
      lines.push(`\n-- ${nm}`); let lastRes = null, failed = false;
      for (const op of ops) {
        let r;
        if (op[0] === "tap") r = await sr.act(op[1], op[2], op[3] || {});
        else if (op[0] === "type") { r = await sr.type(op[1], op[2], op[3]); r = r ? sr.after(r.e) : null; }
        else if (op[0] === "esc") r = await sr.escape();
        else if (op[0] === "back") r = await sr.back();
        else if (op[0] === "settle") r = await sr.settle();
        if (!r) { const s = sr.stuck[sr.stuck.length - 1]; lines.push(`   ✗ couldn't find ${s ? s.want : op.slice(1).join(" ")}; reachable: ${s ? s.near.slice(0, 25).join(" | ") : ""}`); failed = true; break; }
        const later = op[0] === "settle" ? r : await sr.settle();
        const fmt = (x) => (x.lost ? `LOST (${x.on})` : x.outside ? `OUTSIDE THE DIALOG on ${x.on}` : `on ${x.on}`) + (x.modal ? ` [dialog open: ${x.modal}]` : "");
        lines.push(`   ${op[0]} ${op[2] || ""}: right after → ${fmt(r)}; after 0.7 s → ${fmt(later)}`);
        lastRes = later;
      }
      const hs = sr.heard.map((x) => `"${x.text.slice(0, 80)}"${x.outside ? ` (from outside the open dialog ${x.modal}: may not be read)` : ""}`);
      lines.push(`   heard: ${hs.join(" | ") || "(nothing)"}`);
      sum.push(`${app.padEnd(10)} ${nm.padEnd(40)} ${failed ? "couldn't run (see above)" : lastRes.lost ? "FOCUS LOST" : lastRes.outside ? "focus outside dialog" : "focus on " + lastRes.on.slice(0, 50)}${sr.heard.some((x) => x.outside) ? "  · announced from outside an open dialog" : ""}`);
      h.w.close();
    }
  }
  const txt = ["== summary (focus after the last step)", ...sum, ...lines].join("\n") + "\n";
  fs.writeFileSync(path.join(OUT, process.env.FOCUS_OUT || "focus.txt"), txt); console.log(sum.join("\n")); process.exit(0);
})();
