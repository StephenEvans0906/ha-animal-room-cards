// App kit step 7 (test3461): sheets are the kit's in all three apps (apps/shared/appkit.js). Add (a long form) is full
// screen (.k-full: the whole phone, × at the left, a 22px title in the app's display font, a sticky Cancel / primary footer
// at the bottom, 14px labels, 48px boxes); the + Log button's sheet is a bottom sheet (.k-sheet: the phone's width, at its
// bottom edge, top corners 28, the same × and title). The parts measure the same in the three apps, within 2px.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
  try {
    const g = {};
    for (const app of R.APPS) {
      let h = await R.open(b, app);
      const m = (g[app] = {});
      await h.click(ADD[app], 900);
      m.full = await h.k(".k-full"); m.x = await h.k(".k-full .k-x"); m.title = await h.k(".k-full .k-sheet-title"); m.head = await h.k(".k-full .k-sheet-head");
      m.foot = await h.k(".k-full .k-sheet-foot"); m.btn = await h.k(".k-full .k-sheet-foot button"); m.label = await h.k(".k-full label");
      m.input = await h.k(".k-full input:not([type=checkbox]):not([type=date])");
      assert.ok(m.full && m.x && m.title && m.foot && m.btn && m.label && m.input, `${app}: Add is a kit full-screen sheet with its parts (${JSON.stringify(Object.keys(m).filter((k) => !m[k]))} missing)`);
      assert.ok(m.full.x === 0 && m.full.w === 412 && m.full.y <= 0, `${app}: full screen (${JSON.stringify(m.full)})`);
      assert.ok(m.x.x < m.title.x, `${app}: × at the left of the title`);
      const btns = await h.kAll(".k-full .k-sheet-foot button");
      assert.ok(btns.length === 2 && btns.every((x) => x.h >= 48 && x.radius === `${x.h / 2}px`), `${app}: the footer is Cancel + the primary, 48px pills (${JSON.stringify(btns)})`);
      assert.ok(/Cancel/.test(btns[0].text), `${app}: Cancel first (${btns[0].text})`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
      h = await R.open(b, app);
      await h.click(".k-fab", 900);
      m.sheet = await h.k(".k-sheet"); m.sx = await h.k(".k-sheet .k-x"); m.st = await h.k(".k-sheet .k-sheet-title");
      assert.ok(m.sheet && m.sx && m.st, `${app}: + Log opens a kit bottom sheet`);
      assert.ok(m.sheet.x === 0 && m.sheet.w === 412 && m.sheet.bottom === 0, `${app}: the bottom sheet is at the bottom edge, the phone's width (${JSON.stringify(m.sheet)})`);
      assert.ok(m.sx.x > m.st.x, `${app}: the bottom sheet's × at the right`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    const v = (f) => ({ s: f(g.siphon), c: f(g.corkbark), l: f(g.leaflitter) });
    R.same("× box", v((x) => x.x.w), 0); R.same("× height", v((x) => x.x.h), 0); R.same("× radius", v((x) => x.x.radius), 0);
    assert.strictEqual(g.siphon.x.w, 48);
    R.same("× left", v((x) => x.x.x));
    R.same("title size", v((x) => x.title.fontSize), 0); assert.strictEqual(g.siphon.title.fontSize, "22px");
    R.same("head height", v((x) => x.head.h));
    R.same("footer button height", v((x) => x.btn.h), 0);
    R.same("footer at the bottom", v((x) => x.foot.bottom));
    assert.ok(g.siphon.foot.bottom <= 2, `the footer at the bottom of the phone (${g.siphon.foot.bottom})`);
    R.same("label size", v((x) => x.label.fontSize), 0); assert.strictEqual(g.siphon.label.fontSize, "14px");
    R.same("box height", v((x) => x.input.h)); R.same("box text", v((x) => x.input.fontSize), 0);
    R.same("bottom sheet corner", v((x) => x.sheet.radius), 0); assert.strictEqual(g.siphon.sheet.radius, "28px");
    R.same("bottom sheet ×", v((x) => x.sx.w), 0); R.same("bottom sheet title", v((x) => x.st.fontSize), 0);
  } finally { await b.close(); }
  console.log("ok test3461");
})().catch((e) => { console.error(e); process.exit(1); });
