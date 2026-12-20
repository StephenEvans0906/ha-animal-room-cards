// Z5 repro (minimal): a buyer, tank or category whose name is a built-in JavaScript property name.
// Each line is one tank with one sale and one purchase, opened in the app, then Money tapped.
//  - buyer "constructor" / "toString" / "__proto__" (any Object.prototype name): Money shows "⚠️ Can't Show This One"
//    (TypeError "reading 'add'": cards/shared.js:656, byBuyer is a plain {}).
//  - tank or buyer "__proto__": Money writes rev / n / cnt / spent onto Object.prototype of the whole page
//    (cards/shared.js:607 lineOf and :656), so every object in the page inherits them (on the dashboard: Home Assistant's page).
//  - category "__proto__": that category is left out of Spending By Category (shared.js:635).
// Run: REPO=<checkout> NODE_PATH=<checkout>/node_modules node z5-builtin-names.js
const L = require("./lib"); const { J } = L;
const fs = require("fs"), path = require("path"); const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const now = Date.now();
(async () => {
  say(`Commit: ${require("child_process").execSync("git rev-parse --short HEAD", { cwd: L.ROOT }).toString().trim()}`);
  for (const [label, tankName, buyer, cat] of [["ordinary names", "Main", "Bob", "Fish"], ["tank __proto__", "__proto__", "Bob", "Fish"], ["tank constructor", "constructor", "Bob", "Fish"], ["buyer __proto__", "Main", "__proto__", "Fish"], ["buyer constructor", "Main", "constructor", "Fish"], ["buyer toString", "Main", "toString", "Fish"], ["buyer valueOf", "Main", "valueOf", "Fish"], ["category __proto__", "Main", "Bob", "__proto__"], ["category constructor", "Main", "Bob", "constructor"]]) {
    const files = { "fishroom/tanks.json": J([{ uid: "u1", summary: tankName, status: "needs_action", description: J({ id: "t1", name: tankName, group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 3 }], updated: now, v: 1 }) }]),
      "fishroom/log.json": J([{ uid: "l1", summary: "s", status: "needs_action", description: J({ id: "l1", tankId: "t1", type: "sale", date: "2026-12-02", sortKey: 1796198400000, what: "Neon", count: 1, price: 5, buyer, cat, updated: now, v: 1 }) },
        { uid: "l2", summary: "e", status: "needs_action", description: J({ id: "l2", tankId: "t1", type: "expense", date: "2026-12-01", sortKey: 1796112000000, what: "Food", price: 3, cat, updated: now, v: 1 }) }]) };
    const h = await L.boot(files, { pro: true }); const c = h.card(); let err = null; const orig = c._moneyModalHtml.bind(c); c._moneyModalHtml = (o) => { try { return orig(o); } catch (e) { err = e; throw e; } };
    L.click(h, "moneyopen"); await L.tick(150); const txt = (h.$("ov") ? h.$("ov").textContent : "(no popup)").replace(/\s+/g, " ");
    const pe = L.protoExtra(h.w).objectProto;
    const byTank = /By Tank/.test(txt) ? (txt.split("By Tank")[1] || "").split("Spending By Category")[0].slice(0, 70) : "-";
    const cats = /Spending By Category/.test(txt) ? (txt.split("Spending By Category")[1] || "").split("Every Purchase")[0].slice(0, 50) : "-";
    say(`${label.padEnd(21)} | Money: ${/Can't Show/.test(txt) ? `CAN'T SHOW (${err && err.message})` : "shown"} | Object.prototype gained ${J(pe)} | By Tank: ${byTank} | Spending By Category: ${cats}`);
  }
  fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "z5-builtin-names.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.log("FATAL", e && e.stack || e); process.exit(1); });
