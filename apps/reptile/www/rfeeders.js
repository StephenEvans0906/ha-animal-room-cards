// Corkbark: live feeder cultures (fruit fly cultures, roach and cricket colonies, BSFL, isopods and springtails as cleanup
// crews) and the food helpers the Fed sheet uses (dusting powders, greens for plant eaters). Tests 2120-2129.
// Cultures live in db.settings.cultures (so a backup file carries them with no new list, and an older backup simply has
// none): [{id, name, kind, started, restart (days | null), care (days | null), level: "ok" | "low" | "crashed", lastCare}].
// They sit on the Freezer page ("Freezer & Feeders") and their due jobs join Today. Nothing here counts toward the free
// animal limit. Pure parts are reachable as ReptileFeeders.* in node; attach(R) adds the screens (rapp.js lends helpers).
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReptileFeeders = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const RMOD = () => (typeof window !== "undefined" && window.ReptileModel) || require("./rmodel.js");
  const DAY = 86400000;
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const realDate = (v) => RMOD().realDate(v);
  const addDays = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
  const between = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY);
  const str = (v, n = 60) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
  // (schedule text "14 days", "every 3 days", "2 weeks" read with the model's readDays, R8 #22)
  const days = (v) => { if (v == null || v === "" || typeof v === "boolean" || typeof v === "object") return null; const r = typeof v === "number" ? v : RMOD().readDays(v); const n = Math.round(+r); return r != null && isFinite(n) && n >= 1 && n <= 365 ? n : null; };
  const plural = (n, w) => `${n} ${n === 1 ? w : w + "s"}`;

  // [key, name, restart every (days) by default, feed / water every (days) by default]
  const KINDS = [
    ["ff", "Fruit Flies", 14, null], ["spring", "Springtails", null, 7], ["iso", "Isopods", null, 7], ["dubia", "Dubia Roaches", null, 3],
    ["cricket", "Crickets", null, 2], ["bsfl", "Black Soldier Fly Larvae", null, null], ["meal", "Mealworms", null, 7], ["other", "Other", null, null],
  ];
  const kindOf = (k) => KINDS.find((x) => x[0] === k) || KINDS[KINDS.length - 1];
  const LEVELS = [["ok", "Plenty"], ["low", "Low"], ["crashed", "Crashed"]];

  // a level in another case or with spaces ("LOW") is read as that level (R8 #22)
  const lvl = (v) => (typeof v === "string" ? v.trim().toLowerCase() : v);
  // a saved list, cleaned (anything unreadable is left out; unknown fields a newer build added are kept)
  function clean(list) {
    const out = [], seen = new Set();
    (Array.isArray(list) ? list : []).forEach((c) => {
      if (!c || typeof c !== "object" || typeof c.id !== "string" || !c.id || seen.has(c.id)) return;
      seen.add(c.id);
      out.push({ ...c, name: str(c.name) || kindOf(c.kind)[1], kind: kindOf(c.kind)[0], started: realDate(c.started) ? c.started : RMOD().readDate(c.started), restart: days(c.restart), care: days(c.care), level: LEVELS.some((l) => l[0] === lvl(c.level)) ? lvl(c.level) : "ok", lastCare: realDate(c.lastCare) ? c.lastCare : RMOD().readDate(c.lastCare) });
    });
    return out;
  }
  // what a culture shows: its due dates and the Today rows it makes. snap (optional): Maintenance Days
  // (ReptileModel.maintSnap with the saved set), given (due, last done, every)
  function view(c, today, snap) {
    const sn = typeof snap === "function" ? snap : (d) => d;
    const started = c.started && c.started <= today ? c.started : "";
    const restartDue = c.restart && started ? sn(addDays(started, c.restart), started, c.restart) : "";
    const careFrom = c.lastCare && c.lastCare > (started || "") ? c.lastCare : started;
    const careDue = c.care && careFrom ? sn(addDays(careFrom, c.care), careFrom, c.care) : "";
    const late = (d) => (d ? between(d, today) : null);
    const rows = [];
    if (c.level === "crashed") rows.push({ job: "restart", state: "late", text: `${c.name}: Crashed`, rank: 1 });
    else {
      if (restartDue && restartDue <= today) { const n = late(restartDue); rows.push({ job: "restart", state: n > 0 ? "late" : "due", late: n, text: `${c.name}: Restart ${n > 0 ? `(Overdue ${n}d)` : "Due Today"}`, rank: n > 0 ? 0 : 1 }); }
      if (c.level === "low") rows.push({ job: "low", state: "warn", text: `${c.name}: Running Low`, rank: 2 });
    }
    if (careDue && careDue <= today && c.level !== "crashed") { const n = late(careDue); rows.push({ job: "care", state: n > 0 ? "late" : "due", late: n, text: `${c.name}: Feed / Water ${n > 0 ? `(Overdue ${n}d)` : "Due Today"}`, rank: n > 0 ? 0 : 1 }); }
    return { ...c, age: started ? between(started, today) : null, restartDue, careDue, careFrom, rows };
  }
  const build = (list, today, snap) => clean(list).map((c) => view(c, today, snap));

  // ---------- the Fed sheet's food helpers ----------
  // dusting powders: [key, label]. "plain" is no powder. The choice is remembered per animal (from its last feed).
  const DUST = [["plain", "Plain"], ["cal", "Calcium"], ["d3", "Calcium + D3"], ["multi", "Multivitamin"]];
  const dustName = (k) => (DUST.find((d) => d[0] === k) || [0, ""])[1];
  // an entry's powder: its own dust key, else the older "dusted" flag (calcium / vitamins of an unknown kind)
  const dustOf = (d) => (d && DUST.some((x) => x[0] === d.dust) ? d.dust : d && d.dusted ? "dusted" : "");
  // the powder to start the chips on: the animal's last feed's, else Plain
  const lastDust = (logs) => { const l = (logs || []).filter((x) => x.d && x.d.type === "feed" && dustOf(x.d)).pop(); const k = l ? dustOf(l.d) : ""; return DUST.some((x) => x[0] === k) ? k : k === "dusted" ? "cal" : "plain"; };
  // "Calcium + D3 Last: 5 Days Ago · Multivitamin Last: 2 Weeks Ago" (facts from the feeds; "" when nothing was dusted)
  // (one calcium record, corktrust #3: a Calcium / Vitamins care entry ("Dusted") counts as dusting too, so this line and the
  // Calcium job agree; "Last Dusted" leads when the newest dusting was a care entry or an older powder-less feed)
  const isDust = (d) => !!d && ((d.type === "feed" && dustOf(d) && dustOf(d) !== "plain") || (d.type === "care" && d.care === "dust"));
  function dustFacts(logs, today, ago) {
    const all = (logs || []).filter((x) => x.d && realDate(x.d.date) && x.d.date <= today);
    const feeds = all.filter((x) => x.d.type === "feed");
    const last = (k) => feeds.filter((x) => dustOf(x.d) === k).pop();
    const facts = [["cal", "Calcium"], ["d3", "D3"], ["multi", "Multivitamin"]].map(([k, t]) => { const l = last(k); return l ? [`${t} Last: ${ago(l.d.date, today)}`, l.d.date] : null; }).filter(Boolean);
    const newest = all.filter((x) => isDust(x.d)).map((x) => x.d.date).sort().pop();
    if (newest && !facts.some((f) => f[1] >= newest)) facts.unshift([`Dusted Last: ${ago(newest, today)}`, newest]);
    return facts.map((f) => f[0]).join(" · ");
  }
  // greens and other plant foods, for lizards and turtles with a plant diet
  const GREENS = ["Salad", "Collards", "Squash", "CGD", "Fruit"];
  const PLANT_RE = /salad|green|collard|squash|veg|cgd|crested gecko diet|pangea|repashy|fruit|leaf|leaves|weed|clover|dandelion|hibiscus|flower|pellet|kale|mustard|turnip/i;
  const PLANT_SPECIES = /bearded dragon|pogona|tortoise|testudo|iguana|uromastyx|crested gecko|correlophus|gargoyle|rhacodactylus|leachianus|day gecko|phelsuma|box turtle|terrapene|blue[- ]tongue|tiliqua|chuckwalla|sauromalus|prehensile|corucia|cooter|slider|painted turtle|mourning gecko|frilled/i;
  // a plant eater: a lizard, turtle or "other" whose prey, species or guide diet says plants
  const eatsPlants = (a, diet) => !!a && ["lizard", "turtle", "other"].includes(a.group) && (PLANT_RE.test(a.prey || "") || PLANT_SPECIES.test(`${a.species || ""} ${a.name || ""}`) || /omni|herbi|frugi/i.test(diet || ""));

  // the plant picks for this animal: a fruit eater (crested, gargoyle, day and mourning geckos; a guide diet of fruit and
  // insects) gets CGD and Fruit only; salad greens and squash are for herbivores and omnivores (D5)
  const FRUIT_SPECIES = /crested gecko|correlophus|gargoyle|rhacodactylus|leachianus|day gecko|phelsuma|mourning gecko|lepidodactylus/i;
  const greensFor = (a, diet) => (a && (FRUIT_SPECIES.test(`${a.species || ""}`) || /fruit/i.test(diet || "")) && !/herbi|omni|plant/i.test(diet || "") ? ["CGD", "Fruit"] : GREENS);

  // ---------- the screens (browser only) ----------
  function attach(R) {
    const esc = R.esc, M = R.M, W = window, $ = (id) => W.document.getElementById(id);
    const list = () => clean(R.db.settings.cultures);
    const views = () => { const td = R.today(), md = M.maintOf(R.db.settings); return build(R.db.settings.cultures, td, md ? (d, last, ev) => M.maintSnap(d, md, { today: td, lastDone: last, every: ev }) : null); };
    const find = (id) => list().find((c) => c.id === id);
    // (R7: a culture the change didn't touch is written back exactly as it was stored: "12/01/2026", "fruit flies #1")
    const write = (fn) => {
      const raw = Array.isArray(R.db.settings.cultures) ? R.db.settings.cultures : [], l = list(), was = new Map(l.map((c) => [c.id, JSON.stringify(c)]));
      const r = fn(l); if (r && r.error) return r;
      R.db.settings.cultures = l.map((c) => (was.get(c.id) === JSON.stringify(c) && raw.find((o) => o && o.id === c.id)) || c); return r;
    };
    const pretty = (d) => M.pretty(d, R.today());
    const sub = (c) => [
      c.started ? `Started ${pretty(c.started)}${c.age != null && c.age > 0 ? ` (${plural(c.age, "Day")})` : ""}` : "",
      c.restart ? `Restart Every ${plural(c.restart, "Day")}${c.restartDue ? ` · Next ${pretty(c.restartDue)}` : ""}` : "",
      c.care ? `Feed / Water Every ${plural(c.care, "Day")}${c.careDue ? ` · Next ${pretty(c.careDue)}` : ""}` : "",
    ].filter(Boolean);
    // the Cultures section of Freezer & Feeders
    function sectionHtml() {
      const cs = views();
      const rows = cs.map((c) => {
        const st = c.rows.some((r) => r.state === "late") ? "late" : c.rows.some((r) => r.state === "due" || r.state === "warn") ? "warn" : "";
        const id = esc(c.id), due = (j) => c.rows.some((r) => r.job === j);
        return `<div class="card cult"><div class="frow"><div class="fn"><b class="${st}">${esc(c.name)}</b>${sub(c).map((t) => `<span class="muted small">${esc(t)}</span>`).join("")}</div><button type="button" class="qb" data-act="cfedit" data-id="${id}" aria-label="Edit ${esc(c.name)}">✏️</button></div><div class="fchips" role="group" aria-label="${esc(c.name)}: How Is It Doing" style="margin-top:8px">${LEVELS.map(([k, t]) => `<button type="button" data-act="cflevel" data-id="${id}" data-v="${k}" aria-pressed="${c.level === k}">${t}</button>`).join("")}</div><div class="chips" style="margin-top:8px">${c.care ? `<button type="button" class="qb ${due("care") ? "acc" : ""}" data-act="cfcare" data-id="${id}">Fed / Watered</button>` : ""}<button type="button" class="qb ${due("restart") ? "acc" : ""}" data-act="cfrestart" data-id="${id}">Restarted</button></div></div>`;
      }).join("");
      return `<div class="sect" role="heading" aria-level="2">Live Cultures</div>${rows || `<div class="card"><p class="muted small" style="margin:0 0 8px">Fruit fly cultures, roach and cricket colonies, isopods and springtails: get a nudge when one needs feeding, watering or restarting.</p><button type="button" class="k-btn sec btn wide" data-act="cfadd">➕ Add A Culture</button></div>`}`;
    }
    // Today rows (the same shape as the model's: they render with the other rows)
    const todayRows = () => views().flatMap((c) => c.rows.map((r) => ({ kind: "culture", state: r.state, cult: c, job: r.job, text: r.text, rank: r.rank, late: r.late || 0 })));
    const rowBtns = (r) => r.job === "care" ? `<button type="button" class="qb acc" data-act="cfcare" data-id="${esc(r.cult.id)}">Done</button>` : r.job === "restart" ? `<button type="button" class="qb acc" data-act="cfrestart" data-id="${esc(r.cult.id)}">Restarted</button>` : `<button type="button" class="qb" data-act="cflevel" data-id="${esc(r.cult.id)}" data-v="ok">Plenty Again</button>`;
    const moreSub = () => { const n = list().length; return n ? plural(n, "Live Culture") : ""; };
    // the Add / Edit sheet
    function sheetHtml(s) {
      const c = s.id ? find(s.id) : null, k = c ? c.kind : s.k || "ff", kd = kindOf(k), td = R.today();
      const rs = c ? c.restart : kd[2], cs = c ? c.care : kd[3];
      return R.sh(c ? `Edit ${c.name}` : "Add A Culture") + `<label>What</label><div class="pick" role="group" aria-label="What Kind">${KINDS.map(([v, t]) => `<button type="button" data-act="cfkind" data-v="${v}" aria-pressed="${v === k}">${esc(t)}</button>`).join("")}</div><label>Name <span class="opt">(Optional)</span><input id="cf_name" value="${esc(c ? c.name : s.name || "")}" autocomplete="off" maxlength="60" placeholder="${esc(kd[0] === "ff" ? "Fruit Flies #1" : kd[1])}"></label><div class="row2"><label>Started<input id="cf_start" type="date" value="${esc(c ? c.started : s.started || td)}" max="${td}"></label><div></div></div><div class="row2"><label>Restart Every (Days) <span class="opt">(Optional)</span><input id="cf_restart" inputmode="numeric" value="${esc(s.restart != null ? s.restart : rs || "")}"></label><label>Feed / Water Every (Days) <span class="opt">(Optional)</span><input id="cf_care" inputmode="numeric" value="${esc(s.care != null ? s.care : cs || "")}"></label></div><div class="hint">Fruit fly cultures are usually restarted every 1–2 weeks. Colonies need food and water every few days. Leave a box empty for no reminder.</div>${c ? `<button type="button" class="k-btn sec btn wide" data-act="cfdel" data-id="${esc(c.id)}">🗑️ Delete ${esc(c.name)}</button>` : ""}` + R.acts(c ? "Save Changes" : "Add Culture");
    }
    function save(s) {
      const k = R.pressed("cfkind") || "ff", c = s.id ? find(s.id) : null;
      // R7 (the D9 rule): nothing changed → "No Changes", nothing written; a box left as shown keeps what was stored
      const same = (id) => !!c && !!R.changed && !R.changed(id);
      if (c && R.anyChanged && !R.anyChanged()) { R.closeSheet(); R.toast("No Changes"); return false; }
      const raw = c ? (Array.isArray(R.db.settings.cultures) ? R.db.settings.cultures : []).find((o) => o && o.id === c.id) || {} : {};
      const start = R.dateIn("cf_start"); if (start.err) return R.sheetErr(start.err, "cf_start");
      const rs = R.numIn("cf_restart", "Restart Every", { min: 1, max: 365, int: true }); if (rs.err) return R.sheetErr(rs.err, "cf_restart");
      const cs = R.numIn("cf_care", "Feed / Water Every", { min: 1, max: 365, int: true }); if (cs.err) return R.sheetErr(cs.err, "cf_care");
      const name = same("cf_name") ? c.name : M.titleCase(str(R.val("cf_name"))) || kindOf(k)[1];
      if (list().some((o) => o.name.toLowerCase() === name.toLowerCase() && (!c || o.id !== c.id))) return R.sheetErr(`${name} Is Already On The List: Give This One Another Name (Fruit Flies #2)`, "cf_name");
      return R.run(() => write((l) => {
        const rec = { name, kind: k, started: same("cf_start") && "started" in raw ? raw.started : start.v || R.today(), restart: same("cf_restart") && "restart" in raw ? raw.restart : rs.v, care: same("cf_care") && "care" in raw ? raw.care : cs.v };
        if (same("cf_name") && "name" in raw) rec.name = raw.name;
        if (c) { const i = l.findIndex((o) => o.id === c.id); l[i] = { ...l[i], ...raw, ...rec }; return { msg: `Saved ${name}` }; }
        l.push({ id: `cf-${R.stamp().toString(36)}`, ...rec, level: "ok", lastCare: "" });
        return { msg: `Added ${name}` };
      }));
    }
    function click(act, el) {
      const id = el.dataset.id;
      if (act === "cfadd") { R.openSheet("cult", {}); return true; }
      if (act === "cfedit") { if (find(id)) R.openSheet("cult", { id }); return true; }
      if (act === "cfkind") {
        // a new kind fills in its usual days (boxes the keeper typed in stay as typed when editing)
        const s = R.ui.sheet || {}, kd = kindOf(el.dataset.v);
        R.openSheet("cult", { ...s, k: kd[0], name: R.val("cf_name"), started: R.val("cf_start"), restart: s.id ? R.val("cf_restart") : kd[2] || "", care: s.id ? R.val("cf_care") : kd[3] || "" });
        const b = W.document.querySelector(`[data-act="cfkind"][data-v="${kd[0]}"]`); if (b && b.focus) b.focus();
        return true;
      }
      const c = find(id); if (!c) return act.startsWith("cf");
      const td = R.today();
      if (act === "cflevel") {
        const v = LEVELS.find((x) => x[0] === el.dataset.v); if (!v) return true;
        if (c.level === v[0]) { R.toast(`${c.name} Is Already Marked ${v[1]}`); return true; }
        R.run(() => write((l) => { l.find((o) => o.id === c.id).level = v[0]; return { msg: v[0] === "crashed" ? `${c.name}: Marked Crashed · Tap Restarted When You Start A New One` : `${c.name}: Marked ${v[1]}` }; }), { close: false });
        return true;
      }
      if (act === "cfcare") { R.run(() => write((l) => { l.find((o) => o.id === c.id).lastCare = td; return { msg: `${c.name}: Fed / Watered` }; }), { close: false }); return true; }
      if (act === "cfrestart") { R.run(() => write((l) => { const o = l.find((x) => x.id === c.id); o.started = td; o.lastCare = ""; o.level = "ok"; return { msg: `${c.name}: Restarted Today` }; }), { close: false }); return true; }
      if (act === "cfdel") { R.run(() => write((l) => { l.splice(l.findIndex((o) => o.id === c.id), 1); return { msg: `Deleted ${c.name}` }; })); return true; }
      return false;
    }
    return { sectionHtml, todayRows, rowBtns, moreSub, sheetHtml, save, click, owns: (k) => k === "cult", DUST, dustName, dustOf, lastDust, dustFacts, GREENS, greensFor, eatsPlants };
  }

  return { KINDS, LEVELS, kindOf, clean, view, build, DUST, dustName, dustOf, isDust, lastDust, dustFacts, GREENS, greensFor, eatsPlants, attach };
});
