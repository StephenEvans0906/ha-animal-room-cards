// R3: with a card popup open in the app, which app-page controls outside the card can still be reached with Tab
// (not inert, not hidden)? The O fix makes the card's own page inert; the app's sync line / Backup & Phone Data
// link / update button sit outside the card. Run: node repro/r3-shell.js  Output: repro/out/r3-shell.txt
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./boot.js");
(async () => {
  const a = await boot(); const R = a.R, out = [];
  a.$("syncline").classList.remove("hidden"); a.$("update").classList.remove("hidden"); // as when signed in / an update is out
  const t = R().querySelector('.tile[data-open="u-c40"]'); t.focus(); t.click(); await tick(80);
  const vis = (el) => { for (let p = el; p && p.nodeType === 1; p = p.parentElement) { if (p.classList.contains("hidden") && p.id !== "toast") return false; } return true; };
  const host = a.card();
  const order = [...a.w.document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex='-1']), fish-room-card")]
    .filter((e) => !e.disabled && vis(e) && !e.closest("[inert]") && !(e.closest("#toast") && a.$("toast").classList.contains("hidden")));
  out.push(`popup open=${!!R().getElementById("ov")}; app-page tab order around the card: ${order.map((e) => e === host ? "[CARD: popup]" : "#" + (e.id || e.tagName)).join(" → ")}`);
  out.push(`inert set on: ${[...a.w.document.querySelectorAll("[inert]")].map((e) => "#" + e.id).join(", ") || "nothing in the app page"}`);
  fs.writeFileSync(path.join(__dirname, "out", "r3-shell.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
