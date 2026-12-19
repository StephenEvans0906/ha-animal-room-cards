// The full-screen photo viewer: Back, Escape and focus.
// 1. App (Android Back): closes the viewer first, then the popup (the recent fix).
// 2. Dashboard (browser Back, no ARC.appBack): Back closes the tank popup underneath, the viewer stays on screen.
// 3. Escape after tapping ‹ / › / Delete: the viewer redraws its buttons with innerHTML, the focused button is gone,
//    focus falls to <body>, and Escape no longer reaches the viewer (or the card).
// 4. Closing the viewer leaves focus on <body> (not back on the photo that opened it).
const { J, tick, rec, IMG, boot, bootApp } = require("./h.js");
const tank = () => rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] });
(async () => {
  // 1. the app
  {
    const files = { "fishroom/tanks.json": J([tank()]) };
    const { w, $, listeners } = await bootApp(files);
    await w.ARC.photos.restore([{ key: "tank:ta", at: 1, data: IMG(1) }, { key: "tank:ta", at: 2, data: IMG(2) }]);
    const card = w.document.querySelector("fish-room-card"); const R = card.shadowRoot;
    [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Main 40")).click(); await tick(120);
    R.querySelector('[data-thumb="tank:ta"]').click(); await tick(80);
    const open1 = !!R.getElementById("phv");
    listeners.backButton(); await tick();
    const afterBack1 = { viewer: !!R.getElementById("phv"), popup: !!R.getElementById("ov") };
    listeners.backButton(); await tick();
    console.log("1 app:", J({ viewerOpened: open1, afterFirstBack: afterBack1, afterSecondBack: { viewer: !!R.getElementById("phv"), popup: !!R.getElementById("ov") } }));
  }
  // 2. the dashboard: browser Back
  {
    const h = await boot({ tanks: [tank()] });
    await h.w.ARC.photos.restore([{ key: "tank:ta", at: 1, data: IMG(1) }]);
    await h.open("Main 40"); await tick(80);
    h.R.querySelector('[data-thumb="tank:ta"]').click(); await tick(80);
    const pushed = h.w.history.state;
    h.w.history.back(); await tick(150);
    console.log("2 dashboard:", J({ historyEntryWhileOpen: pushed, afterBack: { viewer: !!h.R.getElementById("phv"), popup: !!h.R.getElementById("ov") } }));
  }
  // 3 + 4. Escape after tapping a viewer button; focus after close
  {
    const h = await boot({ tanks: [tank()] });
    await h.w.ARC.photos.restore([{ key: "tank:ta", at: 1, data: IMG(1) }, { key: "tank:ta", at: 2, data: IMG(2) }]);
    await h.open("Main 40"); await tick(80);
    const thumb = h.R.querySelector('[data-thumb="tank:ta"]'); thumb.focus();
    thumb.click(); await tick(80);
    const v = h.R.getElementById("phv");
    const focusOnOpen = h.R.activeElement === v;
    const next = v.querySelector('[data-pv="next"]'); next.focus(); next.click(); await tick();
    const ae = h.R.activeElement; const docAe = h.w.document.activeElement;
    // a real key press goes to the focused element (here: body)
    (ae || docAe).dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })); await tick();
    const afterEsc = { viewer: !!h.R.getElementById("phv"), popup: !!h.R.getElementById("ov") };
    console.log("3 escape after ›:", J({ viewerFocusedOnOpen: focusOnOpen, focusAfterTap: ae ? ae.outerHTML.slice(0, 40) : `document: <${docAe.tagName}>`, afterEscape: afterEsc }));
    // close with ✕ and see where focus is
    h.R.getElementById("phv").querySelector('[data-pv="close"]').click(); await tick();
    const ae2 = h.R.activeElement;
    console.log("4 focus after ✕:", ae2 ? ae2.outerHTML.slice(0, 60) : `document: <${h.w.document.activeElement.tagName}>`, "| the photo that opened it:", thumb.isConnected ? "still on the page" : "redrawn");
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
