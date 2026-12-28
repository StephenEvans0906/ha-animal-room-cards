// R11 part K, confirm of blocker 1: what the kit's parts inside the cards' shadow roots look like when the kit's CSS is
// missing there (the fallback path: iOS 16.0-16.3), by the same cascade with and without the kit sheet. Also re-checks
// the cause in the sources: mount() falls back to an appended <style>, and both cards redraw with shadowRoot.innerHTML.
//   REPO=<checkout> node kit-fallback-impact.js
const path = require("path"), fs = require("fs");
const { BOOT, tick, REPO } = require("../repro/boot"); const { Cascade } = require("../repro/cascade");
const src = (f, re) => fs.readFileSync(path.join(REPO, f), "utf8").split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => re.test(l)).map(([n, l]) => `${f}:${n}: ${l.trim().slice(0, 150)}`);
(async () => {
  console.log("cause, in the sources:");
  [...src("apps/shared/appkit.js", /appendChild\(st\)|no adoptedStyleSheets|done.add\(root\)/), ...src("cards/animal-room-cards.js", /this\.shadowRoot\.innerHTML = `<style>/), ...src("cards/isopod-room-card.js", /this\.shadowRoot\.innerHTML = `<style>/),
    ...src("app/ios/App/App.xcodeproj/project.pbxproj", /IPHONEOS_DEPLOYMENT_TARGET/).slice(0, 1), ...src("apps/reptile/ios/App/App.xcodeproj/project.pbxproj", /IPHONEOS_DEPLOYMENT_TARGET/).slice(0, 1)].forEach((l) => console.log("  " + l));
  const PARTS = [".k-row.k-card", ".k-chip", ".k-nav .k-tab", ".k-bar", ".k-hbtn", ".k-stat", ".k-view button", ".k-fab", ".k-sect"];
  const PROPS = ["min-height", "height", "border-top-left-radius", "background-color", "font-size", "font-weight", "padding-left", "display"];
  for (const app of ["siphon", "leaflitter"]) {
    const h = await BOOT[app](); const w = h.w; const sr = h.card().shadowRoot;
    const withKit = new Cascade(w, w.APPKIT.css), noKit = new Cascade(w, "");
    console.log(`\n${app}: inside <${h.card().tagName.toLowerCase()}>, kit <style> present: ${!!sr.querySelector("style[data-appkit]")}`);
    for (const sel of PARTS) {
      const e = [...sr.querySelectorAll(sel)].find((x) => withKit.shown(x)); if (!e) continue;
      const d = PROPS.map((p) => { const a = p === "font-size" ? withKit.fontSize(e).toFixed(0) + "px" : withKit.value(e, p), b = p === "font-size" ? noKit.fontSize(e).toFixed(0) + "px" : noKit.value(e, p); return a !== b ? `${p} ${a || "-"} → ${b || "(unset)"}` : null; }).filter(Boolean);
      console.log(`  ${sel.padEnd(16)} ${d.length ? d.join("; ") : "(unchanged: the card's own rules match)"}`);
    }
    w.close();
  }
  process.exit(0);
})();
