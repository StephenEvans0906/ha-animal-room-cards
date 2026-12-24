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
  chunk.base = BASE;
  chunk.has = (name) => !!loaded[name];
  ARC.chunk = chunk;
})();
