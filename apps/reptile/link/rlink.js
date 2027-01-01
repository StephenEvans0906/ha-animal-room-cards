// Corkbark's side of the owner-only Home Assistant link (apps/shared/roomlink.js), the same link Siphon has.
// Test builds only: scripts/configure.js puts this file, app/www/haauth.js, app/www/sync.js and apps/shared/roomlink.js
// together into www/link.js, which rapp.js loads on a test build; a store build (REPTILE_RELEASE=1) has no link.js.
// The phone keeps the same todo items as the Reptile Room card (todo.reptiles, todo.reptile_log, todo.reptile_freezer,
// todo.reptile_supplies, todo.reptile_deleted), so records go across whole. Settings (feeding day, payday, retry days)
// stay on the phone; photos go to Home Assistant's media folder (apps/shared/photosync.js, docs/launch/roomapps-photosync.md).
(function () {
  "use strict";
  const W = window;
  const P = (s) => { try { const x = JSON.parse(s); return x && typeof x === "object" && !Array.isArray(x) ? x : null; } catch (e) { return null; } };
  // R: what rapp.js lends the link: { db(), lock(fn), changed(), redraw(), toast(msg), openMore(key), newUid(), testBuild(),
  //    now(), animal(id) (the model's animal), animalShown(id) (redraws when that animal's page is open) }
  function attach(R) {
    const C = W.Capacitor, plugins = (C && C.Plugins) || {};
    const native = !!(C && C.isNativePlatform && C.isNativePlatform());
    const ios = !!(C && C.getPlatform && C.getPlatform() === "ios");
    if (ios) return null; // an iPhone build never has the link (it isn't in its bundle either)
    // deletion records made before the link came (summary "log:<id>", `at`): the card's shape, so both sides read them
    function fixMarkers(d) {
      let n = 0;
      d.lists.deleted = d.lists.deleted.map((it) => {
        const x = P(it.description);
        if (!x || typeof x.deleted === "number" || typeof x.at !== "number" || x.id == null) return it;
        n++;
        const { at, ...rest } = x;
        return { ...it, summary: String(x.id), description: JSON.stringify({ ...rest, id: String(x.id), deleted: at, v: 1 }) };
      });
      return n;
    }
    // the phone's lists, as the sync engine wants a Store
    const store = {
      get lists() { return R.db().lists; },
      get backend() { return R.db().backend; },
      lost: {},
      isEmpty() { const d = R.db(); return Object.keys(d.lists).every((k) => !d.lists[k].length); },
      async applyOps(ops) {
        const d = R.db(), before = d.snapshot();
        try {
          for (const op of ops || []) {
            const arr = d.lists[op.list];
            if (!Array.isArray(arr)) throw new Error(`Unknown list ${op.list}`);
            if (op.op === "add") {
              if (typeof op.summary !== "string" || !op.summary.trim()) throw new Error("An item needs a name");
              arr.push({ uid: R.newUid(), summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) });
              continue;
            }
            const i = arr.findIndex((x) => x.uid === op.uid);
            if (i < 0) throw new Error(`Item not found in ${op.list}`);
            if (op.op === "remove") arr.splice(i, 1);
            else if (op.op === "update") {
              const it = { ...arr[i] };
              if (op.rename != null) it.summary = String(op.rename);
              if (op.description != null) it.description = String(op.description);
              if (op.status) it.status = op.status === "completed" ? "completed" : "needs_action";
              arr[i] = it;
            } else throw new Error(`Unknown change ${op.op}`);
          }
          await d.save();
        } catch (e) { d.restore(before); throw e; }
      },
      async restoreLists(lists) {
        const d = R.db(), before = d.snapshot();
        if (!lists || typeof lists !== "object") throw new Error("That saved copy is damaged");
        for (const k of Object.keys(d.lists)) if (!Array.isArray(lists[k])) throw new Error("That saved copy is damaged");
        try { for (const k of Object.keys(d.lists)) d.lists[k] = lists[k].map((x) => ({ ...x })); await d.save(); }
        catch (e) { d.restore(before); throw e; }
      },
    };
    // photos that came from Home Assistant (or went): the covers and timelines are read again, then the screen redrawn
    async function photosAgain() {
      const X = W.__reptile, d = R.db(); if (!X || !X.photos) { R.redraw(); return; }
      if (X.tl) Object.keys(X.tl).forEach((k) => { delete X.tl[k]; });
      for (const it of d.lists.animals) { const id = (P(it.description) || {}).id; if (!id) continue; const p = await d.photo(id).catch(() => ""); if (p) X.photos[id] = p; else delete X.photos[id]; }
      R.redraw();
    }
    const lock = (fn) => R.lock(async () => { const d = R.db(); if (fixMarkers(d)) await d.save(); return fn(); });
    const skin = { card: "card", head: "sect", muted: "muted small", input: "", btn: "btn", primary: "btn acc", row: "acts", warn: "warn small" };
    const link = W.RoomLink.create({
      app: "corkbark", store, lock, native, ios, plugins,
      toast: (m) => R.toast(m), redraw: () => R.redraw(), onPhoneChanged: () => R.changed(), openScreen: () => R.openMore("sync"),
      testBuild: () => R.testBuild(), hasSamples: () => !!(R.hasSamples && R.hasSamples()),
      // photos (apps/shared/photosync.js): every animal's timeline, to and from Home Assistant's media folder
      photos: () => (W.PhotoSync && R.db().putPhoto ? W.PhotoSync.corkStore(R.db(), () => R.db().lists.animals.map((it) => (P(it.description) || {}).id).filter((x) => typeof x === "string")) : null),
      onPhotosChanged: photosAgain,
    });
    // deletes made on this phone are noted, so the next photo sync removes them from Home Assistant too (even the phone's
    // last photo, which otherwise reads as a wiped phone and is copied back)
    if (W.PhotoSync && W.PhotoSync.watchCork && R.db()) W.PhotoSync.watchCork(R.db(), () => W.PhotoSync.fileState(store.backend), () => link.changed());
    link.delegate(W.document);
    link.start().catch(() => {});
    // the More screen's row and the screen itself (rapp.js draws them only when the link is there)
    // live readings from the sensors an animal names (apps/reptile/link/rlive.js): the animal page's row and the Growth
    // charts; read only, kept in memory (never saved, never synced)
    if (W.CorkbarkLive) {
      link.live = W.CorkbarkLive.create({ read: link.read, signedIn: () => link.signedIn, now: () => (R.now ? R.now() : Date.now()), toast: (m) => R.toast(m), onChange: (id) => { if (R.animalShown) R.animalShown(id); } });
      link.live.delegate(W.document, (id) => (R.animal ? R.animal(id) : null));
    }
    link.title = "Home Assistant";
    link.screen = (appbar) => appbar("Home Assistant", "", true) + `<main>${link.html(skin)}</main>`;
    return link;
  }
  W.CorkbarkLink = { attach };
})();
