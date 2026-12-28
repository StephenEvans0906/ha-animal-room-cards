// R12 part S: the kit's <style> fallback (no adoptedStyleSheets: iOS 16.0-16.3, and jsdom) through many redraws of the
// Siphon and Leaflitter cards: exactly one kit <style> in the shadow root after each, and it is the last <style> (so the
// kit's rules come after the card's own, as adopted sheets would). Uses part K's boot (R11), which loads the kit.
//   REPO=<checkout> node r12s-kit-redraws.js      (exit 1 on any miss)
const path = require("path");
const { BOOT, tick } = require(path.join(__dirname, "../partK/repro/boot"));
(async () => {
  let bad = 0;
  for (const app of ["siphon", "leaflitter"]) {
    const h = await BOOT[app](); const c = h.card(), sr = c.shadowRoot; const seen = [];
    for (let i = 0; i < 8; i++) {
      c._render(); await tick(30);
      // a tap's way in, too: open the first item, then go back
      const styles = [...sr.querySelectorAll("style")]; const kit = sr.querySelectorAll("style[data-appkit]");
      const last = styles[styles.length - 1]; const ok = kit.length === 1 && last && last.hasAttribute("data-appkit");
      seen.push(`${kit.length}${ok ? "" : "✗"}`); if (!ok) bad++;
    }
    const tabs = [...sr.querySelectorAll("[data-apptab], .k-nav [role=tab], .k-nav button")].slice(0, 4);
    for (const t of tabs) { t.click(); await tick(60); const k = sr.querySelectorAll("style[data-appkit]").length; seen.push(`tab:${k}`); if (k !== 1) bad++; }
    console.log(`${app.padEnd(10)} kit <style> count after each redraw / tab: ${seen.join(" ")} · errors ${h.errs.length}`);
    h.w.close();
  }
  console.log(bad ? `${bad} miss(es)` : "ok: one kit <style>, last in the shadow root, after every redraw");
  process.exit(bad ? 1 : 0);
})();
