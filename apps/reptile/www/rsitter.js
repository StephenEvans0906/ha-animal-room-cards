// Corkbark (the Reptile Room app): the Pet Sitter Sheet adapter and host. Turns each animal (as rmodel.js builds it) into
// the neutral item app/www/sitter.js (window.SitterSheet) lays out, and hands SitterSheet.open() a host: Corkbark's
// animals, its storage (db.settings.sitter: in the backup file, never sent anywhere), share / copy / toast and its theme.
// Free for everyone. sitter.js and cards/journal.js (its PDF writer) are copied into www/ by scripts/configure.js.
// Rules: the keeper's own schedule wins; the care guide only fills a gap and is labeled; nothing is guessed silently.
// Tests: test/test1453.js (adapter, schedule math), test/test1454.js (screen, entry points, backups, store build).
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CorkbarkSitter = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const RMOD = () => (typeof window !== "undefined" && window.ReptileModel) || require("./rmodel.js");
  const DAY = 86400000;
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const realDate = (v) => RMOD().realDate(v);
  const dnum = (s) => Date.parse(s + "T00:00:00Z");
  const addDays = (s, n) => new Date(dnum(s) + n * DAY).toISOString().slice(0, 10);
  const between = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const onOrAfterWd = (s, wd) => addDays(s, (wd - new Date(dnum(s)).getUTCDay() + 7) % 7);
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const num = (v) => RMOD().num(v);
  const txt = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" && isFinite(v) ? String(v) : "");
  const rng = (r, u) => (Array.isArray(r) && r.length === 2 ? (+r[0] === +r[1] ? `${+r[0]}${u}` : `${+r[0]}–${+r[1]}${u}`) : "");
  const SS = () => (root && root.SitterSheet) || (typeof require === "function" ? require("../../../app/www/sitter.js") : null);

  // "4 Crickets", "1 Small Mouse", "2 Dubia Roaches": the newest feed's prey and count
  const plural = (s) => {
    if (/mouse$/i.test(s)) return s.replace(/ouse$/i, (m) => (m[0] === "O" ? "ICE" : "ice"));
    if (/[^aeiou]y$/i.test(s)) return s.slice(0, -1) + "ies";
    if (/(ae|s)$/i.test(s)) return s;
    if (/(x|z|ch|sh)$/i.test(s)) return s + "es";
    return s + "s";
  };
  const amountOf = (a) => {
    const lf = a.lastFeed && a.lastFeed.d, prey = txt(lf && lf.prey) || txt(a.prey);
    const n = lf && num(lf.count) > 0 ? Math.round(num(lf.count)) : null;
    if (!prey) return n ? `${n} At A Time` : "";
    if (n) return `${n} ${n === 1 ? prey : plural(prey)}`;
    return a.group === "snake" && lf && txt(lf.prey) ? `1 ${prey}` : "";
  };

  // the days away (Leave up to the day before Back) the model would have the animal fed, if each feed is logged the day it falls due:
  // its next due date (a date already past: the first day), then rmodel's own next date after each feed
  // (every N days; the Feeding Day for weekly-or-longer schedules; the first feeding after each payday)
  const feedDays = (a, st, from, to) => {
    const M = root && root.ReptileModel ? root.ReptileModel : require("./rmodel.js");
    const s = st || {}, every = a.feedDays || 7;
    const feedDay = Number.isInteger(+s.feedDay) && +s.feedDay >= 0 && +s.feedDay <= 6 ? +s.feedDay : -1;
    const md = M.maintOf(s), exact = !!a.keepExact;
    const fday = every >= 7 && !md ? feedDay : -1; // Maintenance Days replace the Feeding Day while on (rmodel)
    const payAnchor = realDate(s.payday) ? s.payday : "", payEvery = num(s.payEvery) >= 7 && num(s.payEvery) <= 31 ? Math.round(num(s.payEvery)) : 14;
    const payWd = feedDay >= 0 ? feedDay : 6, payday = !!a.payday && !!payAnchor;
    const roundUp = (d, last) => (payday ? M.payFeedOnOrAfter(d, payAnchor, payEvery, payWd) : md ? M.maintSnap(d, md, { lastDone: last, every, exact }) : fday >= 0 ? onOrAfterWd(d, fday) : d);
    const gap = fday >= 0 || payday ? Math.max(1, every - 3) : every;
    const out = [], S = SS(), last = (S && S.lastAway && S.lastAway(from, to)) || to; // (Back is the first day home: SitterSheet.lastAway)
    let d = a.due < from ? from : a.due, after = "";
    for (let i = 0; i < 400; i++) { if (d > last) { after = d; break; } out.push(d); { const was = d; d = roundUp(addDays(d, gap), was); } }
    return { list: out, after: after || d };
  };
  // the same days in SitterSheet's terms ({every, next}, else the days themselves as `on`), checked against
  // SitterSheet.dates; null when they can't be said (the sheet then says "Ask me before feeding", never a wrong day)
  const encode = (list, after, every, from, to) => {
    const S = SS();
    const tries = [];
    if (!list.length) tries.push({ every, next: after });
    else {
      const steps = list.slice(1).map((d, i) => between(list[i], d)).concat(between(list[list.length - 1], after));
      if (steps.every((x) => x === steps[0]) && steps[0] > 0) tries.push({ every: steps[0], next: list[0] });
      tries.push({ every, next: list[0] });
      tries.push({ every, next: list[0], on: list.slice() }); // an uneven rhythm: the days themselves
    }
    for (const t of tries) if (JSON.stringify(S.dates(t, from, to)) === JSON.stringify(list)) return t;
    return null;
  };

  // the care guide's entry for an animal: the one the keeper picked, else an exact match of the species name
  const guideOf = (a, G) => {
    if (!G) return null;
    const e = a.guide && G.byId ? G.byId(a.guide) : null; if (e) return e;
    const m = a.species && G.match ? G.match(a.species) : null;
    return m && m.exact ? m.entry : null;
  };
  const STAGE_KEY = (a) => (["baby", "juv", "adult"].includes(a.stage) ? a.stage : "adult");

  const feedOf = (a, ctx, ge) => {
    const food = txt(a.prey) || (a.freezerItem && ctx.freezerName ? ctx.freezerName(a.freezerItem) : "") || txt(a.lastFeed && a.lastFeed.d.prey);
    const amount = amountOf(a);
    const base = { food, amount, lastFed: a.lastFeed ? a.lastFeed.d.date : "" };
    if (a.feedMode === "none") return { none: true };
    if (a.feedMode === "log") {
      const r = ge && ge.feed && ge.feed[STAGE_KEY(a)];
      if (Array.isArray(r) && r.length === 2 && +r[0] > 0) {
        const every = Math.round((+r[0] + +r[1]) / 2), last = a.lastFeed ? a.lastFeed.d.date : "";
        return { ...base, every, next: last ? addDays(last, every) : ctx.from, src: "guide" };
      }
      return base; // no schedule and no guide: "Feeding Not Set Up. Ask me before feeding."
    }
    if (a.status === "blue") return { none: true, noneWhy: "It's getting ready to shed (cloudy or blue eyes) and won't eat. Please don't offer food." };
    if (!realDate(a.due)) return base;
    const every = a.feedDays || 7, { list, after } = feedDays(a, ctx.settings, ctx.from, ctx.to);
    const enc = encode(list, after, every, ctx.from, ctx.to);
    if (!enc) return base;
    return { ...base, ...enc, src: "you" };
  };

  // the care schedule (rmodel CARE) as the sitter's tasks; the sheet keeps only the ones that fall on the trip
  const TASK = {
    mist: ["Mist", "Spray the enclosure lightly: damp, not dripping."],
    water: ["Fresh Water", "Empty, rinse and refill the water bowl."],
    spot: ["Spot Clean", "Pick out any poop or shed skin."],
    substrate: ["Change The Bedding", ""],
    dust: ["Dust Food With Calcium", "Shake the insects in the calcium powder just before feeding."],
    soak: ["Soak", ""],
  };
  // the keeper's own care items (rmodel careOf: own) go on the sheet by their own name, with no how-to
  // With Maintenance Days on, each next date moves as the model moves it (worked out from the day before, as if done
  // the day it fell due), then said as SitterSheet days (encode)
  const careDays = (c, md, exact, from, to) => {
    const M = root && root.ReptileModel ? root.ReptileModel : require("./rmodel.js");
    const S = SS(), last = (S && S.lastAway && S.lastAway(from, to)) || to, out = [];
    let d = c.due < from ? from : c.due, after = "";
    for (let i = 0; i < 400; i++) { if (d > last) { after = d; break; } out.push(d); d = M.maintSnap(addDays(d, c.every), md, { lastDone: d, every: c.every, exact }); }
    return encode(out, after || d, c.every, from, to);
  };
  const tasksOf = (a, ctx) => {
    const M = root && root.ReptileModel ? root.ReptileModel : require("./rmodel.js");
    const md = M.maintOf(ctx.settings);
    return (a.careDue || []).filter((c) => (TASK[c.k] || c.own) && c.every > 0).map((c) => {
      const base = { key: c.k, label: TASK[c.k] ? TASK[c.k][0] : c.name, how: TASK[c.k] ? TASK[c.k][1] : "", every: c.every, next: c.due < ctx.from ? ctx.from : c.due, src: "you" };
      const enc = md && !a.keepExact ? careDays(c, md, false, ctx.from, ctx.to) : null;
      return enc ? { ...base, ...enc } : base;
    });
  };

  // one animal (from ReptileModel.build) → a SitterSheet item. ctx: {from, to, settings (db.settings), photo (data: URL),
  // guide (window.ReptileGuide or null), freezerName(id)}
  const item = (a, ctx) => {
    const ge = guideOf(a, ctx.guide);
    const M = root && root.ReptileModel ? root.ReptileModel : require("./rmodel.js");
    const kind = M.groupOf(a);
    const r = (k) => M.rangeOf(a.tgt, k);
    const checks = [], guide = [];
    const day = r("tDay"), night = r("tNight"), bask = r("bask"), water = r("water"), rhD = r("rhDay"), rhN = r("rhNight");
    if (bask) checks.push(`Basking Spot ${rng(bask, "°F")}`);
    if (night && rng(night, "") !== rng(day, "")) checks.push(`Night Temperature ${rng(night, "°F")}`);
    if (water) checks.push(`Water Temperature ${rng(water, "°F")}`);
    if (rhN && rng(rhN, "") !== rng(rhD, "")) checks.push(`Night Humidity ${rng(rhN, "%")}`);
    // the keeper's own words from the dashboard card (D9 #28) when they don't read as a range: printed as typed, and the
    // guide's numbers aren't printed over them
    const typed = (k) => (typeof a[k] === "string" ? a[k].trim() : "");
    if (!day && typed("tempDay")) checks.push(`Day Temperature: ${typed("tempDay")}`);
    if (!night && typed("tempNight")) checks.push(`Night Temperature: ${typed("tempNight")}`);
    if (!rhD && !rhN && typed("humidity")) checks.push(`Humidity: ${typed("humidity")}`);
    if (a.quarantine && !a.quarantine.done) checks.push("Care For This One Last: It's In Quarantine");
    // the care guide fills only what the keeper left blank, labeled
    if (ge && !day && !night && !bask && !water && !typed("tempDay") && !typed("tempNight")) {
      const t = [ge.day && `${rng(ge.day, "°F")} by day`, ge.night && `${rng(ge.night, "°F")} at night`].filter(Boolean).join(" and ");
      if (t) guide.push(`Air temperature ${t}${ge.bask ? `, with a basking spot of ${rng(ge.bask, "°F")}` : ""}.`);
      else if (ge.water) guide.push(`Water temperature ${rng(ge.water, "°F")}.`);
    }
    if (ge && !rhD && !rhN && !typed("humidity") && ge.rh) guide.push(`Humidity ${rng(ge.rh, "%")}${ge.rhN && rng(ge.rhN, "") !== rng(ge.rh, "") ? ` by day, ${rng(ge.rhN, "%")} at night` : ""}.`);
    const feed = feedOf(a, ctx, ge);
    if (feed.src === "guide") { const age = { baby: "a hatchling", juv: "a juvenile", adult: "an adult" }[STAGE_KEY(a)]; guide.unshift(`Feeding every ${feed.every === 1 ? "day" : `${feed.every} days`} is typical for ${age} ${String(ge.n || "").toLowerCase()}.`); }
    return {
      id: a.id, name: a.name, sub: txt(a.species) || (M.GROUPS.find((g) => g[0] === kind) || M.GROUPS[4])[2], kind,
      photo: ctx.photo || "", feed, tasks: tasksOf(a, ctx),
      temp: day || null, rh: rhD || null, checks, guide,
    };
  };

  // ---------- the host (browser only) ----------
  // deps (from rapp.js): {cfg, model() (ReptileModel.build of now), db, photo(id) → data URL, loadGuide() → Promise,
  //   lock(fn), toast(msg), shareBin(name, base64, mime, title) → "shared" | "saved", today(), onSaved(), onClose()}
  const host = (deps) => {
    const W = root, cfg = deps.cfg || {};
    const copy = async (t) => {
      try { if (W.navigator && W.navigator.clipboard && W.navigator.clipboard.writeText) { await W.navigator.clipboard.writeText(t); W.__lastCopy = t; return; } } catch (e) { /* the fallback below */ }
      const D = W.document, ta = D.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; D.body.appendChild(ta); ta.select();
      let ok = false; try { ok = D.execCommand && D.execCommand("copy"); } catch (e) { ok = false; } ta.remove(); W.__lastCopy = t;
      if (!ok && !W.__noDownload) throw new Error("This Phone Wouldn't Copy");
    };
    const share = (mime, word) => async (f) => {
      try { const how = await deps.shareBin(f.name, f.base64, mime, f.title); return how === "shared" ? `${word} Ready: Pick Where To Send It` : `${word} Saved`; }
      catch (e) { if (e && /cancel/i.test(String(e.message))) return `Not Shared`; throw e; }
    };
    return {
      app: cfg.appName || "Corkbark", word: "Animals", one: "Animal", vetLabel: "Emergency Vet",
      datesHint: "While you're away, Today shows nothing as late for the animals on this sheet, and what's due on the trip counts from your Back day, your first day home.",
      today: deps.today,
      items: () => { const m = deps.model(); return m.animals.map((a) => ({ id: a.id, name: a.name, sub: a.species, active: !a.archived })); },
      item: async (id, from, to) => {
        const m = deps.model(), a = m.byId[id]; if (!a) return null;
        let G = null; try { G = await Promise.race([deps.loadGuide(), new Promise((res) => setTimeout(() => res(null), 3000))]); } catch (e) { G = null; } // the guide is optional
        const fz = (fid) => { const f = (m.allFreezer || m.freezer || []).find((x) => x.id === fid); return f ? f.name : ""; };
        return item(a, { from, to, settings: deps.db.settings, photo: deps.photo(id), guide: G, freezerName: fz });
      },
      load: () => (deps.db.settings && deps.db.settings.sitter) || {},
      save: (s) => deps.lock(async () => {
        const before = deps.db.settings.sitter;
        deps.db.settings.sitter = SS().norm(s);
        try { await deps.db.save(); } catch (e) { if (before === undefined) delete deps.db.settings.sitter; else deps.db.settings.sitter = before; throw new Error("The Phone Didn't Save"); }
        if (deps.onSaved) { try { deps.onSaved(); } catch (e) { /* saved; the next redraw shows it */ } }
      }),
      sharePdf: share("application/pdf", "PDF"),
      sharePng: share("image/png", "Image"),
      copy, toast: deps.toast,
      theme: { bg: "#06140a", card: "#0d2013", ink: "#f6eadb", soft: "#8ca995", accent: "#f0a344", line: "#1e4129", onAccent: "#1f1004" },
      onClose: deps.onClose,
    };
  };
  const open = (deps, o) => SS().open(host(deps), o || {});

  return { item, feedDays, encode, amountOf, guideOf, tasksOf, host, open, TASK };
});
