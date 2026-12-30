// A dead fish is three taps from the tank page (test5934; s-parent, Dec 30 2026: the Livestock rows had no Loss, so she
// went through More › What To Log › Loss, about 6 taps). Each livestock row has Loss: it opens Log Something on Loss for
// that animal with How Many 1, so Livestock › Loss › Log records it and takes the count down. Not on an archived tank.
// Also on the dashboard card (no app layout).
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  for (const layout of [true, false]) {
    const where = layout ? "app" : "dashboard";
    const T = [tank("u-c", "Community 29", { livestock: [{ name: "Neon Tetra", count: 10 }, { name: "Bristlenose Pleco", count: 1 }] }), tank("u-x", "Old Tank", { archived: true, livestock: [{ name: "Guppy", count: 3 }] })];
    const R = await rig({ "fishroom/tanks.json": J(T) }, layout), h = R.h, c = R.c, s = () => c()._state;
    Object.assign(s(), { open: "u-c", modal: null, ttab: "livestock" }); await h.render();
    const btn = h.R('[data-lsloss="Neon Tetra"]');
    assert.ok(btn && btn.getAttribute("aria-label") === "Log A Loss: Neon Tetra" && h.sq(btn.textContent) === "Loss", `${where}: the row has Loss`);
    await h.tap(btn, 120); // tap 2 (tap 1: the Livestock tab)
    assert.strictEqual(h.R("#ev").value, "loss", `${where}: Log Something is on Loss`);
    assert.strictEqual(h.R("#f_what_sel").value, "Neon Tetra", `${where}: that animal is picked`);
    assert.strictEqual(h.R("#f_count").value, "1", `${where}: How Many is 1`);
    if (layout) assert.strictEqual(s().ttab, "log", "app: the Log tab shows it");
    await h.tap("#logbtn", 600); // tap 3
    assert.ok(/Logged/.test(h.toast()), `${where}: ${h.toast()}`);
    const e = h.recs("log").map((x) => x.d).filter((d) => d.type === "loss").pop();
    assert.ok(e && e.what === "Neon Tetra" && +e.count === 1, `${where}: the Loss is saved (${J(e)})`);
    const row = (h.recs("tanks").find((x) => x.uid === "u-c").d.livestock || []).find((x) => x.name === "Neon Tetra");
    assert.strictEqual(+row.count, 9, `${where}: the count went down to 9`);
    // an archived tank has no Loss buttons
    Object.assign(s(), { open: "u-x", ttab: "livestock" }); await h.render();
    assert.ok(!h.R("[data-lsloss]"), `${where}: none on an archived tank`);
    console.log(`ok - ${where}: Livestock › Loss › Log records a death`);
  }
  console.log("test5934 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
