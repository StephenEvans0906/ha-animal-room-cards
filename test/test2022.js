// Losses (test2022): the tank page's Livestock tab has Losses once the room has lost any animal in the last 12 months:
// how many, then each cause (older losses are Not Set), for This Tank or All Tanks. Siphon Free sees the counts and
// "⭐ Loss Rate And Chart With Siphon Pro" (opens the Pro sheet); Siphon Pro also sees the loss rate and a 12-month chart.
// A Move Out is not a loss, and losses older than 12 months are left out.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  for (const pro of [false, true]) {
    const h = await boot({ pro }); await seed(h);
    const { R, RA, card } = h;
    const tk = (n) => card()._model().tanks.find((t) => t.name === n);
    const txt = () => { const el = R(".hlloss"); return [...el.querySelectorAll(".kv, .muted, button")].map((kv) => (kv.classList.contains("kv") ? [...kv.children].map((c) => h.sq(c.textContent)).join(" ") : h.sq(kv.textContent))).join(" · "); };
    const page = async (n) => { Object.assign(card()._state, { open: tk(n).uid, ttab: "livestock", modal: null, logSheet: false }); await h.render(); };
    await page("Black Rose");
    assert.ok(!R(".hlloss"), "no losses yet: no section");
    const L = (t, a) => h.send("fish_log", { tank: t, type: "loss", what: "Ember Tetras", ...a });
    await L("Black Rose", { count: 2, date: "2026-12-05", extra: { cause: "disease" } });
    await L("Black Rose", { count: 1, date: "2026-11-20" }); // (an older loss: no cause)
    await L("Black Rose", { count: 1, date: "2025-10-01", extra: { cause: "age" } }); // (over 12 months ago)
    await h.send("fish_log", { tank: "Murder Bowl", type: "added", what: "Cherry Shrimp", count: 20, date: "2026-11-01" });
    await h.send("fish_log", { tank: "Murder Bowl", type: "loss", what: "Cherry Shrimp", count: 3, date: "2026-12-10", extra: { cause: "jumped" } });
    await h.send("fish_move", { from: "Black Rose", to: "Murder Bowl", what: "Ember Tetras", count: 1 }).catch(() => null);
    await h.tick(80);
    assert.ok(h.recs("log").some((x) => x.d.type === "loss" && x.d.move === "out"), "a Move Out was logged");
    await page("Black Rose");
    const sec = R(".hlloss"); assert.ok(sec, "Losses section");
    let t = txt();
    assert.ok(t.includes("Lost In The Last 12 Months 3") && t.includes("Disease 2") && t.includes("Not Set 1"), t);
    assert.ok(!t.includes("Old Age") && !t.includes("Jumped"), `this tank only, last 12 months: ${t}`);
    assert.ok(R('[data-hlscope="tank"]').getAttribute("aria-pressed") === "true", "This Tank picked");
    await h.tap('[data-hlscope="all"]', 80);
    t = txt();
    assert.ok(t.includes("Lost In The Last 12 Months 6") && t.includes("Jumped 3"), `all tanks: ${t}`);
    assert.ok(R('[data-hlscope="all"]').getAttribute("aria-pressed") === "true");
    if (!pro) {
      assert.ok(!R(".hlchart") && !/Loss Rate \d/.test(t), "Free: no rate or chart");
      let why = null; h.w.document.addEventListener("siphon-pro", (e) => { why = e.detail && e.detail.why; });
      await h.tap("#hlpro", 60); assert.strictEqual(why, "losses", "the Pro sheet");
    } else {
      assert.ok(!R("#hlpro"), "Pro: no upsell");
      const st = card()._hlLossStats(card()._model().tanks.filter((x) => !x.archived));
      assert.strictEqual(st.total, 6);
      assert.ok(/Loss Rate \d+%/.test(t), t);
      assert.strictEqual(st.rate, Math.round((100 * 6) / (6 + st.alive)), `rate ${st.rate}`);
      const svg = R(".hlchart"); assert.ok(svg && svg.getAttribute("role") === "img", "chart");
      assert.ok(/Dec 5/.test(svg.getAttribute("aria-label")) && /Nov 1/.test(svg.getAttribute("aria-label")), svg.getAttribute("aria-label"));
      assert.strictEqual(st.months.length, 12); assert.strictEqual(st.months[11].k, "2026-12");
    }
    // a tank with no loss, on This Tank, says so
    await page("Lotl Lounge"); card()._state.hlScope = "tank"; await h.render();
    assert.ok(/No Losses In The Last 12 Months/.test(R(".hlloss").textContent), "none here");
    // Today: an open case shows even when nothing is due
    console.log(`test2022 ok (${pro ? "Pro" : "Free"})`);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
