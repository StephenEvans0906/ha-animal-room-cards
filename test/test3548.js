// Kit polish 2 (test3548): Siphon's Money bar has Search, as Corkbark's and Leaflitter's: a round 48px icon button, the
// last in the bar (8px from the edge, as the other bars' last button); a tap opens Transactions with the cursor in its
// search box, and typing there filters the list.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  try {
    const g = {};
    for (const app of R.APPS) { const h = await R.open(b, app, { photos: false }); await h.tab("money"); g[app] = await h.k(".k-bar .k-hbtn[aria-label^=Search]"); assert.ok(g[app] && g[app].w === 48 && g[app].h === 48, `${app}: Search in Money's bar (${JSON.stringify(g[app])})`); await h.close(); }
    R.same("Money Search right", Object.fromEntries(Object.entries(g).map(([a, x]) => [a, x.right]))); R.same("Money Search top", Object.fromEntries(Object.entries(g).map(([a, x]) => [a, x.y])));
    const h = await R.open(b, "siphon", { photos: false }); await h.tab("money"); await h.click("#kmsearch", 900);
    const st = await h.page.evaluate(() => { const r = document.querySelector("fish-room-card").shadowRoot; return { focus: r.activeElement && r.activeElement.id, view: (r.querySelector('[data-mview][aria-selected="true"]') || {}).dataset }; });
    assert.ok(st.focus === "moneyq" && st.view && st.view.mview === "txn", `siphon: Search opens Transactions, cursor in its box (${JSON.stringify(st)})`);
    const n0 = await h.page.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelectorAll(".mrow, .mtx, [data-mrow]").length);
    await h.page.evaluate(() => { const q = document.querySelector("fish-room-card").shadowRoot.getElementById("moneyq"); q.value = "zzqqxx"; q.dispatchEvent(new Event("input", { bubbles: true })); }); await h.wait(700);
    const n1 = await h.page.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelectorAll(".mrow, .mtx, [data-mrow]").length);
    assert.ok(n1 < n0 || n0 === 0, `siphon: typing filters the list (${n0} → ${n1})`);
    assert.deepStrictEqual(h.errors, [], "siphon: no page errors"); await h.close();
  } finally { await b.close(); }
  console.log("ok test3548");
})().catch((e) => { console.error(e); process.exit(1); });
