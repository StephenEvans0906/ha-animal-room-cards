// N1R: the viewer on the dashboard (browser Back), Escape after tapping its buttons, focus on close, Tab inside it.
const { J, tick, rec, IMG2, boot2 } = require("./h2.js");
const tank = () => rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] });
const desc = (h) => { const a = h.R.activeElement; return a ? (a.id === "phv" ? "viewer box" : a.dataset.pv ? `viewer ${a.dataset.pv}` : a.dataset.thumb ? `thumb ${a.dataset.thumb}` : a.outerHTML.slice(0, 40)) : `document <${h.w.document.activeElement.tagName}>`; };
const key = (h, k, shift) => { const el = h.R.activeElement || h.w.document.activeElement; el.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: k, shiftKey: !!shift, bubbles: true, composed: true, cancelable: true })); };
(async () => {
  // dashboard: Back twice
  {
    const h = await boot2({ tanks: [tank()] });
    await h.w.ARC.photos.restore([{ key: "tank:ta", at: 1, data: IMG2(1) }]);
    await h.open("Main 40"); await tick(80);
    h.R.querySelector('[data-thumb="tank:ta"]').click(); await tick(80);
    const len0 = h.w.history.length;
    h.w.history.back(); await tick(150);
    const s1 = { viewer: !!h.R.getElementById("phv"), popup: !!h.R.getElementById("ov"), state: h.w.history.state, focus: desc(h) };
    h.w.history.back(); await tick(150);
    const s2 = { viewer: !!h.R.getElementById("phv"), popup: !!h.R.getElementById("ov") };
    console.log("dashboard Back:", J({ historyLength: len0, afterBack1: s1, afterBack2: s2 }));
  }
  // Escape after › / after the first Delete tap; focus after ✕ and after Escape; Tab stays inside
  {
    const h = await boot2({ tanks: [tank()] });
    await h.w.ARC.photos.restore([1, 2, 3].map((i) => ({ key: "tank:ta", at: i, data: IMG2(i) })));
    await h.open("Main 40"); await tick(80);
    const thumb = () => h.R.querySelector('#ov [data-thumb="tank:ta"]');
    const openV = async () => { thumb().focus(); thumb().click(); await tick(80); };
    const out = {};
    await openV(); out.focusOnOpen = desc(h);
    const v = () => h.R.getElementById("phv");
    v().querySelector('[data-pv="next"]').focus(); v().querySelector('[data-pv="next"]').click(); await tick();
    out.focusAfterNext = desc(h); key(h, "Escape"); await tick();
    out.afterEscape = { viewer: !!v(), popup: !!h.R.getElementById("ov"), focus: desc(h) };
    await openV();
    v().querySelector('[data-pv="del"]').focus(); v().querySelector('[data-pv="del"]').click(); await tick();
    out.focusAfterDelTap = desc(h); out.delLabel = v().querySelector('[data-pv="del"]').textContent;
    key(h, "Escape"); await tick(); out.afterEscape2 = { viewer: !!v(), popup: !!h.R.getElementById("ov"), photos: (await h.w.ARC.photos.list("tank:ta")).length };
    await openV(); v().querySelector('[data-pv="close"]').click(); await tick(); out.focusAfterClose = desc(h);
    await openV(); const seen = [];
    for (let i = 0; i < 5; i++) { key(h, "Tab"); await tick(5); seen.push(desc(h)); }
    key(h, "Tab", true); await tick(5); seen.push("shift:" + desc(h));
    out.tabCycle = seen;
    // a real delete (two taps) with focus on Delete: focus after the redraw
    v().querySelector('[data-pv="del"]').focus(); v().querySelector('[data-pv="del"]').click(); await tick();
    v().querySelector('[data-pv="del"]').click(); await tick(80);
    out.afterRealDelete = { focus: desc(h), toast: h.last(), photos: (await h.w.ARC.photos.list("tank:ta")).length };
    key(h, "Escape"); await tick(); out.escapeAfterRealDelete = { viewer: !!v() };
    console.log("viewer keys and focus:", J(out));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
