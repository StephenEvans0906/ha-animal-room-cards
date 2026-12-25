// Screen reader leftovers (test1931; device checks, docs/playbook/device-checks.md "Follow-ups"):
// 1. Money's tables (cards/shared.js, Siphon and Leaflitter) carry no half-made table roles: the rows are buttons, which
//    can't be role="row", so the header row is plain; the sort buttons say how the list is sorted (aria-pressed and
//    ", Highest First"); the month table's header is hidden (each row's label already says In, Spent, Net).
// 2. No heading level skipped on Leaflitter's colony page and popups (ISOAPP.headLevels), and the Photo Timeline's
//    heading follows the page's title in Siphon too.
// 3. The Pet Sitter Sheet (app/www/sitter.js, all three apps) gives focus back to the control that opened it when it is
//    closed with Back: the focused button inside the card's shadow root (not the card), or the one last tapped when focus
//    didn't move (TalkBack), or the same control again after a redraw.
const fs = require("fs"), path = require("path");
const { boot, tick, check, done, read } = require("./iso-boot.js");

(async () => {
  // ---- 1. Money tables ----
  const sh = read("cards/shared.js");
  check(!/role="row"|role="columnheader"|aria-sort=/.test(sh), "shared.js: no row / columnheader roles or aria-sort left in Money");
  check(/<div class="mrow mthead muted" aria-hidden="true"><span class="mname">\$\{per\.k === "all" \? "Year" : "Month"\}/.test(sh), "the month table's header is hidden from screen readers");
  check(/aria-pressed="\$\{on \? "true" : "false"\}" aria-label="Sort By \$\{label\}\$\{how\}"/.test(sh) && /", Highest First"/.test(sh) && /", A To Z"/.test(sh), "sort buttons: aria-pressed and the order in the label");
  check(/\.mthead > \* > \.mthb\[aria-pressed="true"\] \{ color: var\(--primary-text-color\); font-weight: 600; \}/.test(sh), "the sorted column still looks picked");

  // ---- 2. headings ----
  const a = await boot();
  const sr = a.sr(), D = a.w.document;
  const lvl = (el) => (el.hasAttribute("aria-level") ? +el.getAttribute("aria-level") : /^H([1-6])$/.test(el.tagName) ? +el.tagName[1] : 2);
  const skips = (root) => { let prev = 0; const bad = []; root.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]').forEach((e) => { if (e.closest("[hidden]")) return; const n = lvl(e); if (prev && n > prev + 1) bad.push(`"${e.textContent.trim().slice(0, 30)}" ${n} after ${prev}`); prev = n; }); return bad; };
  const run = (s, d) => a.w.IsoScripts.runScript(a.w.IsoApp.store, s, d);
  await a.w.IsoApp.local.run(async () => { for (const n of ["Dairy Cow", "Rubber Ducky"]) { const r = await run("isopod_add", { species: n, count: "30" }); if (!r.ok) throw new Error(r.error); } });
  a.w.IsoApp.local.notify(); await tick(150);
  check(skips(sr).length === 0, "Colonies: no heading skipped " + skips(sr));
  await a.click('[data-open="Dairy Cow"]', 200);
  const secs = a.$$(".sect[role=heading]");
  check(secs.length > 2 && skips(sr).length === 0, `a colony: no heading skipped (${skips(sr).join("; ")})`);
  // headLevels on its own: written levels kept relative, never more than one under the heading above
  const box = D.createElement("div");
  box.innerHTML = '<h1>P</h1><div role="heading" aria-level="2">T</div><div class="sect" role="heading" aria-level="4">A</div><div role="heading" aria-level="5">a</div><div role="heading" aria-level="5">b</div><h3 aria-level="3">Photos</h3><div class="sect" role="heading" aria-level="4">B</div><h2>Real</h2><div role="heading" aria-level="4">C</div>';
  a.w.ARC.ISOAPP.headLevels(box);
  check(JSON.stringify([...box.children].map(lvl)) === "[1,2,3,4,4,3,4,2,3]", "headLevels: " + JSON.stringify([...box.children].map(lvl)));
  a.w.ARC.ISOAPP.headLevels(box);
  check(JSON.stringify([...box.children].map(lvl)) === "[1,2,3,4,4,3,4,2,3]", "and running it again changes nothing");
  check(/<h3 aria-level="3">/.test(read("cards/phototimeline.js")) && /A\.APP && A\.APP\.headLevels\) \|\| \(A\.ISOAPP && A\.ISOAPP\.headLevels\)/.test(read("cards/phototimeline.js")), "the Photo Timeline heading goes through the app's heading pass");
  check(/\.ptl-h > h3\[aria-level\]/.test(read("cards/applayout.js")), "Siphon's headLevels moves it too");
  await a.back(); await tick(100);

  // ---- 3. Pet Sitter Sheet: focus back on the opener ----
  const deep = () => { let x = D.activeElement; while (x && x.shadowRoot && x.shadowRoot.activeElement) x = x.shadowRoot.activeElement; return x; };
  const ov = () => D.getElementById("sitterov");
  await a.tab("more");
  // (a) focused, then opened
  let row = a.$('[data-app="sitter"]'); row.focus(); check(deep() === row, "the row has focus");
  row.click(); await tick(500);
  check(!!ov() && D.activeElement && D.activeElement.id === "sttitle", "the sheet is open, focus on its title");
  await a.back(); await tick(150);
  check(!ov(), "Back closed it");
  let f = deep();
  check(f && f.getAttribute && f.getAttribute("data-app") === "sitter", `focus is back on Pet Sitter Sheet (${f && (f.id || f.tagName)})`);
  // (b) a TalkBack double-tap: the click lands but focus stays where it was (the page)
  D.activeElement && D.activeElement.blur && D.activeElement.blur();
  if (sr.activeElement && sr.activeElement.blur) sr.activeElement.blur();
  row = a.$('[data-app="sitter"]'); row.click(); await tick(500);
  check(!!ov(), "opened by a tap without focus");
  // (c) the app redraws while the sheet is open: the row is a new element
  a.card._render(); await tick(80);
  check(a.$('[data-app="sitter"]') !== row, "the More list was drawn again");
  await a.back(); await tick(150);
  f = deep();
  check(!ov() && f && f.getAttribute && f.getAttribute("data-app") === "sitter" && f.isConnected, `after a tap without focus and a redraw, focus is on the new Pet Sitter Sheet row (${f && (f.id || f.tagName)})`);
  const ss = read("app/www/sitter.js");
  check(/const prev = opener\(\); \/\/ \(before the await/.test(ss) && /try \{ refocus\(f\); \}/.test(ss), "sitter.js: opener taken before the sheet loads, refocused after onClose");
  a.w.close();
  done("test1931");
})().catch((e) => { console.error(e); process.exit(1); });
