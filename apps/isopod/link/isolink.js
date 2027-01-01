// Leaflitter's side of the owner-only Home Assistant link (apps/shared/roomlink.js), the same link Siphon has.
// Test builds only: scripts/build.js puts this file, app/www/haauth.js, app/www/sync.js and apps/shared/roomlink.js
// together into www/link.js, which isoapp.js loads on a test build; a store build (ISO_RELEASE=1) has no link.js.
// The phone's Store keeps the same todo items as the Isopod Grove card (todo.isopods = "tanks", todo.isopod_log,
// todo.isopod_supplies, todo.isopod_deleted), written by the same card code, so records go across whole. Page Settings
// (todo.isopod_notes) and reminders stay on the phone; photos go to Home Assistant's media folder (apps/shared/photosync.js).
(function () {
  "use strict";
  const W = window;
  // A: what isoapp.js lends the link: { store, local (IsoHass), card(), toast, render, changed }
  function attach(A) {
    const C = W.Capacitor, plugins = (C && C.Plugins) || {};
    const native = !!(C && C.isNativePlatform && C.isNativePlatform());
    const ios = !!(C && C.getPlatform && C.getPlatform() === "ios");
    if (ios) return null;
    const onMore = () => { const c = A.card(); const s = c && c._state; return !!(s && s.tab === "more" && !s.open && !s.modal); };
    const skin = { card: "iso-card iso-link", head: "", muted: "muted", input: "", btn: "iso-btn", primary: "iso-btn gold", row: "iso-btns", warn: "muted" };
    const link = W.RoomLink.create({
      app: "leaflitter", store: A.store, lock: (fn) => A.local.run(fn), native, ios, plugins,
      toast: (m) => A.toast(m),
      redraw: () => { if (onMore()) A.render(); },
      onPhoneChanged: () => { A.local.notify(); A.changed(); },
      openScreen: () => { const c = A.card(); if (c && c._state) { c._state.tab = "more"; c._state.open = null; c._state.modal = null; A.render(); } },
      testBuild: () => true, hasSamples: () => !!(A.hasSamples && A.hasSamples()),
      // photos (apps/shared/photosync.js): each colony's and log entry's, to and from Home Assistant's media folder
      photos: () => { const ph = W.ARC && W.ARC.photos; return W.PhotoSync && ph && ph.available() ? W.PhotoSync.arcStore(ph, "leaflitter", (k) => /^(tank|row):iso-/.test(k)) : null; },
      onPhotosChanged: () => { const c = A.card(); if (c) c._phNewest = Object.create(null); A.render(); },
    });
    // deletes made on this phone are noted, so the next photo sync removes them from Home Assistant too (even the phone's
    // last photo, which otherwise reads as a wiped phone and is copied back)
    if (W.PhotoSync && W.PhotoSync.watchArc && W.ARC && W.ARC.photos) W.PhotoSync.watchArc(W.ARC.photos, "leaflitter", () => W.PhotoSync.fileState(A.store.backend), () => link.changed());
    link.section = () => link.html(skin);
    link.delegate(W.document);
    link.start().catch(() => {});
    return link;
  }
  W.LeaflitterLink = { attach };
})();
