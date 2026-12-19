// Which CSS rules does the fish card actually carry for the new elements? (jsdom has no layout: this reads the styles
// the card puts in its shadow root.)
const { boot, rec } = require("./harness");
(async () => {
  const h = await boot({ tanks: [rec("A", { id: "a", name: "A", group: "Fish", livestock: [] })] });
  const css = [...h.R.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  const rulesFor = (sel) => css.split("}").filter((r) => r.split("{")[0].split(",").some((x) => x.trim().split(/[\s>:]/)[0] === sel || x.includes(sel + " ") || x.trim() === sel)).map((r) => r.trim().replace(/\s+/g, " ") + " }");
  for (const sel of [".offrow", "button", ".treat", ".rising", ".warnc", ".phbtn", ".phthumb", ".plmap", ".plcell", ".plname", ".kv", "#sq", ".badge", ".tile"]) {
    const rs = rulesFor(sel);
    console.log(`${sel}: ${rs.length} rule(s)`); rs.slice(0, 6).forEach((r) => console.log("   " + r.slice(0, 260)));
  }
  process.exit(0);
})();
