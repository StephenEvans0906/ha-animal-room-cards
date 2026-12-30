// test5652 (accessibility audit, Dec 30 2026; docs/launch/notes/a11y.md), all three apps:
// 1. Reduce Motion (iOS) / Remove Animations (Android): with prefers-reduced-motion on, nothing on the main screen or in
//    an open popup has a transition or an animation (the kit's MOTION rule, apps/shared/appkit.js; Corkbark styles.css;
//    Leaflitter's card, apps/isopod/src/isolayout.js; Siphon's card already had its own, cards/applayout.js), and the
//    scripted scrolls jump instead of gliding.
// 2. Money's breakdown headings (In / Spent / Net sort the list; cards/shared.js, Siphon and Leaflitter): a short heading
//    is narrower than a finger (In: 30px), so its tap area reaches half the 14px column gap on each side: 44px or more.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const R = require("./kit-rig");
const read = (p) => fs.readFileSync(path.join(R.ROOT, p), "utf8");
for (const [f, re] of [["apps/shared/appkit.js", /@media \(prefers-reduced-motion: reduce\) \{ \[class\*="k-"\]/], ["apps/reptile/www/styles.css", /@media \(prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after \{ transition: none !important; animation: none !important/],
  ["apps/isopod/src/isolayout.js", /@media \(prefers-reduced-motion: reduce\) \{ :host \*, :host \*::before, :host \*::after \{ transition: none !important/], ["cards/applayout.js", /@media \(prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after \{ transition: none !important/]])
  assert.ok(re.test(read(f)), `${f}: a reduced-motion rule`);
for (const f of ["cards/applayout.js", "apps/isopod/src/isolayout.js", "app/www/app.js"]) {
  const s = read(f), n = (s.match(/behavior: "smooth"/g) || []).length, guarded = (s.match(/prefers-reduced-motion: reduce\)"\)\.matches \? "auto" : "smooth"/g) || []).length;
  assert.strictEqual(n, 0, `${f}: no scroll is always smooth (${n})`); assert.ok(guarded >= 1, `${f}: its smooth scroll follows Reduce Motion`);
}

// what moves on screen: elements (and their ::before / ::after) with a transition or animation longer than 0s
const MOVING = () => { const out = []; const sec = (v) => Math.max(...String(v).split(",").map((x) => parseFloat(x) || 0));
  for (const e of window.__deep("*")) { if (!e.getClientRects().length) continue;
    for (const ps of [null, "::before", "::after"]) { const c = getComputedStyle(e, ps); if (ps && c.content === "none") continue;
      if (sec(c.transitionDuration) > 0 || (c.animationName !== "none" && sec(c.animationDuration) > 0)) out.push(`${e.tagName.toLowerCase()}.${String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(" ")[0]}${ps || ""} ${c.transitionDuration} ${c.animationName}`); } }
  return [...new Set(out)].slice(0, 6); };
const tapDeep = (page, sel) => page.evaluate((sel) => { const e = window.__deep(sel).find(window.__vis); if (!e) return false; e.click(); return true; }, sel);

(async () => {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  try {
    const POP = { siphon: ["#nav_more", '[data-more="calc"]'], corkbark: ["[data-act=tab][data-t=more]", '[data-act="more:pro"]'], leaflitter: ["[data-isotool=tools]"] };
    for (const app of R.APPS) {
      const h = await R.open(browser, app);
      const before = await h.page.evaluate(MOVING);
      await h.page.emulateMedia({ reducedMotion: "reduce" }); await h.wait(300);
      assert.ok(await h.page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), `${app}: Reduce Motion is on`);
      assert.deepStrictEqual(await h.page.evaluate(MOVING), [], `${app}: nothing moves on the main screen with Reduce Motion (it did before: ${before.join("; ")})`);
      for (const sel of POP[app]) { assert.ok(await tapDeep(h.page, sel), `${app}: ${sel}`); await h.wait(700); }
      assert.deepStrictEqual(await h.page.evaluate(MOVING), [], `${app}: nothing moves in the open popup with Reduce Motion`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    // 2. Money's sort headings
    for (const app of ["siphon", "leaflitter"]) {
      const h = await R.open(browser, app);
      if (app === "leaflitter") { await tapDeep(h.page, ".iso-nav [data-tab=money]"); await h.wait(500); assert.ok(await tapDeep(h.page, "#moneyopen2"), "leaflitter: Money → All"); }
      else { await tapDeep(h.page, "#nav_money"); }
      await h.wait(900);
      const r = await h.page.evaluate(() => {
        const deepAt = (x, y) => { let el = document.elementFromPoint(x, y); while (el && el.shadowRoot) { const n = el.shadowRoot.elementFromPoint(x, y); if (!n || n === el) break; el = n; } return el; };
        return window.__deep(".mthead > .mamt > .mthb").filter(window.__vis).map((b) => { b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(), y = r.top + r.height / 2;
          let l = r.left, rt = r.right; while (l > r.left - 12 && deepAt(l - 1, y) === b) l--; while (rt < r.right + 12 && deepAt(rt + 1, y) === b) rt++;
          return { t: b.textContent.trim(), w: Math.round(rt - l + 1), h: Math.round(r.height) }; });
      });
      assert.ok(r.length >= 3, `${app}: Money's breakdown shows its In / Spent / Net headings (${JSON.stringify(r)})`);
      for (const x of r) assert.ok(x.w >= 44 && x.h >= 44, `${app}: the ${x.t} heading's tap area is 44px or more (${x.w}x${x.h})`);
      await h.close();
    }
  } finally { await browser.close(); }
  console.log("test5652 ok");
})().catch((e) => { console.error(e); process.exit(1); });
