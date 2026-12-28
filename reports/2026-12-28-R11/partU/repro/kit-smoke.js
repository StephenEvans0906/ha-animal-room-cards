// R11 part U: does each jsdom boot this part uses run the shared look (window.APPKIT, the kit's tab bar), with no page error?
//   REPO=<checkout> node kit-smoke.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU");
(async () => {
  const L = require("./lib.js");
  const s = await L.boot({ read: L.newReader() });
  const sr = s.R();
  console.log(`Siphon: APPKIT ${!!s.w.APPKIT}; .k-nav ${!!(s.w.document.querySelector(".k-nav") || (sr && sr.querySelector(".k-nav")))}; k-* parts in card ${sr ? sr.querySelectorAll("[class*='k-']").length : 0}; errors ${JSON.stringify(s.errors)}`);
  const C = require("./cork-lib.js");
  const c = await C.boot(REPO);
  console.log(`Corkbark: APPKIT ${!!c.w.APPKIT}; .k-nav ${!!c.$(".k-nav")}; k-* parts ${c.$$("[class*='k-']").length}; errors ${JSON.stringify(c.errors)}`);
  const B = require("./iso-kit.js")(REPO);
  const l = await B.boot({});
  console.log(`Leaflitter: APPKIT ${!!l.w.APPKIT}; .k-nav ${!!(l.w.document.querySelector(".k-nav") || l.$(".k-nav"))}; k-* parts ${l.$$("[class*='k-']").length}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
