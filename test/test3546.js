// Kit polish 2 (test3546): long Add / Edit forms use Siphon's collapsible sections in all three apps (details.k-fsect,
// the kit's look; Siphon's own details.esect): Corkbark's Add and Edit Animal (Basics, Feeding, More Details), Leaflitter's
// Edit Bin (Basics, Bin, Care Schedule, Care Targets); Leaflitter's short Add A Colony stays flat. A section closed stays
// closed when the form is drawn again, and the fields still save (Corkbark: a new name from Basics).
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const secs = (h) => h.page.evaluate(() => window.__deep("details.k-fsect, details.esect").filter(window.__vis).map((d) => ({ k: d.dataset.ksec || d.dataset.esec, open: d.open, h: Math.round(d.querySelector("summary").getBoundingClientRect().height), bg: getComputedStyle(d).backgroundColor, radius: getComputedStyle(d).borderTopLeftRadius })));
  try {
    // Siphon (the model)
    let h = await R.open(b, "siphon", { photos: false }); await h.click("[data-open]", 900); await h.click("#editbtn", 900);
    const sp = await secs(h); assert.ok(sp.length >= 2, `siphon: Edit Tank has its sections (${JSON.stringify(sp)})`); await h.close();
    // Corkbark
    h = await R.open(b, "corkbark", { photos: false }); await h.click("[data-act=addanimal]", 900);
    let s = await secs(h); assert.deepStrictEqual(s.map((x) => x.k), ["basics", "feeding", "more"], `corkbark: Add Animal sections (${JSON.stringify(s)})`);
    assert.ok(s[0].open && s[1].open && !s[2].open, "corkbark: Basics and Feeding open, More Details closed");
    assert.ok(Math.abs(s[0].h - sp[0].h) <= 2 && s[0].radius === sp[0].radius, `corkbark: Siphon's section heading and corners (${JSON.stringify([s[0], sp[0]])})`);
    await h.page.evaluate(() => { const d = document.querySelector('details.k-fsect[data-ksec="feeding"] > summary'); d.click(); }); await h.wait(200);
    await h.page.evaluate(() => document.querySelector("#sheethost [data-act=close], #sheethost .k-x").click()); await h.wait(500);
    await h.click("[data-act=animal]", 900); await h.click("[data-act=editanimal]", 900);
    s = await secs(h); assert.ok(s.find((x) => x.k === "feeding") && !s.find((x) => x.k === "feeding").open, "corkbark: Feeding closed stays closed on the next form");
    await h.page.evaluate(() => { const i = document.getElementById("a_name") || document.querySelector('#sheethost details[data-ksec="basics"] input'); i.value = "Noodle Renamed"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    await h.page.evaluate(() => { const b = [...document.querySelectorAll("#sheethost .k-sheet-foot button")].pop(); b.click(); }); await h.wait(900);
    assert.ok(await h.page.evaluate(() => window.__reptile.model.active.some((a) => a.name === "Noodle Renamed")), "corkbark: a name typed in Basics saves");
    assert.deepStrictEqual(h.errors, [], "corkbark: no page errors"); await h.close();
    // Leaflitter
    h = await R.open(b, "leaflitter", { photos: false }); await h.click("#addbtn", 900);
    s = await secs(h); assert.strictEqual(s.length, 0, "leaflitter: Add A Colony (6 fields) stays flat");
    await h.page.evaluate(() => window.__deep("#close")[0].click()); await h.wait(800); // (past the 600 ms double-tap guard: isolayout.js TAP_THROUGH_MS)
    await h.click("[data-open]", 900); await h.click("#editbtn", 900);
    s = await secs(h); assert.deepStrictEqual(s.map((x) => x.k), ["basics", "bin", "schedule", "targets"], `leaflitter: Edit Bin sections (${JSON.stringify(s)})`);
    assert.ok(Math.abs(s[0].h - sp[0].h) <= 2 && s[0].radius === sp[0].radius, "leaflitter: Siphon's section heading and corners");
    await h.page.evaluate(() => window.__deep('details.k-fsect[data-ksec="targets"] > summary')[0].click()); await h.wait(200);
    await h.page.evaluate(() => document.querySelector("isopod-room-card")._render()); await h.wait(400);
    s = await secs(h); assert.ok(!s.find((x) => x.k === "targets").open && s.find((x) => x.k === "basics").open, "leaflitter: Care Targets closed stays closed when the form is drawn again");
    assert.deepStrictEqual(h.errors, [], "leaflitter: no page errors"); await h.close();
  } finally { await b.close(); }
  console.log("ok test3546");
})().catch((e) => { console.error(e); process.exit(1); });
