// test6603 (E3 #12, all three cards): a double tap's "Already Saved: … Tap Again To Save Another" notice keeps the Undo of
// the one entry that was saved (the first toast's), and its button now says "Undo It", so it isn't read as taking back a
// second entry. Tapping it removes that one entry, as before; a normal save's toast still says "Undo".
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
(async () => {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.eval(read("app/www/isopodlogic.js"));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "cards/reptile-room-card.js", "cards/isopod-room-card.js"]) w.eval(read(f));
  const seen = [];
  for (const tag of ["fish-room-card", "reptile-room-card", "isopod-room-card"]) {
    const el = w.document.createElement(tag); el._state = el._state || {};
    const undone = []; el._undo = (eid, id) => { undone.push([eid, id]); };
    el.addEventListener("hass-notification", (e) => seen.push(e.detail));
    seen.length = 0;
    el._toastUndo("✅ Logged: Water Change · Finn's Tank · 30%", "todo.log", "e1");
    assert.strictEqual(seen[0].action.text, "Undo", `${tag}: a save's own toast says Undo`);
    let saves = 0; const tap = el._once("wc", async () => { saves++; return true; });
    await tap(); await tap();
    assert.strictEqual(saves, 1, `${tag}: a double tap saves once`);
    const n = seen[seen.length - 1];
    assert.ok(/^Already Saved: .*Tap Again To Save Another$/.test(n.message), `${tag}: the notice (${n.message})`);
    assert.strictEqual(n.action.text, "Undo It", `${tag}: its button says Undo It, the one entry`);
    n.action.action();
    assert.deepStrictEqual(undone, [["todo.log", "e1"]], `${tag}: Undo It takes back that one entry`);
  }
  console.log("test6603 ok: Already Saved's button says Undo It in all three cards");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
