// App kit step 2 (test3411): the toast is the kit's .k-toast in all three apps (Corkbark's dark snackbar with an Undo text
// button): the same box (height, side margins, bottom offset), radius and font size within 2px; its place is just above
// the + Log button (test3414 checks it never covers it); Undo is a 48px target in the accent color; with a sheet open it stays at the bottom
// (never jumps to the top) and the sheet ends above it; a tap on the message puts it away; a toast still confirms.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
  try {
    const all = await R.openAll(b);
    const t = {}, u = {}, low = {};
    for (const [app, h] of Object.entries(all)) {
      await h.toast("✅ Saved: Test", true);
      t[app] = await h.k(".k-toast");
      assert.ok(t[app], `${app}: the toast is a .k-toast`);
      u[app] = await h.k(".k-toast button");
      assert.ok(u[app] && u[app].h >= 48 && u[app].w >= 48 && /Undo/.test(u[app].text), `${app}: Undo is a 48px text button (${JSON.stringify(u[app])})`);
      assert.strictEqual(u[app].bg, "rgba(0, 0, 0, 0)", `${app}: Undo has no fill (a text button)`);
      // (its place: the tab bar 64 + 16 + the 56 + Log button + 12 above the gesture bar; test3414 checks it clears + Log once
      // the tab bar is 64 in every app)
      assert.strictEqual(t[app].bottom, R.INSETS.b + 64 + 16 + 56 + 12, `${app}: the toast's place above + Log (bottom ${t[app].bottom})`);
      assert.strictEqual(t[app].border, "0px", `${app}: no border`);
      // a tap on the message puts it away
      await h.page.evaluate(() => { const s = window.__deep(".k-toast > span")[0]; s.click(); });
      await h.wait(300);
      assert.ok(!(await h.k(".k-toast")), `${app}: a tap on the message puts the toast away`);
      // with a sheet open: at the bottom, not the top
      await h.click(ADD[app], 900);
      await h.toast("✅ Saved: Test", true);
      low[app] = await h.k(".k-toast");
      assert.ok(low[app], `${app}: the toast shows over a sheet`);
      assert.ok(low[app].bottom <= R.INSETS.b + 14 && low[app].y > 600, `${app}: with a sheet open the toast stays at the bottom (bottom ${low[app].bottom}, y ${low[app].y})`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    R.same("toast height", { s: t.siphon.h, c: t.corkbark.h, l: t.leaflitter.h });
    R.same("toast left", { s: t.siphon.x, c: t.corkbark.x, l: t.leaflitter.x });
    R.same("toast width", { s: t.siphon.w, c: t.corkbark.w, l: t.leaflitter.w });
    R.same("toast bottom offset", { s: t.siphon.bottom, c: t.corkbark.bottom, l: t.leaflitter.bottom });
    R.same("toast radius", { s: t.siphon.radius, c: t.corkbark.radius, l: t.leaflitter.radius }, 0);
    R.same("toast font size", { s: t.siphon.fontSize, c: t.corkbark.fontSize, l: t.leaflitter.fontSize }, 0);
    R.same("Undo height", { s: u.siphon.h, c: u.corkbark.h, l: u.leaflitter.h });
    R.same("toast bottom offset over a sheet", { s: low.siphon.bottom, c: low.corkbark.bottom, l: low.leaflitter.bottom });
    assert.strictEqual(t.siphon.radius, "12px", "the kit's toast radius is 12");
    await R.closeAll(all);
  } finally { await b.close(); }
  console.log("test3411 passed: one dark snackbar in all three apps, above + Log, at the bottom over a sheet, tap to dismiss");
})().catch((e) => { console.error(e); process.exit(1); });
