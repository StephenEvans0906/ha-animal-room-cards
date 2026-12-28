// R11 part K, confirm of blocker 2: Leaflitter's Today, Log and Money end 64px short of + Log's band. The rules, read from
// the sources, and the sum; and on R10 (594b96e) those three pages had no + Log (only the colonies list did, with 160px).
//   REPO=<checkout> node leaf-end-confirm.js
const fs = require("fs"), path = require("path"), cp = require("child_process");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wK");
const grep = (f, re) => fs.readFileSync(path.join(REPO, f), "utf8").split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => re.test(l)).map(([n, l]) => `  ${f}:${n}: ${l.trim().slice(0, 170)}`);
console.log("now (" + cp.execSync("git rev-parse --short HEAD", { cwd: REPO, encoding: "utf8" }).trim() + "):");
[...grep("apps/isopod/src/isolayout.js", /^\.iso-app \{|^\.iso-app\[data-page=colonies\]|--k-bandz: 20/), ...grep("apps/shared/appkit.js", /^\.k-fabband \{|--k-navbar: calc|--k-fabh: 56px/)].forEach((l) => console.log(l));
const ib = 24, navbar = 64 + ib, band = navbar + 56 + 2 * 16, pad = ib + 88, colonies = ib + 160;
console.log(`  with a 24px gesture bar: tab bar ${navbar}px, + Log's opaque band reaches ${band}px from the bottom (z-index 20, over the page);`);
console.log(`  Today / Log / Money end padding ${pad}px → the last ${band - pad}px of each page stay behind the band at its end (colonies: ${colonies}px, clears)`);
const old = cp.execSync("git show 594b96e:apps/isopod/src/isolayout.js", { cwd: REPO, encoding: "utf8", maxBuffer: 1e8 });
const fabLines = old.split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => /id="isofab"/.test(l));
console.log(`\nR10 (594b96e): + Log (id="isofab") is drawn at ${fabLines.map(([n]) => "isolayout.js:" + n).join(", ")}, only in the colonies page's return (no band, no + Log on Today, Log or Money)`);
fabLines.forEach(([n, l]) => console.log(`  ${n}: ${l.trim().slice(0, 170)}`));
