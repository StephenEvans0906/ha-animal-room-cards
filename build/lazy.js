// Dashboard bundle only (build/build.js puts it right after cards/shared.js): parts of the Fish Room card that are not
// needed to draw the page live in their own files next to dist/ha-animal-room-cards.js and are fetched on first use:
// the species and plant guide data, Share Tank, Tank Journal and Calculators. They come from the same folder as this
// bundle (so a commit-pinned jsDelivr URL loads chunks of that same commit). The Siphon app and the jsdom tests load the
// card files one by one, so ARC.chunk is not there and the card behaves as before (test890-test899).
(() => {
  const ARC = (window.ARC = window.ARC || {});
  if (ARC.chunk) return;
  const FILE = /((?:https?|file):\/\/[^\s()'"]*?\/)ha-animal-room-cards\.js/;
  // the folder this bundle was loaded from: a module script has no currentScript, so read it from a stack trace,
  // then the script tag; the last resort is the page's own folder
  const findBase = () => {
    try { const s = document.currentScript && document.currentScript.src; const m = s && FILE.exec(s); if (m) return m[1]; } catch (e) {}
    try { throw new Error("where"); } catch (e) { const m = FILE.exec(String(e && e.stack)); if (m) return m[1]; }
    try { const el = document.querySelector('script[src*="ha-animal-room-cards.js"]'); const m = el && FILE.exec(el.src); if (m) return m[1]; } catch (e) {}
    return "";
  };
  const BASE = findBase();
  const loaded = {
    guide: () => !!(window.SpeciesData && window.SpeciesData.list.length && window.PlantData && window.PlantData.list.length),
    share: () => !!ARC.shareCard,
    journal: () => !!ARC.journal,
    calc: () => !!ARC.CALC,
    extras: () => !!ARC.fishExtras, // the Fish Room card's @lazy methods (build/split.js)
  };
  const NEEDS = { journal: ["share"] };
  const C = {};
  // name -> Promise (resolves once the part is ready). auto: a load the card starts by itself (not a tap): after a
  // failure it waits a minute before trying again, and returns null meanwhile. p.fresh is true only for the call that
  // started the fetch, so one toast is shown however many cards asked.
  const chunk = (name, auto) => {
    const ok = loaded[name]; if (!ok) return null;
    if (ok()) return Promise.resolve();
    const c = C[name] || (C[name] = {});
    if (c.p) return c.p.then(() => {});
    if (auto && c.failAt && Date.now() - c.failAt < 60000) return null;
    const p = (c.p = Promise.all((NEEDS[name] || []).map((n) => chunk(n))).then(() => new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = `${chunk.base}ha-animal-room-cards.${name}.js`;
      el.async = true;
      const end = (err) => { clearTimeout(timer); el.onload = el.onerror = null; el.remove(); if (err || !ok()) reject(err || new Error(`${name}: not ready`)); else resolve(); };
      const timer = setTimeout(() => end(new Error(`${name}: timed out`)), 20000);
      el.onload = () => end(null);
      el.onerror = () => end(new Error(`${name}: could not load ${el.src}`));
      document.head.appendChild(el);
    })).then(() => { c.p = null; c.failAt = 0; }, (e) => { c.p = null; c.failAt = Date.now(); throw e; }));
    p.fresh = true;
    return p;
  };
  // a stub left in the bundle by build/split.js: sync (a ...Html / ...Bind part of drawing) draws nothing now and
  // draws the card again once the chunk is in; otherwise the call waits for the chunk and then runs
  const told = {};
  const fail = (card, name) => { if (told[name] && Date.now() - told[name] < 5000) return; told[name] = Date.now(); try { card._toast("⚠️ Couldn't Load That Part Of The Card · Check Your Connection And Try Again"); } catch (e) { /* no toast */ } };
  // (a draw retries at most every 5 seconds after a failure, so a card redrawn by every Home Assistant update doesn't
  // keep fetching while offline; a tap that needs a method always tries)
  ARC.lazyCall = (card, name, method, args, sync) => {
    if (sync) {
      if (card._lzWait || (card._lzFail && Date.now() - card._lzFail < 5000)) return "";
      const p = chunk(name);
      if (p) { card._lzWait = true; p.then(() => { card._lzWait = false; card._lzFail = 0; if (card.isConnected) card._render(); }, () => { card._lzWait = false; card._lzFail = Date.now(); fail(card, name); }); }
      return "";
    }
    const p = chunk(name);
    if (!p) { fail(card, name); return Promise.resolve(undefined); }
    return p.then(() => card[method](...args), () => { fail(card, name); return undefined; });
  };
  chunk.base = BASE;
  chunk.has = (name) => !!loaded[name];
  ARC.chunk = chunk;
})();
