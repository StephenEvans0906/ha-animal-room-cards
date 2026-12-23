// First Five Minutes (test491): setup step 2's Popular Picks (one tap adds a species, by the kind picked) and How Many
// (number pad, optional). A counted pick becomes the tank's row with its species and that number, through one Added entry
// dated today (counts come from the log); an uncounted pick stays Not Counted; a bad How Many is refused before anything
// is saved.
const assert = require("assert");
const { boot, tick, titleCaseBad } = require("./onb-boot");
async function toStep2(e, name) {
  e.R("guidestart").click(); await tick();
  if (name) e.R("gd_name").value = name;
  e.R("gdnext").click(); await tick();
}
(async () => {
  {
    const e = await boot({});
    await toStep2(e, "Living Room");
    const R = e.root();
    const picks = () => [...R.querySelectorAll("[data-gdpick]")].map((b) => b.dataset.gdpick);
    assert.deepStrictEqual(picks(), ["neon-tetra", "guppy", "betta", "bronze-cory", "neocaridina-shrimp", "nerite-snail"], "no kind: the general picks");
    R.querySelector('[data-gdkind="shrimp"]').click(); await tick();
    assert.ok(picks().includes("amano-shrimp") && /Popular For Shrimp/.test(R.textContent), "by the kind picked");
    R.querySelector('[data-gdkind="community"]').click(); await tick();
    R.querySelector('[data-gdpick="neon-tetra"]').click(); await tick();
    assert.ok(!picks().includes("neon-tetra"), "a picked one leaves the picks");
    const cnt = R.querySelector('[data-gdcnt="neon-tetra"]');
    assert.ok(cnt, "How Many for it");
    assert.strictEqual(cnt.getAttribute("inputmode"), "numeric", "number pad");
    assert.strictEqual(R.activeElement, cnt, "the keyboard goes to How Many");
    cnt.value = "10"; cnt.dispatchEvent(new e.w.Event("input"));
    R.querySelector('[data-gdpick="otocinclus"]').click(); await tick(); // not counted
    assert.strictEqual(R.querySelector('[data-gdcnt="neon-tetra"]').value, "10", "a redraw keeps what was typed");
    // a search pick also gets How Many
    R.getElementById("gd_spq").value = "harlequin"; R.getElementById("gd_spq").dispatchEvent(new e.w.Event("input"));
    R.querySelector('[data-gdsp="harlequin-rasbora"]').click(); await tick();
    assert.strictEqual(R.activeElement, R.querySelector('[data-gdcnt="harlequin-rasbora"]'), "search pick: How Many next");
    R.querySelector('[data-gdspx="harlequin-rasbora"]').click(); await tick();
    assert.ok(!R.querySelector('[data-gdcnt="harlequin-rasbora"]'), "✕ removes it");
    assert.deepStrictEqual(titleCaseBad(R.getElementById("ov")), [], "Title Case");
    e.R("gdnext").click(); await tick();
    R.querySelector('[data-gdvol="20"]').click(); e.R("gdnext").click(); await tick(600);
    const t = e.recs("tanks")[0].d;
    const neon = t.livestock.find((x) => x.name === "Neon Tetra"), oto = t.livestock.find((x) => x.name === "Otocinclus");
    assert.strictEqual(t.livestock.length, 2, "one row each, no duplicates: " + JSON.stringify(t.livestock));
    assert.ok(neon && neon.count === 10 && neon.species === "neon-tetra", "counted: " + JSON.stringify(neon));
    assert.ok(oto && oto.count == null && oto.species === "otocinclus", "not counted: " + JSON.stringify(oto));
    const log = e.recs("log").map((x) => x.d);
    assert.strictEqual(log.length, 1, "one Added entry");
    assert.ok(log[0].type === "added" && log[0].what === "Neon Tetra" && +log[0].count === 10 && log[0].tankId === t.id && log[0].date === e.w.ARC.todayStr(), JSON.stringify(log[0]));
    assert.ok(/Saved Living Room · 10 Neon Tetra$/.test(e.toast()), e.toast());
    assert.ok(/10 Neon Tetra/.test(e.R("ov").textContent) && /Livestock/.test(e.R("ov").textContent), "the Ready screen lists them");
  }
  {
    // a bad How Many (one that got past the box): refused on step 2, nothing saved; 0 is Not Counted
    const e = await boot({});
    await toStep2(e, "Bad Count");
    const R = e.root(), g = e.card()._state.gd;
    R.querySelector('[data-gdpick="guppy"]').click(); await tick();
    R.querySelector('[data-gdpick="betta"]').click(); await tick();
    // typed as is (never quietly changed: "2.5" isn't 25), refused on Next
    const typeIn = (id, v) => { const b = R.querySelector(`[data-gdcnt="${id}"]`); b.value = v; b.dispatchEvent(new e.w.Event("input")); };
    typeIn("guppy", "2.5"); typeIn("betta", "0");
    assert.strictEqual(R.querySelector('[data-gdcnt="guppy"]').value, "2.5", "kept as typed");
    e.R("gdnext").click(); await tick(); e.R("gdnext").click(); await tick(400);
    assert.ok(e.recs("tanks").length === 0 && g.step === 1 && /How Many Guppy: Use a whole number/.test(e.toast()), "2.5 refused: " + e.toast());
    typeIn("guppy", "-3"); e.R("gdnext").click(); await tick(); e.R("gdnext").click(); await tick(400);
    assert.ok(e.recs("tanks").length === 0 && g.step === 1, "-3 refused");
    g.cnt = { guppy: "12x", betta: "0" }; await e.render();
    e.R("gdnext").click(); await tick(); e.R("gdnext").click(); await tick(400);
    assert.strictEqual(e.recs("tanks").length, 0, "nothing saved");
    assert.strictEqual(g.step, 1, "back on step 2");
    assert.ok(/How Many Guppy: Use a whole number up to 9999, or leave it blank/.test(e.toast()), e.toast());
    const box = () => e.root().querySelector('[data-gdcnt="guppy"]');
    assert.strictEqual(box().value, "12x", "what was typed is still there to fix");
    box().value = "99999"; e.R("gdnext").click(); await tick(); e.R("gdnext").click(); await tick(400);
    assert.strictEqual(e.recs("tanks").length, 0, "too many: refused");
    box().value = "3"; e.R("gdnext").click(); await tick(); e.R("gdnext").click(); await tick(600);
    const t = e.recs("tanks")[0].d;
    assert.ok(t.livestock.find((x) => x.name === "Guppy").count === 3 && t.livestock.find((x) => x.name === "Betta").count == null, JSON.stringify(t.livestock));
    assert.strictEqual(e.recs("log").length, 1);
  }
  console.log("test491 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test491", err); process.exit(1); });
