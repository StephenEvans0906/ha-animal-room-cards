// R3: headings added by the O fix (role=heading on .title, .sect2, .sect, .mtitle). Lists each heading's level and
// spoken text, and flags headings that contain a button (the button's text becomes part of the heading's name, and
// the heading row is what a "next heading" swipe lands on). Run: node repro/r3-headings.js  Output: repro/out/r3-headings.txt
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./boot.js");
(async () => {
  const a = await boot(); const R = a.R, out = [];
  const list = (where) => { for (const h of R().querySelectorAll('[role=heading], h1, h2, h3, h4')) { const b = h.querySelectorAll("button, select, input, summary"); out.push(`${where}  level ${h.getAttribute("aria-level") || h.tagName}  "${h.textContent.replace(/\s+/g, " ").trim().slice(0, 60)}"${b.length ? `  CONTAINS ${b.length} control(s): ${[...b].map((x) => x.id || x.textContent.trim().slice(0, 12)).join(", ")}` : ""}`); } };
  list("main page"); const app = [...a.w.document.querySelectorAll("h1, h2, [role=heading]")].map((h) => `${h.tagName} "${h.textContent.trim().slice(0, 30)}" visibleWithCard=${!h.closest(".hidden")}`); out.push("app page headings: " + app.join(" | "));
  const t = R().querySelector('.tile[data-open="u-c40"]'); t.click(); await tick(80); list("tank popup");
  fs.writeFileSync(path.join(__dirname, "out", "r3-headings.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
