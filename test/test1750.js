// Corkbark phone sweep (test1750, Dec 2026; docs/playbook/phone-sweep-rooms.md): sheets float in the middle of the screen
// (a bottom sheet dropped to the bottom when the keyboard closed), inside the status bar, gesture bar / taskbar and cutout
// insets and above the toast (kit step 2: the toast stays at the bottom); the sticky Save row stays inside the sheet (it sat
// in the gesture bar); the Log button rises over the toast only while it is low (with no sheet the toast sits above it); Today's rows are 48px tall; the summary text passes AA. rapp.js keeps --toasth / --toastlift /
// --arc-overlay-bottom (the Pet Sitter Sheet's end) in step with the toast, whatever shows or hides it.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const css = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/styles.css"), "utf8");
  const rule = (sel) => { const m = css.match(new RegExp("(^|\\n)" + sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " \\{([^}]*)\\}")); return m ? m[2] : ""; };
  const ov = rule(".overlay"), sh = rule(".sheet");
  assert.ok(/align-items: center/.test(ov) && /var\(--it\) \+ 12px\)/.test(ov) && /var\(--ib\) \+ 12px \+ var\(--toasth, 0px\)/.test(ov) && /12px \+ var\(--il\)/.test(ov) && /12px \+ var\(--ir\)/.test(ov), "the backdrop centers the sheet inside the insets and above the toast (the kit's toast stays at the bottom: test3411)");
  assert.ok(/max-height: 100%/.test(sh) && /border-radius: 22px;/.test(sh) && /overflow-y: auto/.test(sh) && !/100vh/.test(sh), "the sheet scrolls inside itself, rounded all round");
  assert.ok(/\.sheet \.acts\.stick \{ position: sticky; bottom: -20px;/.test(css) && !/acts\.stick[^}]*--ib/.test(css), "the sticky Save row ends at the sheet's edge, not in the gesture bar");
  assert.ok(/\.fab \{[^}]*var\(--toastlift, 0px\)/.test(css), "the Log button rises over the toast");
  assert.ok(/\.trow \.tt \{[^}]*min-height: 48px/.test(css), "Today's rows are 48px");
  assert.ok(/\.summary \{[^}]*color: #9bb6a3/.test(css), "the summary's text is 4.97:1 on its lightest corner");
  assert.ok(/\.appbar \{[^}]*background: #07120a;/.test(css), "the top bar is opaque (scrolled cards showed through it at large text)");

  const t = await boot();
  const v = (k) => t.w.document.documentElement.style.getPropertyValue(k);
  await t.click('[data-act="samples"]'); await sleep(40);
  assert.ok(!t.$("#toast").classList.contains("hidden") && v("--toasth") === "8px" && v("--toastlift") === "0px" && /px$/.test(v("--arc-overlay-bottom")), `a toast sets the room it takes (${v("--toasth")}, ${v("--toastlift")}, ${v("--arc-overlay-bottom")})`);
  t.$("#toast").classList.add("hidden"); await sleep(20);
  assert.ok(v("--toasth") === "0px" && v("--toastlift") === "0px" && v("--arc-overlay-bottom") === "0px", "hidden: no room kept");
  await t.click('[data-act="addanimal"]');
  assert.ok(t.$(".overlay .sheet") && t.$(".sheet .acts.stick"), "the add sheet opens with its sticky Save row");
  console.log("test1750: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
