// test3646 (R11 finding 13, Corkbark's look): on iPhone the page follows Settings › Accessibility › Text Size as Siphon's
// does (the same steps, up to 150%, told again when the size changes) and the window behind the page is the app's --k-bg
// (never #161310); delete buttons use the kit's danger color (--k-late) and no reds of their own; the `.k-fabband` rule is
// its own rule, not inside `.fab { }` (where it broke the + Log button's rule).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const css = fs.readFileSync(path.join(root, "apps/reptile/www/styles.css"), "utf8");
const swift = fs.readFileSync(path.join(root, "apps/reptile/ios/App/App/CapacitorView.swift"), "utf8");
const siphon = fs.readFileSync(path.join(root, "app/ios/App/App/CapacitorView.swift"), "utf8");
// the iPhone window: the app's bg token
const bg = /--k-bg:\s*#([0-9a-f]{6})/i.exec(css)[1].toLowerCase();
const m = /static let background = UIColor\(red: 0x([0-9A-F]{2}) \/ 255, green: 0x([0-9A-F]{2}) \/ 255, blue: 0x([0-9A-F]{2}) \/ 255/i.exec(swift);
assert.ok(m, "a background color");
assert.strictEqual((m[1] + m[2] + m[3]).toLowerCase(), bg, "the window behind the page is --k-bg");
assert.ok(!/0x16 \/ 255, green: 0x13/.test(swift), "not #161310");
// Text Size, as Siphon
const steps = (s) => (s.match(/private func textPercent\(\)[\s\S]*?\n    }\n/) || [""])[0].replace(/\s+/g, " ");
assert.ok(steps(swift) && steps(swift) === steps(siphon), "the same Text Size steps as Siphon");
assert.ok(/return 150/.test(steps(swift)), "up to 150%");
assert.ok(/webkitTextSizeAdjust='\\\(textPercent\(\)\)%'/.test(swift), "the page gets the size");
assert.ok(/UIContentSizeCategory\.didChangeNotification/.test(swift), "told again when the size changes");
// CSS: parse it the way a browser does
const dom = new JSDOM(`<style>${css}</style>`);
const rules = [...dom.window.document.styleSheets[0].cssRules];
const rule = (sel) => rules.find((r) => r.selectorText === sel);
assert.ok(rule(".k-fabband") && rule(".k-fabband").style.getPropertyValue("--k-bandz").trim() === "24", "the band rule stands alone");
const fab = rule(".fab"); assert.ok(fab && /min-height: 56px/.test(fab.cssText) && /border-radius: 18px/.test(fab.cssText), "the + Log rule is whole");
const fabText = css.slice(css.indexOf(".fab {"), css.indexOf("}", css.indexOf(".fab {")));
assert.ok(!/k-fabband/.test(fabText), "no .k-fabband inside .fab { }");
for (const sel of [".k-btn.btn.danger", ".k-btn.btn.arm"]) {
  const r = rule(sel); assert.ok(r, sel);
  assert.ok(/var\(--k-late\)/.test(r.cssText) && !/#(b84a35|ffb4a8|3a1d1a)/i.test(r.cssText), `${sel}: ${r.cssText}`);
}
console.log("test3646 ok: Corkbark follows iPhone Text Size, its window is --k-bg, delete is the kit's danger color");
