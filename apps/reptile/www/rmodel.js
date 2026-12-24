// Reptile Room app: the model. Pure functions that turn the saved lists (Home Assistant todo-item shape:
// {uid, summary, description: JSON}) into what the screens show: each animal's feeding status and next feed, shed
// rhythm, weight trend, alerts, care schedules due, the freezer's counts, the Today list, money totals and the
// widget's rows. Nothing here writes; writes go through ReptileLogic (app/www/reptilelogic.js, the same rules as the
// Home Assistant scripts) in rapp.js. Dates are the phone's own (YYYY-MM-DD), passed in as `today`.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReptileModel = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const DAY = 86400000;
  const P = (s) => { try { const x = JSON.parse(s); return x && typeof x === "object" && !Array.isArray(x) ? x : {}; } catch (e) { return {}; } };
  const txt = (v) => (typeof v === "string" ? v : typeof v === "number" && isFinite(v) ? String(v) : "");
  const num = (v) => (v == null || v === "" || typeof v === "object" || typeof v === "boolean" || !isFinite(+v) ? null : +v);
  const realDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
  const dnum = (s) => Date.parse(s + "T00:00:00Z");
  const dstr = (n) => new Date(n).toISOString().slice(0, 10);
  const addDays = (s, n) => dstr(dnum(s) + n * DAY);
  const daysBetween = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const localToday = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const pretty = (s, today) => {
    if (!realDate(s)) return "";
    if (today) { const d = daysBetween(today, s); if (d === 0) return "Today"; if (d === 1) return "Tomorrow"; if (d === -1) return "Yesterday"; }
    const [y, m, d] = s.split("-").map(Number);
    return `${MONTHS[m - 1]} ${d}${today && String(y) !== today.slice(0, 4) ? `, ${y}` : ""}`;
  };
  // "Today", "Yesterday", "3 Days Ago", "5 Weeks Ago" (Title Case: these sit in labels)
  const ago = (s, today) => {
    if (!realDate(s)) return "";
    const d = daysBetween(s, today);
    if (d <= 0) return d === 0 ? "Today" : pretty(s, today);
    if (d === 1) return "Yesterday";
    if (d < 14) return `${d} Days Ago`;
    if (d < 70) return `${Math.round(d / 7)} Weeks Ago`;
    return `${Math.round(d / 30.4)} Months Ago`;
  };
  // the first date on or after s that falls on weekday wd (0 = Sunday)
  const onOrAfterWeekday = (s, wd) => { const d = new Date(dnum(s)).getUTCDay(); return addDays(s, (wd - d + 7) % 7); };
  const fmtG = (g) => { const n = +g; return n >= 100 ? String(Math.round(n)) : String(+n.toFixed(1)); };
  const g2oz = (g) => (+g / 28.3495).toFixed(+g >= 283 ? 1 : 2).replace(/\.?0+$/, "");
  const fmtWeight = (g) => (g == null || g === "" ? "" : `${fmtG(g)} g (${g2oz(g)} oz)`);
  const money = (n) => { const v = Math.abs(+n || 0); const s = v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); return `${+n < 0 ? "−" : ""}$${s}`; };
  const titleCase = (s) => String(s || "").replace(/(^|[\s(/-])([a-z])/g, (m, a, c) => a + c.toUpperCase());

  const CARE = [["mist", "Misting", "Misted"], ["water", "Fresh Water", "Water Changed"], ["spot", "Spot Clean", "Spot Cleaned"], ["substrate", "Substrate Change", "Substrate Changed"], ["dust", "Calcium / Vitamins", "Dusted"], ["soak", "Soak", "Soaked"], ["uvb", "UVB Bulb Change", "UVB Bulb Changed"]];
  const LABEL = { feed: "Fed", refuse: "Refused", blue: "In Blue", shed: "Shed", weight: "Weighed", waste: "Waste", handle: "Handled", clean: "Cleaned", vet: "Vet", note: "Note", reading: "Temp / RH", freezer: "Freezer", expense: "Purchase", sale: "Sale", med: "Medication", dose: "Dose Given", move: "Moved", pair: "Paired", clutch: "Clutch Laid", hatch: "Hatched", care: "Care", gear: "Gear" };
  // shed quality: the four a keeper picks, plus "retained" from older entries and the dashboard card
  const QUALITY = { clean: "Complete (One Piece)", pieces: "In Pieces", stuck: "Stuck Shed", eyecaps: "Eye Caps Retained", retained: "Retained" };
  const QPICK = ["clean", "pieces", "stuck", "eyecaps"];
  const BADSHED = ["stuck", "eyecaps", "retained"];
  const STAGE = { baby: "Hatchling", juv: "Juvenile", adult: "Adult" };
  // the prey rule when the guide gives none: growing snakes 10-15% of body weight, adults 5-7%
  const PREY_RULE = { grow: [10, 15], adult: [5, 7] };
  const isSnake = (a) => a.group === "Snake" || (a.preyPct && a.preyPct.length === 2) || (!a.group && /snake|python|boa\b|boa$|king|milk|hognose/i.test(a.species || ""));
  // biweekly paydays from one known payday; feeding on the first feed weekday (Saturday unless set) on or after each
  const payFeedOnOrAfter = (s, anchor, every, wd) => {
    let k = Math.floor((dnum(s) - dnum(anchor)) / (every * DAY)) - 1;
    for (let i = 0; i < 6; i++, k++) { const f = onOrAfterWeekday(addDays(anchor, k * every), wd); if (f >= s) return f; }
    return onOrAfterWeekday(s, wd);
  };

  const cleanLog = (raw) => {
    const d = { ...raw };
    d.type = txt(d.type) || "note";
    d.date = realDate(d.date) ? d.date : "";
    const sk = num(d.sortKey); d.sortKey = sk != null ? sk : d.date ? dnum(d.date) : 0;
    ["grams", "preyG", "qty", "price", "count", "fee"].forEach((k) => { if (k in d && d[k] !== "" && num(d[k]) == null) delete d[k]; });
    ["animalId", "item", "kind", "freezerItem", "prey", "quality", "what", "cat", "buyer", "note", "care"].forEach((k) => { if (k in d && d[k] != null && typeof d[k] !== "string") d[k] = txt(d[k]); });
    return d;
  };
  const cleanAnimal = (raw, it) => {
    const a = { ...raw };
    ["species", "sex", "prey", "freezerItem", "morph", "hets", "enclosure", "notes", "acquired", "source", "lineage"].forEach((k) => { if (k in a) a[k] = txt(a[k]); });
    a.id = txt(a.id) || `uid:${it.uid}`;
    const fd = num(a.feedDays); a.feedDays = fd != null && fd > 0 && fd <= 3650 ? Math.round(fd) : "";
    a.archived = !!a.archived; a.noFeedTracking = !!a.noFeedTracking;
    a.care = a.care && typeof a.care === "object" && !Array.isArray(a.care) ? a.care : {};
    a.tgt = a.tgt && typeof a.tgt === "object" && !Array.isArray(a.tgt) ? a.tgt : {};
    ["guide", "group", "stage", "sched", "qStart"].forEach((k) => { a[k] = txt(a[k]); });
    a.preyPct = Array.isArray(a.preyPct) && a.preyPct.length === 2 && a.preyPct.every((n) => num(n) != null && +n > 0) && +a.preyPct[0] <= +a.preyPct[1] ? a.preyPct.map(Number) : null;
    const qd = num(a.qDays); a.qDays = qd != null && qd >= 1 && qd <= 730 ? Math.round(qd) : 90;
    if (!realDate(a.qStart)) a.qStart = "";
    a.qDone = !!a.qDone;
    return a;
  };

  // lists: { animals, log, freezer } (item arrays); opts: { today, settings: { feedDay (-1 any | 0-6), retryDays } }
  function build(lists, opts = {}) {
    const today = opts.today || localToday();
    const st = opts.settings || {};
    const feedDay = Number.isInteger(+st.feedDay) && +st.feedDay >= 0 && +st.feedDay <= 6 ? +st.feedDay : -1;
    const retryDays = num(st.retryDays) > 0 ? Math.round(num(st.retryDays)) : 4;
    const payAnchor = realDate(st.payday) ? st.payday : "", payEvery = num(st.payEvery) >= 7 && num(st.payEvery) <= 31 ? Math.round(num(st.payEvery)) : 14;
    const payWd = feedDay >= 0 ? feedDay : 6;
    const payNext = payAnchor ? payFeedOnOrAfter(today, payAnchor, payEvery, payWd) : "";
    const logs = (lists.log || []).map((l) => ({ uid: l.uid, summary: txt(l.summary), d: cleanLog(P(l.description)) })).sort((a, b) => (a.d.sortKey || 0) - (b.d.sortKey || 0) || (a.d.ts || 0) - (b.d.ts || 0));
    const freezer = (lists.freezer || []).map((f) => { const d = P(f.description); return { ...d, uid: f.uid, id: txt(d.id) || `uid:${f.uid}`, name: titleCase(txt(d.name) || txt(f.summary) || "?"), low: num(d.low), grams: num(d.grams) > 0 ? num(d.grams) : null }; });
    const animals = (lists.animals || []).map((it) => {
      const a = cleanAnimal(P(it.description), it); a.uid = it.uid; a.name = txt(it.summary) || "?";
      const mine = logs.filter((l) => l.d.animalId === a.id);
      const last = (t) => { for (let i = mine.length - 1; i >= 0; i--) if (t.includes(mine[i].d.type)) return mine[i]; return null; };
      const lastOffer = last(["feed", "refuse"]), lastFeed = last(["feed"]), lastBlue = last(["blue"]), lastShed = last(["shed"]);
      const weights = mine.filter((l) => l.d.type === "weight" && num(l.d.grams) > 0).map((l) => ({ date: l.d.date, g: +l.d.grams, uid: l.uid }));
      let due = null, status = "none", statusText = "";
      const payday = a.sched === "payday" && !!payAnchor;
      const roundUp = (s) => (payday ? payFeedOnOrAfter(s, payAnchor, payEvery, payWd) : feedDay >= 0 ? onOrAfterWeekday(s, feedDay) : s);
      const every = a.feedDays || 7;
      if (a.noFeedTracking) statusText = "No Feeding Schedule";
      else if (lastBlue && (!lastOffer || lastBlue.d.sortKey > lastOffer.d.sortKey) && !(lastShed && lastShed.d.sortKey > lastBlue.d.sortKey)) { status = "blue"; statusText = "In Blue, Feeding Paused"; }
      else {
        if (lastBlue && lastShed && lastShed.d.sortKey > lastBlue.d.sortKey && (!lastOffer || lastBlue.d.sortKey > lastOffer.d.sortKey)) due = roundUp(addDays(lastShed.d.date, 1));
        else if (lastOffer) due = lastOffer.d.type === "feed" ? roundUp(addDays(lastOffer.d.date, feedDay >= 0 || payday ? Math.max(1, every - 3) : every)) : payday ? addDays(lastOffer.d.date, Math.min(retryDays, every)) : roundUp(addDays(lastOffer.d.date, Math.min(retryDays, every)));
        else if (payday) due = roundUp(today);
        if (!due) { status = "new"; statusText = "No Feeds Logged Yet"; }
        else if (due > today) { status = "ok"; statusText = `Next Feed ${pretty(due, today)}`; }
        else if (due === today) { status = "due"; statusText = "Feed Due Today"; }
        else { status = "late"; statusText = `Feed Overdue Since ${pretty(due, today)}`; }
      }
      const alerts = [];
      let streak = 0; for (let i = mine.length - 1; i >= 0; i--) { const t = mine[i].d.type; if (t === "refuse") streak++; else if (t === "feed") break; }
      if (streak >= 3) alerts.push({ k: "refuse", text: `${streak} Refusals In A Row` });
      let down = 0; for (let i = weights.length - 1; i > 0 && weights[i].g < weights[i - 1].g; i--) down++;
      if (down >= 2) alerts.push({ k: "weight", text: `Losing Weight: −${fmtG(weights[weights.length - 1 - down].g - weights[weights.length - 1].g)} g Over ${down + 1} Weighings` });
      const sheds = mine.filter((l) => l.d.type === "shed" && l.d.date).map((l) => ({ date: l.d.date, quality: l.d.quality || "", uid: l.uid }));
      sheds.forEach((x, i) => { x.gap = i ? daysBetween(sheds[i - 1].date, x.date) : null; });
      const gaps = sheds.map((x) => x.gap).filter((g) => g > 0).slice(-5);
      const shedAvg = gaps.length ? Math.round(gaps.reduce((t, g) => t + g, 0) / gaps.length) : null;
      const lastS = sheds.length ? sheds[sheds.length - 1] : null, sinceShed = lastS ? daysBetween(lastS.date, today) : null;
      const shedSoon = shedAvg && gaps.length >= 2 && sinceShed >= shedAvg - 5 && sinceShed <= shedAvg * 2 ? (sinceShed >= shedAvg ? "Shed Due" : "Shed Due Soon") : "";
      const badShed = !!(lastS && BADSHED.includes(lastS.quality) && sinceShed <= 14);
      if (badShed) alerts.push({ k: "shed", text: lastS.quality === "eyecaps" ? "Retained Eye Caps: Check Them" : "Retained Shed: Check Eye Caps And Tail Tip" });
      const blueSince = status === "blue" ? lastBlue.d.date : "";
      // prey size: the newest feed's prey weight (else one of its freezer feeder) against the newest weight
      let prey = null;
      const lastW0 = weights.length ? weights[weights.length - 1] : null;
      if (isSnake(a) && lastW0 && !a.noFeedTracking) {
        const growing = a.stage === "baby" || a.stage === "juv";
        const [lo, hi] = a.preyPct || (growing ? PREY_RULE.grow : PREY_RULE.adult);
        const lf = lastFeed && num(lastFeed.d.preyG) > 0 ? +lastFeed.d.preyG : null;
        const fzi = !lf && freezer.find((f) => f.id === ((lastFeed && lastFeed.d.freezerItem) || a.freezerItem));
        const preyG = lf || (fzi && fzi.grams) || null, w = lastW0.g;
        const aim = [Math.round((w * lo) / 10) / 10, Math.round((w * hi) / 10) / 10];
        if (preyG) {
          const pct = (preyG / w) * 100, r = Math.round(pct);
          prey = { preyG, w, wDate: lastW0.date, pct, lo, hi, aim, own: !!a.preyPct, state: r < lo ? "up" : r > hi ? "big" : "ok", from: lf ? "feed" : "freezer" };
          if (prey.state === "up") alerts.push({ k: "prey", text: `Time To Size Up: Prey Is ${r}% Of Body Weight` });
          if (prey.state === "big") alerts.push({ k: "prey", text: `Prey Too Big: ${r}% Of Body Weight` });
        } else prey = { preyG: null, w, wDate: lastW0.date, lo, hi, aim, own: !!a.preyPct, state: "none" };
      }
      // growth: the newest weight against the one about a month or more before it (within 120 days)
      let growth = null;
      if (weights.length >= 2) {
        const lw = weights[weights.length - 1];
        let base = null; for (let i = weights.length - 2; i >= 0; i--) { const d = daysBetween(weights[i].date, lw.date); if (d > 120) break; base = weights[i]; if (d >= 28) break; }
        if (!base) base = weights[weights.length - 2];
        const dd = Math.max(1, daysBetween(base.date, lw.date)), delta = lw.g - base.g, pctCh = (delta / base.g) * 100;
        const word = Math.abs(pctCh) < 2 ? "Steady" : delta > 0 ? "Up" : "Down";
        growth = { delta, days: dd, perMonth: (delta / dd) * 30.4, word, text: word === "Steady" ? `Steady Over ${dd} ${dd === 1 ? "Day" : "Days"}` : `${word} ${fmtG(Math.abs(delta))} g (${g2oz(Math.abs(delta))} oz) In ${dd} ${dd === 1 ? "Day" : "Days"}` };
      }
      // quarantine: from its start, 60-90 days (keeper's pick), until ended
      let quar = null;
      if (a.qStart && !a.qDone) { const end = addDays(a.qStart, a.qDays), left = daysBetween(today, end); quar = { start: a.qStart, end, days: a.qDays, left, done: left <= 0, day: daysBetween(a.qStart, today) + 1 }; }
      const careDue = CARE.map(([k, name, done]) => {
        const ev = num(a.care[k]); if (!(ev > 0)) return null;
        let le = null; for (let i = mine.length - 1; i >= 0; i--) if (mine[i].d.type === "care" && mine[i].d.care === k) { le = mine[i]; break; }
        // from the last time it was done, else from the day the schedule was set; never done and no start: due today
        const set = a.careSet && typeof a.careSet === "object" && realDate(a.careSet[k]) ? a.careSet[k] : "";
        const lastD = le ? le.d.date : "", from = lastD || set;
        const dueD = from ? addDays(from, ev) : today, late = daysBetween(dueD, today);
        return { k, name, done, every: ev, last: lastD, due: dueD, late, isDue: late >= 0 };
      }).filter(Boolean);
      const lastW = weights.length ? weights[weights.length - 1] : null;
      return { ...a, logs: mine, lastFeed, lastOffer, lastShed, weights, lastW, due, status, statusText, alerts, streak, sheds, shedAvg, sinceShed, shedSoon, careDue, badShed, blueSince, prey, growth, quar, payday };
    });
    const byId = Object.create(null); animals.forEach((a) => { byId[a.id] = a; });
    const active = animals.filter((a) => !a.archived);
    // the freezer: the last Recount, plus what was bought since, less what was pulled since
    const fz = freezer.filter((f) => !f.unused).map((f) => {
      const fl = logs.filter((l) => l.d.type === "freezer" && l.d.item === f.id);
      const counts = fl.filter((l) => l.d.kind === "count"), base = counts.length ? counts[counts.length - 1] : null, bk = base ? base.d.sortKey : -Infinity;
      const bought = fl.filter((l) => l.d.kind === "buy" && l.d.sortKey > bk).reduce((n, l) => n + (+l.d.qty || 0), 0);
      const used = fl.filter((l) => l.d.kind === "pull" && l.d.sortKey > bk).reduce((n, l) => n + (+l.d.qty || 1), 0);
      const count = (base ? +base.d.qty || 0 : 0) + bought - used;
      const eaters = active.filter((a) => !a.noFeedTracking && a.freezerItem === f.id);
      const perWeek = eaters.reduce((s, a) => s + 7 / (a.feedDays || 7), 0);
      const weeks = perWeek ? count / perWeek : null;
      const low = (f.low != null && count <= f.low) || (weeks != null && weeks < 2);
      const buys = fl.filter((l) => l.d.kind === "buy"), lastBuy = buys[buys.length - 1];
      return { ...f, count, eaters, perWeek, weeks, low, empty: count <= 0, unitCost: num(f.unitCost), lastBuy: lastBuy ? lastBuy.d.date : "", lastBuyQty: lastBuy ? +lastBuy.d.qty || 0 : 0, lastBuyPrice: lastBuy ? num(lastBuy.d.price) : null, restocks: buys.slice(-10).reverse() };
    });
    // Today: what needs doing, the most urgent first
    const todayRows = [];
    active.forEach((a) => {
      // an animal in quarantine is serviced last: its rows sort after the others' of the same urgency
      if (a.quar && a.quar.done) todayRows.push({ kind: "quar", state: "due", a, text: "Quarantine Done: Ready To Move Out", rank: 1, late: 0 });
      if (a.status === "late") todayRows.push({ kind: "feed", state: "late", a, text: a.statusText, rank: 0, late: daysBetween(a.due, today) });
      else if (a.status === "due") todayRows.push({ kind: "feed", state: "due", a, text: a.statusText, rank: 1, late: 0 });
      a.careDue.filter((c) => c.isDue).forEach((c) => todayRows.push({ kind: "care", state: c.late > 0 ? "late" : "due", a, care: c, text: c.late > 0 ? `${c.name}: ${c.late} ${c.late === 1 ? "Day" : "Days"} Late` : `${c.name} Due Today`, rank: c.late > 0 ? 0 : 1, late: c.late }));
      a.alerts.forEach((al) => todayRows.push({ kind: "alert", state: "warn", a, text: al.text, rank: 2 }));
      if (a.shedSoon && a.status !== "blue") todayRows.push({ kind: "shed", state: "soon", a, text: a.shedAvg ? `${a.shedSoon} (Every ~${a.shedAvg} Days)` : a.shedSoon, rank: 3 });
    });
    fz.filter((f) => f.low).forEach((f) => todayRows.push({ kind: "freezer", state: f.empty ? "late" : "warn", f, text: f.empty ? `${f.name}: None Left` : `${f.name}: ${f.count} Left${f.weeks != null ? ` (About ${Math.max(0, Math.floor(f.weeks))} ${Math.floor(f.weeks) === 1 ? "Week" : "Weeks"})` : ""}`, rank: 2 }));
    todayRows.forEach((r) => { r.q = !!(r.a && r.a.quar && !r.a.quar.done); });
    todayRows.sort((x, y) => (x.q ? 1 : 0) - (y.q ? 1 : 0) || x.rank - y.rank || (y.late || 0) - (x.late || 0));
    const upcoming = active.filter((a) => a.status === "ok" && a.due && daysBetween(today, a.due) <= 7).sort((x, y) => (x.due < y.due ? -1 : 1));
    // money: purchases (expense + freezer buys with a price) and sales
    const spends = logs.filter((l) => (l.d.type === "expense" || (l.d.type === "freezer" && l.d.kind === "buy")) && num(l.d.price) != null);
    const sales = logs.filter((l) => l.d.type === "sale" && num(l.d.price) != null);
    const sum = (arr, pre) => arr.filter((l) => !pre || String(l.d.date).startsWith(pre)).reduce((t, l) => t + (+l.d.price || 0) + (l.d.type === "sale" ? 0 : 0), 0);
    const fees = (arr, pre) => arr.filter((l) => !pre || String(l.d.date).startsWith(pre)).reduce((t, l) => t + (num(l.d.fee) || 0), 0);
    const period = (pre) => { const i = sum(sales, pre), o = sum(spends, pre) + fees(sales, pre); return { in: i, out: o, net: i - o }; };
    const money = { month: period(today.slice(0, 7)), year: period(today.slice(0, 4)), all: period(""), spends, sales };
    const dueCount = todayRows.filter((r) => r.kind === "feed" || r.kind === "care").length;
    const payFeeds = payNext ? active.filter((a) => a.payday && !a.noFeedTracking) : [];
    const pay = payAnchor ? { anchor: payAnchor, every: payEvery, weekday: payWd, next: payNext, animals: payFeeds.filter((a) => a.due === payNext), all: payFeeds } : null;
    return { today, pay, animals, active, archived: animals.filter((a) => a.archived), byId, logs, freezer: fz, allFreezer: freezer, todayRows, upcoming, money, dueCount };
  }

  // the home-screen widget's rows (at most 6): late and due feeds and care, then the next feeds this week
  function widgetData(m) {
    const rows = m.todayRows.filter((r) => r.kind === "feed" || r.kind === "care").slice(0, 6).map((r) => ({ name: r.a.name, text: r.kind === "feed" ? (r.state === "late" ? `Feed ${r.late} ${r.late === 1 ? "Day" : "Days"} Late` : "Feed Due Today") : r.text, state: r.state }));
    m.upcoming.slice(0, Math.max(0, 6 - rows.length)).forEach((a) => rows.push({ name: a.name, text: `Feed ${pretty(a.due, m.today)}`, state: "ok" }));
    const n = m.dueCount;
    return { header: n ? `${n} Due Today` : "Nothing Due Today", rows, empty: m.active.length ? "All Caught Up" : "Add Your First Animal", stamp: Date.now() };
  }

  return { build, widgetData, P, txt, num, realDate, addDays, daysBetween, localToday, pretty, ago, fmtG, g2oz, fmtWeight, money, titleCase, CARE, LABEL, QUALITY, QPICK, BADSHED, STAGE, PREY_RULE, WEEKDAYS, dnum, payFeedOnOrAfter, isSnake };
});
