// Leaflitter Share Colony (test1353): the image's display list (Square 1080 × 1080 and Story 1080 × 1920; the photo whole,
// never cropped, on a blurred copy of itself; name, species + morph, "About 150", bin size, age and start, Bred Since,
// Made With Leaflitter), Show Count off hides the count, the sheet from a colony page (preview, layout, count toggle,
// bin size kept per colony), Share through the phone's share sheet with a toast, a failure toast, Back to the colony.
const { boot, tick, check, done } = require("./iso-boot.js");
const { seed } = require("./test1350.js");
const PHOTO = "data:image/png;base64,iVBORw0KGgo=";

(async () => {
  const t = await boot();
  const { w } = t, X = w.ARC.ISOCHARTS;
  const F = { name: "Dairy Cow #2", species: "Porcellio Laevis · Dairy Cow", sci: "Porcellio laevis", count: 150, started: "2025-03-10", bred: "2025-06-01", photo: PHOTO, photoW: 1000, photoH: 2000 };
  for (const layout of ["square", "story"]) {
    const L = X.build(F, { layout, size: "32 qt", today: "2026-12-24" });
    check(L.w === 1080 && L.h === (layout === "story" ? 1920 : 1080), `${layout}: ${L.w} × ${L.h}`);
    const whole = L.ops.find((o) => o.k === "image" && o.fit === "whole"), cover = L.ops.find((o) => o.k === "image" && o.fit === "cover");
    check(!!whole && Math.abs(whole.w / whole.h - 0.5) < 0.01 && whole.x >= cover.x && whole.y >= cover.y && whole.x + whole.w <= cover.x + cover.w + 1 && whole.y + whole.h <= cover.y + cover.h + 1, `${layout}: the whole photo, its own shape, inside the frame`);
    const txt = L.ops.filter((o) => o.k === "text").map((o) => o.s);
    for (const want of ["Dairy Cow #2", "Porcellio Laevis · Dairy Cow", "About 150", "32 qt", layout === "story" ? "1 Year 9 Months" : "1 Yr 9 Mo", "Since Mar 2025", "Jun 2025", "Bred Since", "🍂 Made With Leaflitter"]) check(txt.includes(want), `${layout}: shows ${want}`);
    check(L.ops.filter((o) => o.k === "text").every((o) => o.x >= 0 && o.x <= L.w && o.y > 0 && o.y <= L.h), `${layout}: all text on the image`);
    const sv = X.svg(L, PHOTO);
    check(/data-fit="whole"[^>]*preserveAspectRatio="xMidYMid meet"/.test(sv) && /<svg[^>]+width="1080"/.test(sv), `${layout}: SVG has the whole photo`);
  }
  const hid = X.build(F, { layout: "square", showCount: false }).ops.filter((o) => o.k === "text").map((o) => o.s);
  check(!hid.includes("About 150") && !hid.includes("Isopods"), "Show Count off: no count on the image");
  const nop = X.build({ name: "<b>Bad</b> & Co" }, {});
  check(!nop.ops.some((o) => o.k === "image") && /&lt;b&gt;Bad&lt;\/b&gt; &amp; Co/.test(X.svg(nop)), "no photo: drawn background; text is escaped");
  check(X.build({ name: "x".repeat(200) }, {}).ops.find((o) => o.s && o.s.endsWith("…")), "a long name is shortened to fit");
  check(X.ageText("2026-12-01", "2026-12-24") === "3 Weeks" && X.ageText("2026-10-24", "2026-12-24") === "2 Months" && X.ageText("2024-12-24", "2026-12-24") === "2 Years", "age words");

  // the sheet, from a colony page
  await seed(t, [["isopod_add", { species: "Dairy Cow", count: "150" }, "2025-03-10"], ["isopod_log", { species: "Dairy Cow", event: "Mancae Spotted", date: "2025-06-01" }, "2025-06-01"]]);
  await t.click('[data-open="Dairy Cow"]');
  check(!!t.$("#isochshare"), "the colony page has Share Colony");
  await t.click("#isochshare");
  const ov = () => t.$("#isochov");
  check(!!ov() && /Share Colony/.test(t.$("#isochov .mtitle").textContent) && !t.$("#ov"), "Share Colony opens over the page");
  const prev = () => decodeURIComponent(t.$(".isoch-prev img").getAttribute("src").replace(/^data:image\/svg\+xml;charset=utf-8,/, ""));
  check(/About 150/.test(prev()) && /Bred Since/.test(prev()) && /Made With Leaflitter/.test(prev()) && /height="1080"/.test(prev()), "the preview: a Square with the count");
  await t.click('[data-isochlay="story"]');
  check(/height="1920"/.test(prev()) && t.$('[data-isochlay="story"]').getAttribute("aria-pressed") === "true", "Story");
  const cb = t.$("#isochcount"); cb.checked = false; cb.dispatchEvent(new w.Event("change", { bubbles: true })); await tick(60);
  check(!/About 150/.test(prev()) && t.toast() === "Count Hidden On The Image", "Show Count off hides it (and says so)");
  t.type("#isochsize", "10 gal"); await tick(60);
  check(/10 gal/.test(prev()) && /Bin Size/.test(prev()), "Bin Size on the image");
  check(JSON.parse(w.localStorage.getItem(`isopod/share/${t.bins().find((b) => b.name === "Dairy Cow").d.id}`)).size === "10 gal", "kept for this colony");
  // a photo (the colony's cover) shows whole
  t.card._state.isoChShare.photo = PHOTO; t.card._state.isoChShare.photoW = 800; t.card._state.isoChShare.photoH = 600; t.card._render();
  check(/data-fit="whole"/.test(prev()), "the cover photo, whole");
  // Share: this test phone can't draw (jsdom has no canvas): a failure toast
  w.Image = class { set src(v) { setTimeout(() => this.onerror && this.onerror(), 1); } };
  w.HTMLCanvasElement.prototype.getContext = () => null;
  await t.click("#isochgo", 120);
  check(/^⚠️ Couldn't Share The Image/.test(t.toast()), `no canvas: ${t.toast()}`);
  // with a canvas: the share sheet
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  w.HTMLCanvasElement.prototype.getContext = () => ctx;
  w.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,AAAA";
  w.Image = class { set src(v) { this.width = this.naturalWidth = 800; this.height = this.naturalHeight = 600; setTimeout(() => this.onload && this.onload(), 1); } };
  await t.click("#isochgo", 150);
  const sh = t.shared.find((x) => x.share), file = t.shared.find((x) => /^share\/leaflitter-dairy-cow-story\.png$/.test(x.name || ""));
  check(!!file && file.data === "AAAA" && sh && sh.share.dialogTitle === "Share Colony", "the PNG goes to the share sheet");
  check(t.toast() === "✅ Shared Dairy Cow", `toast: ${t.toast()}`);
  await t.back();
  check(!ov() && !!t.$("#ov") && t.card._state.open === "Dairy Cow", "Back goes back to the colony");
  // opened again: the choices kept
  await t.click("#isochshare");
  check(/height="1920"/.test(prev()) && /10 gal/.test(prev()) && !/About 150/.test(prev()), "choices kept for the colony");
  await t.click("#isochx");
  check(!ov() && t.card._state.open === "Dairy Cow", "✕ goes back to the colony too");
  check(!/\btick/i.test(require("fs").readFileSync(require("path").join(__dirname, "../apps/isopod/src/isocharts.js"), "utf8")), "no tick wording");
  done("test1353");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
