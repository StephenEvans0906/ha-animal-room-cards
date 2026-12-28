// R11 part K, finding: Siphon and Corkbark fit the tab bar's labels to the tab at big text (APPKIT.fitNav / rapp.js fitNav set
// --k-navk / --navk, which scales the 12px label down to fit), Leaflitter never calls it, so at 2x text its labels are cut
// with "…" (the kit's .k-tab-l is nowrap + ellipsis). jsdom has no layout, so this shows only whether each app runs the fit
// (it writes the property, "1" at normal size); how much is cut needs a screen (covered by the build session).
//   REPO=<checkout> node navfit.js
const { BOOT, tick } = require("./boot");
(async () => {
  for (const app of ["siphon", "corkbark", "leaflitter"]) {
    const h = await BOOT[app](); const w = h.w;
    w.dispatchEvent(new w.Event("resize")); await tick(100);
    const navs = h.roots().flatMap((r) => [...r.querySelectorAll(".k-nav, .nav")]);
    const set = navs.map((n) => `${n.tagName.toLowerCase()}.${String(n.className).split(" ").join(".")}: --k-navk=${n.style.getPropertyValue("--k-navk") || "(never set)"} --navk=${n.style.getPropertyValue("--navk") || "(never set)"}`);
    console.log(`${app.padEnd(10)} ${set.join(" | ")}`);
    w.close();
  }
  process.exit(0);
})();
