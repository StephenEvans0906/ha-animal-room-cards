// test3602 (R11 finding 8): the jsdom rigs boot the apps the way a phone does, with the shared look kit
// (apps/shared/appkit.js) loaded: test/app-boot.js (Siphon), test/iso-boot.js and test/d9leaf.js (Leaflitter),
// test/reptile-app-rig.js (Corkbark). Each draws the kit's tab bar, and its card (Siphon, Leaflitter) has the kit mounted.
const assert = require("assert");
(async () => {
  {
    const h = await require("./app-boot.js").boot();
    assert.ok(h.w.APPKIT && h.w.APPKIT.mounted(h.root()), "app-boot: the kit is loaded and mounted on the card");
    assert.ok(h.$("appnav").querySelector(".k-nav-in") && h.R(".k-bar"), "app-boot: the kit's tab bar and header");
    const old = await require("./app-boot.js").boot({ kit: false });
    assert.ok(!old.w.APPKIT, "app-boot: kit: false still boots the old look (for a test that needs it)");
    console.log("ok - app-boot");
  }
  {
    const a = await require("./iso-boot.js").boot();
    assert.ok(a.w.APPKIT && a.w.APPKIT.mounted(a.sr()), "iso-boot: the kit is loaded and mounted on the card");
    assert.ok(a.$(".k-bar") || a.w.document.querySelector(".k-nav, .k-bar"), "iso-boot: the kit's parts are drawn");
    console.log("ok - iso-boot");
  }
  {
    const a = await require("./d9leaf.js").app();
    assert.ok(a.w.APPKIT && a.w.APPKIT.mounted(a.sr()), "d9leaf: the kit is loaded");
    console.log("ok - d9leaf");
  }
  {
    const a = await require("./reptile-app-rig.js").boot();
    assert.ok(a.w.APPKIT && a.$(".k-nav, .k-bar"), "reptile-app-rig: the kit is loaded and drawn");
    console.log("ok - reptile-app-rig");
  }
  console.log("test3602 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
