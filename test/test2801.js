// Duet D7 #4 and #9 (campaign 3): the Tank Journal leaves sellers' names out like buyers' (only the platform, or a move,
// goes in the Arrivals From column), and a broken label link (bad encoding, no id, characters a label never has) says
// "⚠️ That Label's Link Is Damaged" in Corkbark and Leaflitter instead of doing nothing; other links are still left alone.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // ---- Tank Journal: no seller names ----
  {
    const w = new JSDOM("", { runScripts: "outside-only" }).window; w.eval(read("cards/journal.js"));
    const J = w.ARC.journal;
    const logs = [
      { id: "a1", type: "added", what: "Neon Tetra", count: 12, price: 24, seller: "Zqseller Ames", platform: "Facebook", date: "2026-02-01", sortKey: 1 },
      { id: "a2", type: "added", what: "Kuhli Loach", count: 3, seller: "Jo From The Club", date: "2026-03-01", sortKey: 2 },
      { id: "s1", type: "sale", what: "Neon Tetra", count: 2, price: 6, buyer: "Zqbuyer Quill", platform: "Club Auction", date: "2026-04-01", sortKey: 3 },
    ];
    const data = { tanks: [{ id: "j", name: "The Jungle", group: "Fish", volGal: 29, logs, livestock: [{ name: "Neon Tetra", count: 10 }], params: [] }], money: [], today: "2026-12-20" };
    const F = J.facts(data, { period: "year" }).tanks[0];
    assert.deepStrictEqual(F.arrivals.map((a) => a.from), ["Facebook", ""], "Arrivals From: the platform only");
    const out = J.make(data, { period: "year" }), text = Buffer.from(out.bin).toString("latin1");
    assert.ok(/Facebook/.test(text) && /Neon Tetra/.test(text), "the PDF has the arrival and its platform");
    assert.ok(!/Zqseller|Jo From The Club|Zqbuyer/.test(text), "no seller or buyer name in the PDF");
  }
  // ---- Corkbark ----
  {
    const R = require("./reptile-app-rig.js"), { seed, animal } = require("./breed-rig.js");
    const A = await R.boot(seed({ animals: [animal("Luna", { group: "snake" })], settings: {} })), W = A.w;
    const t = () => W.document.getElementById("toastmsg").textContent;
    for (const u of ["corkbark://a/%E0%A4%A", "corkbark://a/", "corkbark://"]) {
      W.document.getElementById("toastmsg").textContent = "";
      assert.strictEqual(W.__reptileOpenLink(u), true, `${u} handled`); await sleep(30);
      assert.strictEqual(t(), "⚠️ That Label's Link Is Damaged", `${u}: "${t()}"`);
    }
    W.document.getElementById("toastmsg").textContent = "";
    assert.strictEqual(W.__reptileOpenLink("corkbark://a/nobody"), true); await sleep(30);
    assert.strictEqual(t(), "⚠️ That Label's Animal Isn't On This Phone", "an unknown id keeps its own message");
    W.document.getElementById("toastmsg").textContent = "";
    assert.strictEqual(W.__reptileOpenLink("https://example.com/a/luna"), false, "another link is left alone"); await sleep(30);
    assert.strictEqual(t(), "", "no toast for another link");
  }
  // ---- Leaflitter ----
  {
    const ISO = require("./iso-boot.js"), a = await ISO.boot();
    const t = () => a.toast();
    const clear = () => { const el = a.w.document.getElementById("toasttext") || a.w.document.getElementById("toastmsg"); if (el) el.textContent = ""; };
    for (const u of ["leaflitter://colony/%E0%A4%A", "leaflitter://colony/", "leaflitter://colony/%3Cscript%3E", "leaflitter://colony/" + "x".repeat(81), "https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/c/#"]) {
      clear();
      assert.strictEqual(a.w.IsoApp.openLink(u), true, `${u.slice(0, 60)} handled`); await ISO.tick(30);
      assert.ok(/That Label's Link Is Damaged/.test(t()), `${u.slice(0, 60)}: "${t()}"`);
    }
    clear();
    assert.strictEqual(a.w.IsoApp.openLink("leaflitter://colony/bin-nope"), true); await ISO.tick(30);
    assert.ok(/Colony Isn't On This Phone/.test(t()), "an unknown id keeps its own message");
    clear();
    assert.strictEqual(a.w.IsoApp.openLink("com.example.app://auth-callback?code=1"), false, "another link is left alone");
    assert.strictEqual(a.w.IsoApp.openLink("https://example.com/leaflitterx"), false);
  }
  console.log("test2801 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
