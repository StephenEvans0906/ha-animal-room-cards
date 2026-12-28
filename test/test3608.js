// test3608 (R11 finding 13, and one found on the way): Siphon's Tank Journal ‹ Prev / Next › are 48px tall in the app (an
// app rule that outranks the card's 40px one; the dashboard card is unchanged), and a tank page's Log tab opened without
// a redraw takes away + Log's solid band (.k-fabband) along with + Log, as a redraw draws it (the band would hide the end
// of the Log form).
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const spec = (sel) => { const ids = (sel.match(/#[\w-]+/g) || []).length, cls = (sel.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length, el = (sel.replace(/[#.][\w-]+|\[[^\]]+\]|:[\w-]+/g, " ").match(/\b[a-z][\w-]*\b/g) || []).length; return ids * 10000 + cls * 100 + el; };
(async () => {
  const h = await boot(); await seed(h);
  const src = require("fs").readFileSync(require("path").join(__dirname, "../cards/animal-room-cards.js"), "utf8");
  const cardRule = src.match(/\.jnpgs \.link \{[^}]*\}/)[0];
  assert.ok(/min-height:\s*40px/.test(cardRule), "the dashboard card's own rule is unchanged (40px)");
  const appRule = (h.w.ARC.APP.CSS || "").replace(/\/\*[\s\S]*?\*\//g, "").split("}").map((r) => r.split("{")).find((x) => x.length === 2 && /\.jnpgs\b[^,]*\.link\b/.test(x[0]) && /min-height/.test(x[1]));
  assert.ok(appRule, "the app layout's own rule for them");
  assert.ok(/min-height:\s*48px/.test(appRule[1]) && spec(appRule[0].trim()) > spec(".jnpgs .link"), `48px, and it outranks the card's (${appRule[0].trim()})`);
  // the tank page's Log tab, shown without a redraw
  await h.tap(h.R("[data-open]"), 200);
  assert.ok(h.R("#tpfab") && h.R(".k-fabband.tpx"), "Overview: + Log and its band");
  await h.tap("#tt-log", 80);
  assert.ok(!h.R("#tpfab"), "Log tab: no + Log");
  assert.ok(!h.R(".k-fabband.tpx"), "Log tab: no band left behind either");
  await h.tap("#tt-overview", 120);
  assert.ok(h.R("#tpfab") && h.R(".k-fabband.tpx"), "back on Overview: both again");
  console.log("test3608 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
