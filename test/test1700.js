// Phone sweep (scripts/phone-sweep.js, docs/playbook/phone-sweep-siphon.md): the layout fixes it led to stay in, and the
// sweep's scripts still parse. No browser: reads the CSS text.
const assert = require("assert"), fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const R = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const app = R("cards/applayout.js");
// 1. a bottom sheet taller than the screen scrolls inside itself, below the status bar (Log for several tanks on a small phone)
assert.ok(/\.overlay\.bsheet \{ padding-top: calc\(var\(--it, 0px\) \+ 8px\) !important; overflow: clip !important; \}/.test(app), "bottom sheet backdrop starts below the status bar and doesn't scroll");
assert.ok(/\.bsheet \.modal \{ max-height: 100%; overflow-y: auto; overscroll-behavior: contain; \}/.test(app), "bottom sheet scrolls inside itself");
assert.ok(/calc\(var\(--il, 0px\) \+ var\(--sp5\)\) !important; overflow: clip !important; \}/.test(app), "wide-screen forms: box below the status bar, above the taskbar, never scrolled itself");
assert.ok(/\.xfab \{ bottom: calc\(16px \+ var\(--ib\) \+ var\(--toastlift, 0px\)\); \}/.test(app), "wide-screen + button clears the taskbar");
// 2. a field the keyboard brings into view stops clear of the sticky Save bar and the header
assert.ok(/\.overlay \{ scroll-padding: calc\(var\(--it, 0px\) \+ 64px\) 0 96px; \}/.test(app), "scroll padding for focused fields");
// 3. 48px tap targets: tank tabs, Show More / Show Newest, the first-tank guide's buttons
assert.ok(/\.ttab \{[^}]*min-width: 48px;/.test(app), "tank tabs at least 48px wide");
assert.ok(app.includes("#recentmore, #recentnewest, .onbnav button, .onbw .onblinks .link, .shacts button { min-height: 48px !important; }"), "Show More, guide, welcome links, share buttons 48px in the app");
// 4. the sweep's scripts parse
for (const f of ["scripts/phone-sweep.js", "scripts/phone-sweep-page.js"]) { const c = spawnSync(process.execPath, ["--check", path.join(__dirname, "..", f)], { encoding: "utf8" }); assert.strictEqual(c.status, 0, f + ": " + c.stderr); }
console.log("test1700 ok");
