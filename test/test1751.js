// Leaflitter phone sweep (test1751, Dec 2026; docs/playbook/phone-sweep-rooms.md): the first-colony card has Got It beside
// its title (it wrapped alone onto a row of its own); the toast's buttons and the popups' Cancel / Save, money chips and
// export links are 48px in the app; the Pet Sitter Sheet (app/www/sitter.js, all three apps) ends above the toast (one rule:
// its scroll ends max(gesture bar + 40px, toast + 16px)). The sweep script and its scene lists parse.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const { boot, check, done, read } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  await a.click("#addbtn", 80); a.type("#newname", "Rubber Ducky"); await a.click("#addgo", 300);
  const head = a.$(".iso-hint .iso-hhead");
  check(head && head.querySelector("h2") && /Rubber Ducky Is In/.test(head.querySelector("h2").textContent) && head.querySelector('[data-app="hintok"]') && /Got It/.test(head.querySelector('[data-app="hintok"]').textContent), "Got It sits beside the card's title");
  check(a.$$('.iso-hint [data-app="hintok"]').length === 1 && a.$(".iso-hint [data-tend]") && a.$(".iso-hint [data-open]"), "one Got It; Misted + Fed and Open still there");
  await a.click('.iso-hint [data-app="hintok"]', 80);
  check(!a.$(".iso-hint"), "Got It still puts it away");
  await a.tab("more"); await a.click('[data-app="pro"]', 120);
  const sheet = a.w.document.getElementById("appsheet");
  check(sheet && /Pro/.test(sheet.textContent) && !/@(end-)?test/.test(sheet.textContent) && a.w.document.getElementById("pfree"), "the Pro sheet shows no build markers (it showed \"/*@end-test*/\" on test builds), Preview Free Version still there");
  const html = read("apps/isopod/src/index.html"), lay = read("apps/isopod/src/isolayout.js"), sit = read("app/www/sitter.js");
  check(/#toast button \{ min-height: 48px;/.test(html), "the toast's Undo is 48px");
  check(/:host \.modal \.row2 > button\.primary,[^{]*:host \.mchip,[^{]*:host \.mperbtn \{ min-height: 48px; \}/.test(lay), "popup Cancel / Save, money chips and export links are 48px in the app");
  check(/\.iso-bar \{[^}]*background: #140b06;/.test(lay) && /\.iso-nav \{[^}]*background: #140b06;/.test(lay) && !/backdrop-filter: blur/.test(lay), "the top bar and the tabs are opaque");
  check(/:host\(\.bigtext\) \.iso-nav button \.tl \{ font-size: calc\(min\(\.85em, 2\.3vw\) \* var\(--k-navk, 1\)\); \}/.test(lay) /* (the kit's fitNav factor on top since test5000) */, "large text: whole tab names");
  check(/:host \.phsrc \.phsrcsh \{ padding-bottom: calc\(16px \+ max\(var\(--ib, 0px\), var\(--arc-overlay-bottom, 0px\)\)\); \}/.test(lay) && /:host \.gchip, :host \.msubtabs\.mseg > \.mchip \{ min-width: 48px; \}/.test(lay), "the photo source sheet clears the gesture bar and the toast; guide chips 48px wide");
  check(/#toast \{[^}]*z-index: 100000;/.test(html), "the toast shows above the photo source sheet");
  check(/#appsheet \{ position: fixed; top: 0; right: 0; bottom: 0; left: 0;/.test(html), "the app's own sheets' backdrop reaches the bottom (the page showed beside the toast)");
  check(/\.stwrap\{[^}]*max\(calc\(var\(--ib, env\(safe-area-inset-bottom, 0px\)\) \+ 40px\), calc\(var\(--arc-overlay-bottom, 0px\) \+ 16px\)\)/.test(sit), "the Pet Sitter Sheet ends above the toast");
  for (const f of ["scripts/phone-sweep-rooms.js", "scripts/phone-sweep-scenes-corkbark.js", "scripts/phone-sweep-scenes-leaflitter.js"]) check(cp.spawnSync(process.execPath, ["--check", path.join(__dirname, "..", f)]).status === 0, `${f} parses`);
  for (const app of ["corkbark", "leaflitter"]) { const s = require(`../scripts/phone-sweep-scenes-${app}.js`); check(typeof s.setup === "function" && s.scenes({}).length >= 40, `${app}: ${s.scenes({}).length} scenes`); }
  done("test1751");
})();
