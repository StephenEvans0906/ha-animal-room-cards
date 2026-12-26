// R5 (r5D): axe-core in jsdom. Loads node_modules/axe-core/axe.min.js into the jsdom window and runs it with the same
// options as the repo's scripts/device/a11y-page.js (WCAG 2.0/2.1 A + AA and best-practice; color-contrast,
// target-size, region, label-content-name-mismatch, landmark-one-main, page-has-heading-one and meta-viewport off),
// through shadow roots, with elementRef so each node can be checked against lib.js's own cascade.
// jsdom limits: no layout and it drops a whole <style> at the first rule it can't parse, and never applies a shadow
// root's <style>, so axe's own visibility test sees CSS-hidden elements (class="hidden", closed sheets) as shown. Each
// violation node is therefore kept only when lib.js rendered() (D8's cascade at 360px) says it is drawn; the rest are
// counted as "hidden (jsdom artefact)". No real colours or layout: colour contrast can't be judged (axe says incomplete).
const L = require("./lib.js"), fs = require("fs"), path = require("path");
const AXE = fs.readFileSync(path.join(L.REPO, "node_modules/axe-core/axe.min.js"), "utf8");
const OPTS = { resultTypes: ["violations"], elementRef: true, runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
  rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false }, region: { enabled: false }, "label-content-name-mismatch": { enabled: false }, "landmark-one-main": { enabled: false }, "page-has-heading-one": { enabled: false }, "meta-viewport": { enabled: false } } };
const drawn = (e) => { for (let x = e; x && x.nodeType === 1; x = L.upC(x)) if (!L.rendered(x)) return false; return true; };
async function axeCheck(w) {
  if (!w.axe) w.eval(AXE);
  let r; try { r = await w.axe.run(w.document, OPTS); } catch (e) { return { error: String(e && e.message || e).slice(0, 200) }; }
  const out = [], hidden = {};
  for (const v of r.violations) for (const n of v.nodes) {
    const el = n.element, t = [].concat(n.target).join(" >>> ").slice(0, 140);
    if (el && !drawn(el)) { hidden[v.id] = (hidden[v.id] || 0) + 1; continue; }
    out.push({ id: v.id, impact: v.impact, help: v.help, el: t, who: el ? L.who(el).slice(0, 80) : "", html: el ? el.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, "<svg/>").slice(0, 200) : "", why: (n.failureSummary || "").replace(/\s+/g, " ").slice(0, 200) });
  }
  return { violations: out, hiddenArtefacts: hidden };
}
// a raw axe run with colour contrast on, to show what jsdom can and can't decide
async function contrastProbe(w) {
  if (!w.axe) w.eval(AXE);
  const r = await w.axe.run(w.document, { runOnly: { type: "rule", values: ["color-contrast"] } });
  const n = (l) => l.reduce((s, v) => s + v.nodes.length, 0);
  return { violations: n(r.violations), incomplete: n(r.incomplete), passes: n(r.passes), inapplicable: r.inapplicable.length };
}
module.exports = { axeCheck, contrastProbe };
