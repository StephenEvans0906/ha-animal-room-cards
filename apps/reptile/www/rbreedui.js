// Corkbark (the Reptile Room app): breeding, the screens. More → Breeding (current pairings, gravid females, incubating
// clutches, hatchlings waiting, past seasons with their hatch rate), a page per clutch or birth with its countdown, the
// forms (Log Pairing, Log A Clutch / Birth, Candled, Egg Loss, Hatched) and Make Animals for the hatchlings. Rules are in
// rbreed.js (window.ReptileBreed); rapp.js lends its helpers through attach(R) and calls back through a few hooks
// (entry lines, Today, the animal page, sheets, taps, Back). Every save goes through rapp.js's run(), so each toast
// confirms it and offers Undo.
(function () {
  "use strict";
  const W = window, D = document;
  function attach(R) {
    const B = W.ReptileBreed, M = R.M, esc = R.esc, $ = (id) => D.getElementById(id);
    const ui = R.ui;
    // the new kinds' names, for the Log, History, search and the spreadsheets (the ones ReptileModel already has stay)
    Object.entries(B.LABEL).forEach(([k, v]) => { if (!M.LABEL[k]) M.LABEL[k] = v; });
    let cache = null, cacheOf = null, cacheG = null, guideAsked = false;
    const G = () => R.G();
    function bm() {
      const m = R.model, g = G();
      if (cache && cacheOf === m && cacheG === g) return cache;
      cache = B.build(m, { today: m.today, guide: (id) => (g ? g.byId(id) : null) }); cacheOf = m; cacheG = g;
      // a mother linked to the guide: load it once, so a hatch window from its data shows (no entry has one yet)
      if (!g && !guideAsked && cache.incubating.some((c) => c.dam && c.dam.guide)) { guideAsked = true; R.loadGuide().then(() => R.render()).catch(() => {}); }
      return cache;
    }
    const pretty = (d) => M.pretty(d, R.model.today);
    const full = (d) => (M.realDate(d) ? `${M.pretty(d)}, ${d.slice(0, 4)}` : "");
    const nm = (a) => (a ? a.name : "");
    const plural = B.plural;
    const isMale = (a) => /^m/i.test((a && a.sex) || ""), isFemale = (a) => /^f/i.test((a && a.sex) || "");
    const isSnake = (a) => !!a && a.group === "snake";
    // the clutch's name on screen: "Pumpkin's Clutch" or "Pumpkin's Litter", with the date when she has more than one
    const cname = (c) => { const n = c.dam ? c.dam.name : "Unknown Mother"; const word = c.kind === "birth" ? "Litter" : "Clutch"; return `${n}'s ${word}`; };
    const pairName = (c) => [c.dam ? c.dam.name : "?", c.sireName].filter(Boolean).join(" × ");
    const logOf = (uid) => R.db.lists.log.find((x) => x.uid === uid);

    // ---------- lines ----------
    const entryText = (l) => B.entryText(l, R.nameOf);
    function clutchRow(c, opts = {}) {
      const cd = c.countdown, st = c.status === "incubating" ? (cd.late ? "late" : cd.soon ? "soon" : "ok") : "ok";
      const head = `${c.kind === "birth" ? "🐍" : "🥚"} ${esc(pairName(c))}${opts.noCount ? "" : ` · ${esc(c.kind === "birth" ? `${c.alive} Born Alive` : plural(c.eggs, "Egg"))}`}`;
      const sub = c.status === "incubating" ? `${cd.soon ? "🐣 " : ""}${cd.text} · Laid ${pretty(c.laid)}`
        : c.kind === "birth" ? `Born ${pretty(c.laid)}${c.waiting ? ` · ${plural(c.waiting, "Neonate")} Waiting To Be Added` : ""}`
        : `Laid ${pretty(c.laid)} · ${c.hatched ? `${c.hatched} Of ${c.eggs} Hatched${c.waiting ? ` · ${c.waiting} Waiting To Be Added` : ""}` : "None Hatched"}`;
      const btn = opts.btn ? `<div class="tdo">${opts.btn}</div>` : "";
      return `<div class="trow s-${st}"><button type="button" class="tt" data-act="brclutch" data-id="${esc(c.id)}"><div class="tn">${head}</div><div class="tx">${esc(sub)}</div></button>${btn}</div>`;
    }
    const males = (p) => p.males.map((x) => x.name).join(" / ");
    function pairRow(p) {
      const sub = [`Paired Since ${pretty(p.since)}`, p.locks ? `${plural(p.locks, "Lock")}, Last ${pretty(p.lastLock)}` : "No Locks Logged Yet"].join(" · ");
      const m = p.males[p.males.length - 1];
      // (related: clutch mates or parent and offspring, one warning line, not blocking)
      const kin = p.males.map((x) => x && x.id && B.kin ? B.kin(R.model.animals, p.dam.id, x.id) : null).find(Boolean);
      return `<div class="trow s-ok"><button type="button" class="tt" data-act="animal" data-id="${esc(p.dam.id)}"><div class="tn">💞 ${esc(p.dam.name)}${p.males.length ? ` × ${esc(males(p))}` : ""}</div><div class="tx">${esc(sub)}</div>${kin ? `<div class="tx warn brkin">⚠️ ${esc(kin.text)}</div>` : ""}</button><div class="tdo">${R.GN ? R.GN.pairBtn(p.dam, m) : ""}<button type="button" class="qb" data-act="brlock" data-id="${esc(p.dam.id)}" data-m="${esc(m ? m.id || m.name : "")}">🔒 Lock</button><button type="button" class="qb" data-act="brpairnew" data-id="${esc(p.dam.id)}" data-type="gravid">Gravid</button></div></div>`;
    }
    function gravidRow(p) {
      const sign = p.sign === "gravid" ? "" : `${B.LABEL[p.sign]} ${M.ago(p.signDate, R.model.today)}`;
      const sub = [`Gravid ${p.gravidDays === 0 ? "Since Today" : `${plural(p.gravidDays, "Day")}`}`, sign, p.males.length ? `With ${males(p)}` : ""].filter(Boolean).join(" · ");
      const preshed = isSnake(p.dam) && !p.preshed ? `<button type="button" class="qb" data-act="brpairnew" data-id="${esc(p.dam.id)}" data-type="preshed">Pre-lay Shed</button>` : "";
      return `<div class="trow s-soon"><button type="button" class="tt" data-act="animal" data-id="${esc(p.dam.id)}"><div class="tn">🤰 ${esc(p.dam.name)}</div><div class="tx">${esc(sub)}</div></button><div class="tdo">${preshed}<button type="button" class="qb acc" data-act="brclutchnew" data-id="${esc(p.dam.id)}">${B.liveGuess(p.dam) ? "Birth" : "Clutch Laid"}</button></div></div>`;
    }
    const sect = (t) => `<div class="sect" role="heading" aria-level="2">${t}</div>`;
    function seasonHtml(s) {
      // while eggs are still in: the rate so far, once something has hatched
      const rate = s.rate == null ? "" : s.left ? (s.hatched ? `So Far ${B.pct(s.rate)}` : "Still Incubating") : `Hatch Rate ${B.pct(s.rate)}`;
      const nums = [plural(s.eggs, "Egg"), `${s.good} Good`, plural(s.slugs, "Slug"), `${s.hatched} Hatched Or Born`, s.lost ? `${s.lost} Lost` : "", s.left ? `${s.left} Still Incubating` : ""].filter(Boolean).join(" · ");
      return `<div class="card brseason"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 12px"><b>${esc(s.year === R.model.today.slice(0, 4) ? `This Season (${s.year})` : s.year)}</b><b class="${s.rate == null || s.left ? "" : s.rate >= 0.5 ? "ok" : "warn"}">${esc(rate)}</b></div><div class="small muted">${esc(`${plural(s.clutches.length, "Clutch", "Clutches")} · ${plural(s.females, "Female")} · ${nums}`)}</div></div>${s.clutches.map((c) => clutchRow(c)).join("")}`;
    }

    // ---------- More → Breeding ----------
    // (the cards keep their order while the screen is open, so a second quick tap never lands on another pair; re-sorted
    // once Breeding is left: corktrust #6)
    let order = null;
    const keep = (k, list) => {
      const o = order[k] = order[k] || list.map((p) => p.dam.id);
      list.forEach((p) => { if (!o.includes(p.dam.id)) o.push(p.dam.id); });
      return list.slice().sort((x, y) => o.indexOf(x.dam.id) - o.indexOf(y.dam.id));
    };
    const forget = () => { order = null; };
    function screen() {
      const b0 = bm(); order = order || {};
      const b = { ...b0, gravid: keep("gravid", b0.gravid), pairings: keep("pairings", b0.pairings) };
      const acts = `<button type="button" class="tbtn" data-act="brpairnew">💞 Pairing</button><button type="button" class="tbtn" data-act="brclutchnew">🥚 Clutch</button>`;
      if (!b.any) return R.appbar("Breeding", acts, true) + `<main><div class="empty"><div class="ei">🥚</div><h2>No Breeding Logged Yet</h2><p>Log pairings, locks and clutches to follow the eggs from the day they're laid to the day they hatch, then add the hatchlings as animals in one tap.</p><button type="button" class="k-btn pri btn acc" data-act="brpairnew">💞 Log A Pairing</button><div><button type="button" class="link" data-act="brclutchnew">Or Log A Clutch</button></div></div></main>`;
      let h = "";
      if (b.incubating.length) h += sect(`Incubating (${b.incubating.length})`) + b.incubating.map((c) => clutchRow(c)).join("");
      if (b.waiting.length) h += sect("Hatchlings Waiting") + b.waiting.map((c) => clutchRow(c, { btn: `<button type="button" class="qb acc" data-act="brhatchlings" data-id="${esc(c.id)}">Add ${c.waiting}</button>` })).join("");
      if (b.gravid.length) h += sect(`Gravid (${b.gravid.length})`) + b.gravid.map(gravidRow).join("");
      if (b.pairings.length) h += sect(`Current Pairings (${b.pairings.length})`) + b.pairings.map(pairRow).join("");
      if (b.seasons.length) h += sect("Seasons") + b.seasons.map(seasonHtml).join("");
      if (R.GN) h += `<div class="card mlist"><button type="button" class="k-row" data-act="genopen"><span class="mi k-row-av" aria-hidden="true">🧬</span><span class="mt k-row-main"><span class="k-row-t">Genetics Calculator</span><span class="ms k-row-sub">${R.Gate.isPro() ? "" : "⭐ Pro · "}What a pairing's babies can be, with their odds</span></span><span class="chev k-chev" aria-hidden="true">›</span></button></div>`;
      h += `<p class="muted small">Eggs and hatchlings don't count toward the free limit. A hatchling counts once you add it as an animal.</p>`;
      return R.appbar("Breeding", acts, true) + `<main>${h}</main>`;
    }
    function moreSub() {
      const b = bm(), bits = [];
      if (b.incubating.length) bits.push(`${b.incubating.length} Incubating`);
      if (b.gravid.length) bits.push(`${b.gravid.length} Gravid`);
      if (b.pairings.length) bits.push(`${plural(b.pairings.length, "Pairing")}`);
      return bits.join(" · ") || "Pairings, Clutches, Hatch Rates";
    }
    // Today: the incubating clutches with their countdown ("Hatching Soon" in the last week)
    function todayHtml() {
      const b = bm(), recent = b.waiting.filter((c) => M.realDate(c.hatchDate || c.laid) && M.daysBetween(c.hatchDate || c.laid, R.model.today) <= 30);
      if (!b.incubating.length && !recent.length) return "";
      // (hatchlings not yet added as animals wait on Today too, with their Add button; corkfix #11)
      const wait = recent.length ? sect("Hatchlings Waiting") + recent.map((c) => clutchRow(c, { btn: `<button type="button" class="qb acc" data-act="brhatchlings" data-id="${esc(c.id)}">Add ${c.waiting}</button>` })).join("") : "";
      return wait + (!b.incubating.length ? "" : sect("Incubating") + b.incubating.map((c) => clutchRow(c, { btn: c.countdown.soon || c.countdown.late ? `<button type="button" class="qb acc" data-act="brhatch" data-id="${esc(c.id)}">Hatched</button>` : "" })).join(""));
    }
    // the animal page (Overview): its pairing or gravid row and its clutches, as mother or father
    function animalHtml(a) {
      const b = bm(), f = b.forAnimal(a.id);
      if (!f.clutches.length && !f.pairing && !f.gravid && !f.asMale.length) return "";
      let h = sect("Breeding");
      if (f.gravid) h += gravidRow(f.gravid); else if (f.pairing) h += pairRow(f.pairing);
      f.asMale.forEach((p) => { h += `<div class="trow s-ok"><button type="button" class="tt" data-act="animal" data-id="${esc(p.dam.id)}"><div class="tn">💞 With ${esc(p.dam.name)}</div><div class="tx">${esc(p.gravidSince ? `Gravid Since ${pretty(p.gravidSince)}` : `Paired Since ${pretty(p.since)}${p.locks ? ` · ${plural(p.locks, "Lock")}` : ""}`)}</div></button></div>`; });
      h += f.clutches.slice(0, 4).map((c) => clutchRow(c)).join("");
      if (f.clutches.length > 4) h += `<button type="button" class="k-btn sec btn wide" data-act="more:breeding">All ${f.clutches.length} In Breeding ›</button>`;
      if (!a.archived && !isMale(a)) h += `<div class="chips"><button type="button" class="qb" data-act="brpairnew" data-id="${esc(a.id)}">💞 Log Pairing</button><button type="button" class="qb" data-act="brclutchnew" data-id="${esc(a.id)}">🥚 ${B.liveGuess(a) ? "Clutch / Birth" : "Clutch Laid"}</button></div>`;
      return h;
    }
    // Details: where a hatchling came from
    // (Mother and Father are in the Family card below the details now, as links: familyHtml)
    function detailRows() { return []; }
    // Details: the Family Tree (test2140): Mother × Father, clutch mates and offspring, each a link to that animal
    function familyHtml(a) {
      const f = B.family(R.model.animals, a.id); if (!f.any) return "";
      const ln = (x) => `<button type="button" class="link fam" data-act="animal" data-id="${esc(x.id)}">${esc(x.name)}${x.archived ? " (Archived)" : ""}</button>`;
      const chips = (xs) => `<div class="chips fam">${xs.slice(0, 12).map((x) => `<button type="button" class="qb" data-act="animal" data-id="${esc(x.id)}">${esc(x.name)}${x.archived ? " (Archived)" : ""}</button>`).join("")}${xs.length > 12 ? `<span class="chip">And ${xs.length - 12} More</span>` : ""}</div>`;
      const kv = [];
      if (f.dam) kv.push(["Mother", ln(f.dam)]); else if (f.damName) kv.push(["Mother", esc(f.damName)]);
      if (f.sire) kv.push(["Father", ln(f.sire)]); else if (f.sireName) kv.push(["Father", esc(f.sireName)]);
      let h = kv.length ? `<div class="kv">${kv.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join("")}</div>` : "";
      if (f.mates.length) h += `<div class="small muted famh">${a.clutchId ? "Clutch Mates" : "Brothers And Sisters"}: ${f.mates.length}</div>${chips(f.mates)}`;
      if (f.kids.length) h += `<div class="small muted famh">Offspring: ${f.kids.length} (${f.clutches} ${f.clutches === 1 ? "Clutch" : "Clutches"})</div>${chips(f.kids)}`;
      return sect("Family") + `<div class="card">${h}</div>`;
    }
    const txtOr = (v) => (typeof v === "string" ? v : "");

    // ---------- the clutch page ----------
    function page() {
      const c = bm().byId[ui.clutch];
      if (!c) { ui.clutch = null; return null; }
      const egg = c.kind === "eggs", inc = c.status === "incubating", cd = c.countdown;
      const status = inc ? `${cd.soon ? "🐣 " : ""}${cd.text}` : egg ? (c.hatched ? `Hatched: ${c.hatched} Of ${c.eggs}` : c.lost >= c.good && c.good ? "Every Good Egg Was Lost" : "No Good Eggs") : `Born ${pretty(c.laid)}: ${c.alive} Alive`;
      const kv = [];
      kv.push([egg ? "Laid" : "Born", full(c.laid)]);
      if (inc) kv.push(["Incubating", `Day ${cd.day}`]);
      kv.push(["Mother", nm(c.dam) || "Unknown"]);
      kv.push(["Father", c.sireName || "Not Recorded"]);
      if (egg) {
        kv.push(["Eggs Laid", String(c.eggs)], ["Good", String(c.good)], ["Slugs / Infertile", String(c.slugs)]);
        if (c.lost) kv.push(["Lost", String(c.lost)]);
        kv.push(["Hatched", String(c.hatched)]);
        if (inc) kv.push(["Still Incubating", plural(c.left, "Egg")]);
        if (c.incName || c.incF != null || c.incRh != null) kv.push(["Incubator", [c.incName, c.incF != null ? `${M.fmtG(c.incF)}°F` : "", c.incRh != null ? `${M.fmtG(c.incRh)}% Humidity` : ""].filter(Boolean).join(" · ")]);
        if (c.method) kv.push(["Method", c.method]);
        if (inc) {
          const w = c.window;
          if (w.kind === "guide" || w.kind === "temp" || w.kind === "near" || w.kind === "wide") kv.push(["Hatch Window", `${B.md(w.from)}–${B.md(w.to)} (${w.label})`]);
          else { kv.push(["Hatch Window", "Typical Range Unknown"]); kv.push(["Expected Hatch", w.kind === "manual" ? full(w.from) : "Not Set"]); }
        }
      } else {
        kv.push(["Born Alive", String(c.alive)]); if (c.still) kv.push(["Stillborn", String(c.still)]); if (c.slugs) kv.push(["Slugs / Infertile", String(c.slugs)]);
      }
      if (!inc && c.rate != null) kv.push([egg ? "Hatch Rate" : "Born Alive Rate", `${B.pct(c.rate)} (${c.hatched} Of ${c.eggs})`]);
      if (c.note) kv.push(["Note", c.note]);
      // (Stephen, Jan 1 2027: at the Free limit they stay Waiting here; one line says what makes room)
      const fullNote = (n) => { if (R.Gate.isPro()) return ""; const room = Math.max(0, R.Gate.limit - R.model.active.filter((a) => !a.sample).length); return room < n ? `<div class="tx small warn">Free keeps up to ${R.Gate.limit} active animals: ${esc(R.CFG.proName)} or archiving one makes room.</div>` : ""; };
      const dam = c.dam, can = dam && !dam.archived;
      const tsd = egg && inc && dam && B.tsdOf ? B.tsdOf(dam.guide) : "";
      // 🧬 Odds for this clutch's parents (the pairing row is gone once she lays; E18 #11)
      const sire = c.sireId ? R.model.byId[c.sireId] : null;
      const odds = dam && R.GN ? R.GN.pairBtn(dam, sire || (c.sireName ? { name: c.sireName } : null)) : "";
      let acts = "";
      if (inc && can) acts = `<div class="qgrid" style="--cols:3"><button type="button" data-act="brcandle" data-id="${esc(c.id)}"><span class="qi" aria-hidden="true">🔦</span>Candled</button><button type="button" data-act="brloss" data-id="${esc(c.id)}"><span class="qi" aria-hidden="true">➖</span>Egg Loss</button><button type="button" data-act="brhatch" data-id="${esc(c.id)}"><span class="qi" aria-hidden="true">🐣</span>Hatched</button></div>`;
      const baby = c.kind === "birth" ? "Neonate" : "Hatchling";
      let kids = "";
      if (c.hatched || c.made.length) {
        kids = sect(`${baby}s`) + (c.waiting ? `<div class="trow s-soon"><div class="tt"><div class="tn">${esc(plural(c.waiting, baby))} Waiting</div><div class="tx">Add them as animals with the parents, ${c.kind === "birth" ? "birth" : "hatch"} date and species filled in.</div>${fullNote(c.waiting)}</div><div class="tdo"><button type="button" class="qb acc" data-act="brhatchlings" data-id="${esc(c.id)}">➕ Make Animals</button></div></div>` : "")
          + c.made.map((a) => `<div class="trow s-ok"><button type="button" class="tt" data-act="animal" data-id="${esc(a.id)}"><div class="tn">${esc(a.name)}${a.archived ? " (Archived)" : ""}</div><div class="tx">${esc([a.species, a.morph, a.sex].filter(Boolean).join(" · ") || "Added As An Animal")}</div></button></div>`).join("")
          // (the whole clutch at once: weights and first sheds, corktrust #19)
          + (c.made.some((a) => !a.archived) ? `<div class="acts"><button type="button" class="k-btn sec btn" data-act="batch" data-w="weight" data-clutch="${esc(c.id)}">⚖️ Weigh This Clutch</button><button type="button" class="k-btn sec btn" data-act="batch" data-w="shed" data-clutch="${esc(c.id)}">🐍 Log Sheds</button></div>` : "");
      }
      const hist = R.logRows([c.entry].concat(c.updates).slice().reverse(), { noAnimal: true });
      const edit = `<button type="button" class="tbtn" data-act="bredit" data-id="${esc(c.id)}" aria-label="Edit ${esc(cname(c))}">✏️</button>`;
      return `<div class="apage">${R.appbar(cname(c), edit, true)}<main><div class="status ${inc ? (cd.late ? "late" : cd.soon ? "warn" : "ok") : "ok"}">${esc(status)}</div><div class="muted">${esc(pairName(c))}${inc ? ` · ${esc(cd.sub)}` : ""}</div>${acts}<div class="card"><div class="kv">${kv.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join("")}</div>${tsd ? `<p class="muted small brtsd">🌡️ ${esc(tsd)}</p>` : ""}${odds ? `<div class="chips">${odds}</div>` : ""}</div>${kids}${sect("History")}${hist}</main></div>`;
    }

    // ---------- forms ----------
    const opts = (list, sel, none) => (none ? `<option value="">${esc(none)}</option>` : "") + list.map((a) => `<option value="${esc(a.id)}" ${a.id === sel ? "selected" : ""}>${esc(a.name)}${a.archived ? " (Archived)" : ""}</option>`).join("");
    const females = (keep) => R.model.animals.filter((a) => (!a.archived || a.id === keep) && !isMale(a));
    // (males of her species first: a leopard gecko isn't offered for a ball python; none of hers → every male, as before)
    const sameSp = (a, b) => !!a && !!b && ((a.guide && a.guide === b.guide) || (!!M.fold(a.species).trim() && M.fold(a.species).trim() === M.fold(b.species).trim()));
    const malesFor = (damId, keep) => {
      const all = R.model.animals.filter((a) => (!a.archived || a.id === keep) && a.id !== damId && !isFemale(a)), dam = R.model.byId[damId];
      const mine = dam && (dam.species || dam.guide) ? all.filter((a) => a.id === keep || sameSp(a, dam) || (!a.species && !a.guide)) : all;
      // (her species' only male picked: still just hers, E4 #2)
      return mine.some((a) => a.id !== keep || sameSp(a, dam)) ? mine : all;
    };
    // the father picker: one of the keeper's males, or a name typed ("Not One Of Mine")
    function sireField(damId, sel, typed) {
      const list = malesFor(damId, sel), mine = sel && list.some((a) => a.id === sel);
      const other = !mine && (sel === "__other" || !!typed);
      return `<label>Father <span class="opt">(Optional)</span><select id="b_sire">${opts(list, mine ? sel : "", "Not Recorded")}<option value="__other" ${other ? "selected" : ""}>Not One Of Mine (Type The Name)</option></select></label><input id="b_sirename" class="${other ? "" : "hidden"}" value="${esc(other ? typed || "" : "")}" maxlength="80" autocomplete="off" aria-label="Father's Name" placeholder="Father's Name">`;
    }
    const readSire = () => { const v = R.val("b_sire"); if (v === "__other") { const t = M.titleCase(R.val("b_sirename").replace(/\s+/g, " ")); return { id: "", name: t }; } const a = v && R.model.byId[v]; return a ? { id: a.id, name: a.name } : { id: "", name: "" }; };
    // (an old "10/05/2026" shows read, as Edit Entry does; R6 blocker 1)
    const dateBox = (label, v, min) => `<div class="row2"><label>${label}<input id="b_date" type="date" value="${esc(M.readDate(v) || v)}" max="${R.today()}"${min ? ` min="${esc(min)}"` : ""}></label><div></div></div>`;
    const noteBox = (v) => `<label>Note <span class="opt">(Optional)</span><textarea id="b_note" maxlength="500">${esc(v || "")}</textarea></label>`;
    const numBox = (id, label, v, opt) => `<label>${label}${opt ? ` <span class="opt">(Optional)</span>` : ""}<input id="${id}" inputmode="numeric" value="${esc(v == null ? "" : v)}"></label>`;
    const PAIR_KINDS = [["pair", "Paired"], ["lock", "Lock Observed"], ["ovul", "Ovulation"], ["preshed", "Pre-lay Shed"], ["gravid", "Gravid"]];
    // what a new pairing defaults to: the last male she was with
    // (else, for Log Pairing only, the keeper's one male of her species. E4 #2: never a male of another species, and a
    // clutch's father is only ever the male she was paired with or the one the keeper picks: "Not Recorded" otherwise)
    const lastMale = (damId, guess) => {
      const b = bm(), p = b.pairings.concat(b.gravid).find((x) => x.dam.id === damId); const m = p && p.males[p.males.length - 1];
      if (m) return { id: m.id, name: m.name };
      if (!guess) return null;
      const dam = R.model.byId[damId], ms = R.model.active.filter((a) => isMale(a) && a.id !== damId && sameSp(a, dam));
      return ms.length === 1 ? { id: ms[0].id, name: ms[0].name } : null;
    };

    function sheetHtml(s) {
      const td = R.today();
      if (s.kind === "brpair") {
        const it = s.uid && logOf(s.uid), d = it ? M.P(it.description) : {};
        const fl = females(s.dam || d.animalId);
        if (!fl.length) return R.sh("Log Pairing") + `<p class="muted">Add the female first: pairings are logged on her.</p><div class="acts"><button type="button" class="k-btn pri btn acc" data-act="addanimal">➕ Add An Animal</button></div>`;
        const dam = R.model.byId[s.dam] || fl[0];
        const type = s.type || d.type || "pair";
        const kinds = PAIR_KINDS.filter(([k]) => k === type || !B.SNAKE_ONLY.includes(k) || isSnake(dam));
        const withMale = type === "pair" || type === "lock";
        const lm = !it && s.sire == null ? lastMale(dam.id, true) : null;
        const sire = s.sire != null ? s.sire : it ? d.mateId || (d.what ? "__other" : "") : lm ? lm.id || "__other" : "";
        const typed = s.sirename != null ? s.sirename : it ? (d.mateId ? "" : d.what || "") : lm && !lm.id ? lm.name : "";
        const male = `<label>${type === "pair" ? "Paired With" : "Male"}${type === "lock" ? ` <span class="opt">(Optional)</span>` : ""}<select id="b_sire">${opts(malesFor(dam.id, sire), sire === "__other" ? "" : sire, "Pick The Male")}<option value="__other" ${sire === "__other" ? "selected" : ""}>Not One Of Mine (Type The Name)</option></select></label><input id="b_sirename" class="${sire === "__other" ? "" : "hidden"}" value="${esc(sire === "__other" ? typed : "")}" maxlength="80" autocomplete="off" aria-label="Male's Name" placeholder="Male's Name">`;
        return R.sh(it ? `Edit ${B.LABEL[d.type] || "Pairing"}` : { lock: "Log A Lock", ovul: "Log Ovulation", preshed: "Log Pre-lay Shed", gravid: "Log Gravid" }[type] || "Log Pairing") + `<label>Female<select id="b_dam">${opts(fl, dam.id)}</select></label><label>What Happened</label><div class="pick" role="group">${kinds.map(([k, t]) => `<button type="button" data-act="brpk" data-v="${k}" aria-pressed="${k === type}">${t}</button>`).join("")}</div>${withMale ? male : ""}${type === "preshed" ? `<div class="hint">Most snakes lay about four weeks after the pre-lay shed. Get the nest box ready.</div>` : type === "ovul" ? `<div class="hint">Ovulation shows as a big mid-body swelling for a day or so. The pre-lay shed usually follows in two to three weeks.</div>` : ""}${dateBox("Date", s.date || d.date || td)}${noteBox(s.note != null ? s.note : d.note)}` + R.acts("Save");
      }
      if (s.kind === "brclutch") {
        const it = s.uid && logOf(s.uid), d = it ? M.P(it.description) : {};
        const fl = females(s.dam || d.animalId);
        if (!fl.length) return R.sh("Log A Clutch") + `<p class="muted">Add the mother first: clutches are logged on her.</p><div class="acts"><button type="button" class="k-btn pri btn acc" data-act="addanimal">➕ Add An Animal</button></div>`;
        const dam = R.model.byId[s.dam || d.animalId] || fl[0];
        const kind = s.ckind || (it ? (d.type === "birth" ? "birth" : "eggs") : B.liveGuess(dam) ? "birth" : "eggs");
        const v = (k, dv) => (s.f && s.f[k] != null ? s.f[k] : it ? (d[k] == null ? "" : d[k]) : dv == null ? "" : dv);
        const lm = !it && !(s.f && s.f.sire != null) ? lastMale(dam.id) : null;
        // (an older clutch with no father written down: the male she was paired with before it)
        const c0 = it ? bm().byId[d.id] : null, gs = c0 && c0.sireGuessed ? { id: c0.sireId, name: c0.sireName } : null;
        const sire = s.f && s.f.sire != null ? s.f.sire : it ? d.mateId || (d.what ? "__other" : gs ? gs.id || "__other" : "") : lm ? lm.id || "__other" : "";
        const typed = s.f && s.f.sirename != null ? s.f.sirename : it ? (d.mateId ? "" : d.what || (gs && !gs.id ? gs.name : "")) : lm && !lm.id ? lm.name : "";
        const date = v("date", td);
        let body = "";
        if (kind === "eggs") {
          const inc = B.incOf(G() && dam.guide ? G().byId(dam.guide) : null);
          // (the guide not loaded yet: say so and load it, never "no incubation time" for a species it has; corkfix #2)
          const wait = !G() && !!dam.guide && !s.guideTried;
          if (wait) { s.guideTried = true; R.loadGuide().catch(() => null).then(() => { if (R.ui.sheet === s) redraw({ guideTried: true }); }); }
          const w = inc ? B.hatchWindow({ laid: M.readDate(date) || td, incF: M.num(v("incF")) }, inc) : null;
          const methods = B.METHODS, mv = String(v("method"));
          body = `<div class="row2">${numBox("b_count", "Eggs Laid", v("count"))}<div></div></div><div class="row2">${numBox("b_good", "Good", v("good"), true)}${numBox("b_slugs", "Slugs / Infertile", v("slugs"), true)}</div><div class="hint">Leave Good blank to count every egg that isn't a slug. Candling later can change both.</div>`
            + `<div class="sect" role="heading" aria-level="2">Incubator <span class="muted small">(Optional)</span></div><label>Incubator<input id="b_incname" value="${esc(v("incName"))}" autocomplete="off" maxlength="60" placeholder="Incubator 1"></label><div class="row2"><label>Temp (°F)<input id="b_incf" inputmode="decimal" value="${esc(v("incF"))}"></label><label>Humidity (%)<input id="b_incrh" inputmode="decimal" value="${esc(v("incRh"))}"></label></div>`
            + `<label for="b_method">Method <span class="opt">(Optional)</span></label><div class="pick" role="group" aria-label="Pick A Method">${methods.map((x) => `<button type="button" data-act="brmethod" data-v="${esc(x)}" aria-pressed="${mv.toLowerCase() === x.toLowerCase()}">${esc(x)}</button>`).join("")}</div><input id="b_method" value="${esc(mv)}" autocomplete="off" maxlength="60" aria-label="Method" placeholder="Or type the method">`
            + (w ? `<div class="hint ok">📖 From the care guide (${esc(w.label)}): hatching ${esc(B.md(w.from))}–${esc(B.md(w.to))}. It follows the laid date and the incubator temp.</div>` : wait ? `<div class="hint" id="b_guidewait">📖 Checking the care guide for ${esc(dam.species || "this species")}…</div>` : `<div class="sect" role="heading" aria-level="2">Expected Hatch <span class="muted small">(Optional)</span></div><div class="hint">Typical Range Unknown: the care guide has no incubation time for ${esc(dam.species || "this species")}. Add the date you expect, for a countdown on Today.</div><div class="row2"><label>Expected Hatch<input id="b_expect" type="date" value="${esc(v("expect"))}"></label><div></div></div>`);
        } else {
          body = `<div class="row2">${numBox("b_count", "Born Alive", v("count"))}${numBox("b_still", "Stillborn", v("still"), true)}</div><div class="row2">${numBox("b_slugs", "Slugs / Infertile", v("slugs"), true)}<div></div></div>`;
        }
        const title = it ? (d.type === "birth" ? "Edit Birth" : "Edit Clutch") : kind === "birth" ? "Log A Birth" : "Log A Clutch";
        return R.sh(title) + `<label>Mother<select id="b_dam">${opts(fl, dam.id)}</select></label>${sireField(dam.id, sire, typed)}<label>Eggs Or Live Young</label><div class="pick" role="group"><button type="button" data-act="brkind" data-v="eggs" aria-pressed="${kind === "eggs"}">🥚 Eggs</button><button type="button" data-act="brkind" data-v="birth" aria-pressed="${kind === "birth"}">🐍 Live Birth</button></div>${dateBox(kind === "birth" ? "Born" : "Laid", date)}${body}${noteBox(v("note"))}` + R.acts(it ? "Save Changes" : "Save");
      }
      if (["brcandle", "brloss", "brhatch"].includes(s.kind)) {
        const it = s.uid && logOf(s.uid), d = it ? M.P(it.description) : {};
        const c = bm().byId[s.cid || d.clutchId];
        if (!c) return R.sh("Clutch") + `<p class="muted">This clutch is gone.</p>`;
        const head = `<p class="muted">${esc(pairName(c))} · Laid ${esc(pretty(c.laid))} · ${esc(`${c.good} Good, ${c.hatched} Hatched${c.lost ? `, ${c.lost} Lost` : ""}`)}</p>`;
        if (s.kind === "brcandle") return R.sh(it ? "Edit Candling" : `Candled ${cname(c)}`) + head + `<div class="row2">${numBox("b_good", "Good", it ? d.good : c.good)}${numBox("b_slugs", "Slugs / Infertile", it ? d.slugs : c.slugs)}</div><div class="hint">Of the ${esc(plural(c.eggs, "egg"))} laid. Veins and a pink glow mean good; yellow and no veins usually means a slug.</div>${dateBox("Date", d.date || td, c.laid)}${noteBox(d.note)}` + R.acts("Save");
        if (s.kind === "brloss") return R.sh(it ? "Edit Egg Loss" : `Egg Loss: ${cname(c)}`) + head + `<div class="row2">${numBox("b_count", "Eggs Lost", it ? d.count : 1)}<div></div></div><div class="hint">Moldy, collapsed or failed eggs. ${esc(plural(c.left + (it ? M.num(d.count) || 0 : 0), "egg"))} still incubating.</div>${dateBox("Date", d.date || td, c.laid)}${noteBox(d.note)}` + R.acts("Save");
        return R.sh(it ? "Edit Hatch" : `Hatched: ${cname(c)}`) + head + `<div class="row2">${numBox("b_count", "How Many Hatched", it ? d.count : c.left)}<div></div></div><div class="hint">${esc(plural(c.left + (it ? M.num(d.count) || 0 : 0), "egg"))} still incubating. After saving, add the hatchlings as animals from the clutch page.</div>${dateBox("Date", d.date || td, c.laid)}${noteBox(d.note)}` + R.acts("Save");
      }
      if (s.kind === "brhatchlings") {
        const c = bm().byId[s.cid]; if (!c) return R.sh("Hatchlings") + `<p class="muted">This clutch is gone.</p>`;
        const baby = c.kind === "birth" ? "Neonate" : "Hatchling";
        if (!c.waiting) return R.sh(`${baby}s`) + `<p>Every ${esc(baby.toLowerCase())} from ${esc(cname(c))} is already an animal.</p><div class="acts"><button type="button" class="k-btn pri btn acc" data-act="close">Done</button></div>`;
        const names = B.hatchlingNames(c.waiting, c.made.length + 1, R.model.animals.map((a) => a.name));
        const room = R.Gate.isPro() ? Infinity : Math.max(0, R.Gate.limit - R.model.active.filter((a) => !a.sample).length);
        const dam = c.dam || {}, mf = (s.f || {});
        // (Morph starts empty: a baby's morph isn't the mother's. The parents' morphs and Normal are offered as picks, and
        // Sex and Hets can be set per baby; corkfix #1)
        const sire = c.sireId ? R.model.byId[c.sireId] : null;
        const picks = [...new Set(["Normal", dam.morph, sire && sire.morph].map((x) => String(x || "").trim()).filter(Boolean))];
        // (Pro: Hets start with what the pairing makes likely, from the Genetics Calculator; E18 #4. Pro only, decided:
        // Stephen Jan 1 2027; test6987 locks it)
        const kidHets = R.Gate.isPro() && R.GN && R.GN.babyHets && c.dam && sire ? R.GN.babyHets(c.dam, sire) : "";
        const hetsNote = kidHets ? `<p class="muted small brkidhets">🧬 Hets are filled in from the parents' genes (${esc(kidHets)}). A baby that shows the gene keeps it in Morph. Change any you know better.</p>` : `<p class="muted small brkidhets">Hets aren't filled in for you: type any each baby may carry.</p>`;
        const sexOpt = (v) => [["", "Unknown"], ["Male", "Male"], ["Female", "Female"]].map(([k, t]) => `<option value="${k}"${String(v || "") === k ? " selected" : ""}>${t}</option>`).join("");
        const rows = names.map((n, i) => `<div class="card brkid"><div class="row2"><label>Name<input id="b_n${i}" value="${esc(mf["n" + i] != null ? mf["n" + i] : n)}" autocomplete="off" maxlength="60"></label><label>Morph <span class="opt">(Optional)</span><input id="b_m${i}" value="${esc(mf["m" + i] != null ? mf["m" + i] : "")}" autocomplete="off" list="brmorphs" placeholder="Unknown"></label></div><div class="row2"><label>Sex<select id="b_x${i}">${sexOpt(mf["x" + i])}</select></label><label>Hets <span class="opt">(Optional)</span><input id="b_h${i}" value="${esc(mf["h" + i] != null ? mf["h" + i] : kidHets)}" autocomplete="off" maxlength="80" placeholder="e.g. Het Clown"></label></div><button type="button" class="k-btn sec btn wide" data-act="brmake" data-i="${i}">➕ Add ${esc(mf["n" + i] || n)}</button></div>`).join("") + `<datalist id="brmorphs">${picks.map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>`;
        const parents = [dam.morph ? `${dam.name || "the mother"}: ${[dam.morph, dam.hets].filter(Boolean).join(" ")}` : "", sire && sire.morph ? `${sire.name}: ${[sire.morph, sire.hets].filter(Boolean).join(" ")}` : ""].filter(Boolean);
        const g0 = G(), ge0 = g0 && dam.guide ? g0.byId(dam.guide) : null, gf0 = ge0 && g0.fill ? g0.fill(ge0, "baby") : null;
        const care = gf0 && gf0.feedDays ? ` They start on the care guide's ${baby.toLowerCase()} feeding: every ${gf0.feedDays} days${gf0.preyPct ? `, prey ${gf0.preyPct[0]}–${gf0.preyPct[1]}% of body weight` : ""}.` : !g0 && dam.guide ? " Checking the care guide for their feeding…" : "";
        if (!g0 && dam.guide && !s.guideAsk) { s.guideAsk = true; R.loadGuide().then(() => { if (R.ui.sheet === s) { keepForm(s); R.openSheet("brhatchlings", { cid: s.cid, f: s.f, guideAsk: true }); } }).catch(() => {}); }
        const lim = room === Infinity ? "" : `<p class="small ${room < c.waiting ? "warn" : "muted"}">${room ? `Free keeps up to ${R.Gate.limit} active animals: room for ${room} more.` : `Free keeps up to ${R.Gate.limit} active animals and you have ${R.model.active.filter((a) => !a.sample).length}.`} ${esc(R.CFG.proName)} removes the limit.</p>`;
        return R.sh(`${baby}s: ${pairName(c)}`) + `<p class="muted small">Each one is added with ${esc([dam.species, c.dam ? `${c.dam.name} as mother` : "", c.sireName ? `${c.sireName} as father` : ""].filter(Boolean).join(", "))} and ${esc(pretty(c.hatchDate || c.laid))} as its ${c.kind === "birth" ? "birthday" : "hatch day"}.${esc(care)} Change any name first.</p>${parents.length ? `<p class="muted small">Parents' morphs: ${esc(parents.join(" · "))}. Leave Morph empty until you know it.</p>` : ""}${hetsNote}${lim}${rows}<div class="err hidden" id="sherr" role="alert"></div><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button><button type="button" class="k-btn pri btn acc" data-act="brmakeall">➕ Add All ${c.waiting}</button></div>`;
      }
      return R.sh("");
    }
    const owns = (k) => /^br/.test(k);

    // ---------- saving ----------
    const nowTs = () => R.now();
    // an entry changed in place (same id and time, so sync and Undo match it), its line made again by ReptileLogic
    function rewrite(it, nd, old) {
      const d0 = M.readDate(old.date), shift = nd.date !== old.date && d0 ? M.dnum(nd.date) - M.dnum(d0) : 0;
      if (shift) nd.sortKey = (+old.sortKey || M.dnum(d0)) + shift;
      const an = R.model.byId[nd.animalId];
      const plan = R.L.log(R.db.forLogic(), { type: nd.type, animal: an ? an.name : "", date: M.readDate(nd.date) || nd.date, note: nd.note, count: nd.count, what: nd.what }, +old.ts || nowTs(), R.zone ? R.zone(+old.ts || nowTs()) : undefined);
      nd.updated = nowTs(); nd.v = (+old.v || 1) + 1;
      it.description = JSON.stringify(nd);
      if (plan.result.ok) it.summary = plan.result.summary;
    }
    const setOpt = (o, k, v) => { if (v == null || v === "") delete o[k]; else o[k] = v; };
    const err = R.sheetErr;
    // R6 blocker 1 (the D9 #6 rule, as saveEditLog): an Edit saved as shown writes nothing ("No Changes"); a box left as
    // shown keeps the stored value ("10/05/2026", Lock "rex", Incubator "88°F", "perlite") and isn't checked again
    const same = (...ids) => !!R.changed && !R.changed(...ids);
    const unchanged = () => !!R.anyChanged && !R.anyChanged();
    const noChanges = () => { R.closeSheet(); R.toast("No Changes"); return false; };
    // a number box: an untouched one gives the stored value read (for the sums) and is never refused
    const numK = (id, label, o, oldV) => (oldV !== undefined && same(id) ? { v: M.num(oldV), keep: true } : R.numIn(id, label, o));
    // the stored date when the box is left as shown
    const dateK = (old) => (old && same("b_date") ? { v: old.date, keep: true } : R.dateIn("b_date"));
    // put back the stored value of each field whose boxes weren't touched
    const keepUntouched = (nd, old, pairs) => pairs.forEach(([keys, ids]) => { if (!ids.some((id) => (id[0] === "@" ? D.querySelector(`#sheethost [data-act="${id.slice(1)}"]`) : $(id)))) return; if (same(...ids)) keys.forEach((k) => { if (k in old) nd[k] = old[k]; else delete nd[k]; }); });
    function save(s) {
      if (s.kind === "brpair") {
        const it0 = s.uid && logOf(s.uid), old0 = it0 ? M.P(it0.description) : null;
        if (old0 && unchanged()) return noChanges();
        const dam = R.model.byId[R.val("b_dam")]; if (!dam) return err("Pick The Female", "b_dam");
        const type = R.pressed("brpk") || "pair", dt = dateK(old0); if (dt.err) return err(dt.err, "b_date");
        const withMale = type === "pair" || type === "lock", keepM = !!old0 && withMale && same("b_sire", "b_sirename", "@brpk", "b_dam");
        const m = keepM ? { id: old0.mateId || "", name: old0.what || "" } : withMale ? readSire() : { id: "", name: "" };
        if (type === "pair" && !m.name) return err(R.val("b_sire") === "__other" ? "Male: Type His Name" : "Paired With: Pick The Male", R.val("b_sire") === "__other" ? "b_sirename" : "b_sire");
        if (m.id && m.id === dam.id) return err("Male: Pick Another Animal", "b_sire");
        const note = R.val("b_note");
        const msg = `${dam.name} ${B.LABEL[type]}${m.name ? ` With ${m.name}` : ""}`;
        if (s.uid) {
          const it = logOf(s.uid); if (!it) return R.closeSheet();
          const old = M.P(it.description), nd = { ...old, type, animalId: dam.id, date: dt.v };
          setOpt(nd, "note", note); setOpt(nd, "mateId", m.id); setOpt(nd, "what", m.name);
          keepUntouched(nd, old, [[["note"], ["b_note"]], [["type"], ["@brpk"]]]);
          if (keepM) { setOpt(nd, "mateId", old.mateId); setOpt(nd, "what", old.what); }
          return R.run(() => { if (!R.db.lists.log.includes(it)) return { error: "This Entry Was Deleted" }; rewrite(it, nd, old); return { msg: `Saved: ${msg}` }; });
        }
        const x = { type, animal: dam.name, date: dt.v, note: note || undefined }; if (m.name) x.what = m.name; if (m.id) x.extra = { mateId: m.id };
        return R.run(() => { const r = R.logEntry(x); return r.ok ? { msg: `Logged: ${msg}` } : { error: r.error }; });
      }
      if (s.kind === "brclutch") {
        const it = s.uid && logOf(s.uid), old = it ? M.P(it.description) : null;
        if (old && unchanged()) return noChanges();
        const o = old || {}, K = old ? (k) => o[k] : () => undefined;
        const dam = R.model.byId[R.val("b_dam")]; if (!dam) return err("Pick The Mother", "b_dam");
        const kind = R.pressed("brkind") || "eggs", birth = kind === "birth", dt = dateK(old); if (dt.err) return err(dt.err, "b_date");
        const keepM = !!old && same("b_sire", "b_sirename", "b_dam");
        const m = keepM ? { id: o.mateId || "", name: o.what || "" } : readSire(); if (!keepM && R.val("b_sire") === "__other" && !m.name) return err("Father: Type The Name Or Pick Not Recorded", "b_sirename");
        const c0 = it ? bm().byId[old.id] : null;
        const f = {};
        const cnt = numK("b_count", birth ? "Born Alive" : "Eggs Laid", { min: 0, max: 500, int: true, req: true }, K("count")); if (cnt.err) return err(cnt.err, "b_count");
        const sl = numK("b_slugs", "Slugs / Infertile", { min: 0, max: 500, int: true }, K("slugs")); if (sl.err) return err(sl.err, "b_slugs");
        // the sums are checked only when one of their boxes was changed (old entries from the HA chat stay as they are)
        const counts = !old || !same("b_count", "b_good", "b_slugs", "b_still", "@brkind");
        if (birth) {
          const st = numK("b_still", "Stillborn", { min: 0, max: 500, int: true }, K("still")); if (st.err) return err(st.err, "b_still");
          if (counts && !cnt.v && !st.v && !sl.v) return err("Born Alive: Enter How Many", "b_count");
          if (counts && c0 && c0.made.length > cnt.v) return err(`Born Alive: ${plural(c0.made.length, "Neonate")} Already Added As Animals`, "b_count");
          f.count = cnt.v; f.still = st.v; f.slugs = sl.v;
        } else {
          if (counts && !cnt.v) return err("Eggs Laid: Enter How Many (1 Or More)", "b_count");
          const gd = numK("b_good", "Good", { min: 0, max: 500, int: true }, K("good")); if (gd.err) return err(gd.err, "b_good");
          if (counts && (gd.v || 0) + (sl.v || 0) > cnt.v) return err(`Good And Slugs: ${(gd.v || 0) + (sl.v || 0)} Is More Than The ${cnt.v} Eggs Laid`, gd.v != null ? "b_good" : "b_slugs");
          const good = gd.v != null ? gd.v : cnt.v - (sl.v || 0);
          if (counts && c0 && c0.kind === "eggs" && !c0.updates.some((u) => u.d.type === "candle") && good < c0.hatched + c0.lost) return err(`Good: ${c0.hatched + c0.lost} Have Hatched Or Been Lost Already`, "b_good");
          const tf = numK("b_incf", "Incubator Temp", { min: -1e6, max: 1e6 }, K("incF")); if (!tf.keep && (tf.err || (tf.v != null && (tf.v < 50 || tf.v > 110)))) return err("Incubator Temp: Enter °F Between 50 And 110", "b_incf");
          const rh = numK("b_incrh", "Incubator Humidity", { min: -1e6, max: 1e6 }, K("incRh")); if (!rh.keep && (rh.err || (rh.v != null && (rh.v < 0 || rh.v > 100)))) return err("Incubator Humidity: Enter A Percent From 0 To 100", "b_incrh");
          const ex = R.val("b_expect"); if (ex && !(old && same("b_expect", "b_date")) && (!M.realDate(ex) || ex < (M.readDate(dt.v) || dt.v))) return err("Expected Hatch: Pick A Date After The Laid Date", "b_expect");
          Object.assign(f, { count: cnt.v, good: gd.v, slugs: sl.v, incName: M.titleCase(R.val("b_incname").replace(/\s+/g, " ")), incF: tf.v, incRh: rh.v, method: M.titleCase(R.val("b_method").replace(/\s+/g, " ")), expect: ex });
        }
        const note = R.val("b_note");
        const what = birth ? `${f.count} Born Alive` : plural(f.count, "Egg");
        if (it) {
          const nd = { ...old, type: birth ? "birth" : "clutch", animalId: dam.id, date: dt.v };
          ["good", "slugs", "still", "incName", "incF", "incRh", "method", "expect"].forEach((k) => setOpt(nd, k, f[k]));
          nd.count = f.count; setOpt(nd, "note", note); setOpt(nd, "mateId", m.id); setOpt(nd, "what", m.name);
          if (same("@brkind")) keepUntouched(nd, old, [[["count"], ["b_count"]], [["good"], ["b_good"]], [["slugs"], ["b_slugs"]], [["still"], ["b_still"]], [["incName"], ["b_incname"]], [["incF"], ["b_incf"]], [["incRh"], ["b_incrh"]], [["method"], ["b_method", "@brmethod"]], [["expect"], ["b_expect"]]]);
          keepUntouched(nd, old, [[["note"], ["b_note"]]]);
          if (keepM) { setOpt(nd, "mateId", old.mateId); setOpt(nd, "what", old.what); }
          return R.run(() => { if (!R.db.lists.log.includes(it)) return { error: "This Entry Was Deleted" }; rewrite(it, nd, old); return { msg: `Saved: ${dam.name}'s ${birth ? "Litter" : "Clutch"} · ${what}` }; });
        }
        const extra = {}; ["good", "slugs", "still", "incName", "incF", "incRh", "method", "expect"].forEach((k) => { if (f[k] != null && f[k] !== "") extra[k] = f[k]; });
        if (m.id) extra.mateId = m.id;
        const x = { type: birth ? "birth" : "clutch", animal: dam.name, count: f.count, date: dt.v, note: note || undefined, extra }; if (m.name) x.what = m.name;
        let newId = null;
        return R.run(() => { const r = R.logEntry(x); if (!r.ok) return { error: r.error }; newId = r.id; return { msg: `Logged: ${dam.name} ${birth ? "Live Birth" : "Clutch Laid"} · ${what}` }; }).then((ok) => { if (ok && newId) { const lid = String(newId).replace(/^ha-/, "app-"); if (bm().byId[lid]) R.go(() => { ui.clutch = lid; }); } return ok; });
      }
      if (["brcandle", "brloss", "brhatch"].includes(s.kind)) {
        const it = s.uid && logOf(s.uid), old = it ? M.P(it.description) : null;
        const c = bm().byId[s.cid || (old && old.clutchId)]; if (!c) return R.closeSheet();
        if (old && unchanged()) return noChanges();
        const K = old ? (k) => old[k] : () => undefined;
        const dt = dateK(old); if (dt.err) return err(dt.err, "b_date");
        if (!dt.keep && dt.v < c.laid) return err(`Date: Can't Be Before The Clutch Was Laid (${pretty(c.laid)})`, "b_date");
        const note = R.val("b_note"), mine = it ? M.num(old.count) || 0 : 0, f = {};
        let msg = "";
        if (s.kind === "brcandle") {
          const gd = numK("b_good", "Good", { min: 0, max: 500, int: true, req: true }, K("good")); if (gd.err) return err(gd.err, "b_good");
          const sl = numK("b_slugs", "Slugs / Infertile", { min: 0, max: 500, int: true }, K("slugs")); if (sl.err) return err(sl.err, "b_slugs");
          const counts = !old || !same("b_good", "b_slugs");
          if (counts && gd.v + (sl.v || 0) > c.eggs) return err(`Good And Slugs: ${gd.v + (sl.v || 0)} Is More Than The ${c.eggs} Eggs Laid`, "b_good");
          if (counts && gd.v < c.hatched + c.lost) return err(`Good: ${c.hatched + c.lost} Have Hatched Or Been Lost Already`, "b_good");
          f.good = gd.v; f.slugs = sl.v != null ? sl.v : c.eggs - gd.v;
          msg = `Candled ${cname(c)} · ${f.good} Good · ${plural(f.slugs, "Slug")}`;
        } else {
          const room = c.left + mine;
          const n = numK("b_count", s.kind === "brloss" ? "Eggs Lost" : "How Many Hatched", { min: 1, max: 500, int: true, req: true }, K("count")); if (n.err) return err(n.err, "b_count");
          if (!n.keep && n.v > room) return err(`${s.kind === "brloss" ? "Eggs Lost" : "How Many Hatched"}: Only ${plural(room, "Egg")} ${room === 1 ? "Is" : "Are"} Still Incubating`, "b_count");
          if (!n.keep && s.kind === "brhatch" && it && c.hatched - mine + n.v < c.made.length) return err(`How Many Hatched: ${plural(c.made.length, "Hatchling")} Already Added As Animals`, "b_count");
          f.count = n.v;
          msg = s.kind === "brloss" ? `${plural(n.v, "Egg")} Lost From ${cname(c)}` : `${n.v} Hatched From ${cname(c)}${c.left + mine - n.v > 0 ? ` · ${plural(c.left + mine - n.v, "Egg")} Still Incubating` : ""}`;
        }
        const type = { brcandle: "candle", brloss: "eggloss", brhatch: "hatch" }[s.kind];
        if (it) {
          const nd = { ...old, date: dt.v }; setOpt(nd, "note", note); Object.keys(f).forEach((k) => { nd[k] = f[k]; });
          keepUntouched(nd, old, [[["note"], ["b_note"]], [["good"], ["b_good"]], [["slugs"], ["b_slugs"]], [["count"], ["b_count"]]]);
          return R.run(() => { if (!R.db.lists.log.includes(it)) return { error: "This Entry Was Deleted" }; rewrite(it, nd, old); return { msg: `Saved: ${msg}` }; });
        }
        const dam = c.dam; if (!dam) return err("This Clutch's Mother Is Gone");
        const x = { type, animal: dam.name, date: dt.v, note: note || undefined, extra: { clutchId: c.id } };
        if (f.count != null) x.count = f.count;
        if (s.kind === "brcandle") { x.extra.good = f.good; x.extra.slugs = f.slugs; }
        // (Hatched: the toast offers Add Hatchlings straight away; corkfix #11)
        const go = s.kind === "brhatch" && c.kind !== "birth" ? { label: "Add Hatchlings", fn: () => { const c2 = bm().byId[c.id]; if (c2 && c2.waiting) R.openSheet("brhatchlings", { cid: c.id }); } } : s.kind === "brhatch" ? { label: "Add Neonates", fn: () => { const c2 = bm().byId[c.id]; if (c2 && c2.waiting) R.openSheet("brhatchlings", { cid: c.id }); } } : undefined;
        return R.run(() => { const r = R.logEntry(x); return r.ok ? { msg: `Logged: ${msg}`, act: go } : { error: r.error }; });
      }
      if (s.kind === "brhatchlings") return makeAnimals(s, null);
    }
    // the typed names and morphs, kept when the sheet is drawn again
    const keepForm = (s) => { const f = {}; D.querySelectorAll('#sheethost [id^="b_n"], #sheethost [id^="b_m"], #sheethost [id^="b_x"], #sheethost [id^="b_h"]').forEach((e) => { f[e.id.slice(2)] = e.value; }); s.f = f; return f; };
    // hatchlings → animals: one (index i) or all waiting; with the parents, the hatch date as birthday, the species
    // and care settings from the mother (the guide's hatchling feeding when she's linked to it). One Undo takes them all back.
    function makeAnimals(s, one) {
      const c = bm().byId[s.cid]; if (!c) return R.closeSheet();
      // (the guide's hatchling feeding needs the guide: loaded first when it isn't yet, then saved; corkfix #1)
      if (!G() && c.dam && c.dam.guide && !s.guideTried) { s.guideTried = true; return R.loadGuide().catch(() => null).then(() => (R.ui.sheet === s ? makeAnimals(s, one) : false)); }
      const names = B.hatchlingNames(c.waiting, c.made.length + 1, R.model.animals.map((a) => a.name));
      const idx = one != null ? [one] : names.map((x, i) => i);
      const want = idx.map((i) => ({ i, name: M.titleCase(R.val("b_n" + i).replace(/\s+/g, " ")), morph: M.titleCase(R.val("b_m" + i).replace(/\s+/g, " ")), sex: R.val("b_x" + i), hets: M.titleCase(R.val("b_h" + i).replace(/\s+/g, " ")) }));
      for (const w of want) {
        if (!w.name) return err("Name: Give Each One A Name", "b_n" + w.i);
        const dup = R.model.animals.find((a) => a.name.toLowerCase() === w.name.toLowerCase());
        if (dup) return err(`Name: ${dup.name} Already Exists${dup.archived ? " (Archived)" : ""}`, "b_n" + w.i);
        if (want.some((o) => o !== w && o.name.toLowerCase() === w.name.toLowerCase())) return err(`Name: ${w.name} Is Used Twice`, "b_n" + w.i);
      }
      const room = R.Gate.isPro() ? Infinity : Math.max(0, R.Gate.limit - R.model.active.filter((a) => !a.sample).length);
      const baby = c.kind === "birth" ? "Neonate" : "Hatchling";
      if (!room) { R.closeSheet(); R.toast(`⚠️ Free Keeps Up To ${R.Gate.limit} Active Animals: Get ${R.CFG.proName} Or Archive One To Add ${one != null ? want[0].name : `These ${baby}s`}`); R.openSheet("pro", { why: "hatch" }); return false; }
      const add = want.slice(0, room), left = want.length - add.length;
      const dam = c.dam || {}, g = G(), ge = g && dam.guide ? g.byId(dam.guide) : null, gf = ge && g.fill ? g.fill(ge, "baby") : null;
      const born = c.hatchDate || c.laid;
      const kept = keepForm(s);
      // (a mother's older species longer than the Species box is cut to fit and named, as Hand Over cuts it: never 0 added, R9 #8)
      const sp0 = typeof dam.species === "string" ? dam.species : "", spCut = sp0.length > 80, species = spCut ? sp0.slice(0, 80).trim() : sp0;
      // (the same for a typed father's name over 80 and a pairing line over 200, R10 #1: cut and named, never 0 added)
      const sn0 = c.sireId ? "" : String(c.sireName || ""), snCut = sn0.length > 80, sireName = snCut ? sn0.slice(0, 80).trim() : sn0;
      const gd0 = typeof dam.guide === "string" ? dam.guide : "", gdBad = gd0.length > 80, guide = gdBad ? "" : dam.guide || ""; // (a guide id longer than any guide's is no guide: left off and named)
      const ln0 = String(pairName(c) || ""), lnCut = ln0.length > 200, lineage = lnCut ? ln0.slice(0, 200).trim() : ln0;
      // (the first feeder, so Done For All works from the first meal, corktrust: a hatchling-sized freezer size when the mother
      // eats rodents (Rat Pup, Pinky, Fuzzy, Hopper), else a hatchling's rodent by the mother's prey, else the mother's own)
      const fzs = (R.model && R.model.freezer) || [], dp = String(dam.prey || ""), dfz = fzs.find((f) => f.id === dam.freezerItem);
      const rodent = /rat|mouse|mice|rodent|pinky|pinkie|fuzzy|hopper/i.test(`${dp} ${dfz ? dfz.name : ""}`);
      const small = rodent ? fzs.find((f) => /pup|pink|fuzz|hopper/i.test(f.name) && (!/rat/i.test(`${dp} ${dfz ? dfz.name : ""}`) || /rat/i.test(f.name))) || fzs.find((f) => /pup|pink|fuzz|hopper/i.test(f.name)) : null;
      const first = small ? { prey: small.name, freezerItem: small.id } : rodent ? { prey: /rat/i.test(`${dp} ${dfz ? dfz.name : ""}`) ? "Rat Pup" : "Pinky Mouse", freezerItem: "" } : { prey: dp, freezerItem: dam.freezerItem || "" };
      return R.run(() => {
        let k = c.made.length;
        for (const w of add) {
          k++;
          const ch = { species, guide, group: M.groupOf(dam), morph: w.morph, hets: w.hets || "", sex: /^(Male|Female)$/.test(w.sex || "") ? w.sex : "", stage: "baby", feedMode: dam.feedMode || "schedule", noFeedTracking: dam.feedMode === "none", feedDays: (gf && gf.feedDays) || dam.feedDays || 7, trackWeight: dam.trackWeight !== false, prey: first.prey || "", freezerItem: first.freezerItem || "", acquired: born, hatched: born, dam: c.damId, sire: c.sireId || "", sireName, clutchId: c.id, hatchNo: k, source: "Own Breeding", lineage, care: { ...(dam.care || {}) }, careSet: {}, gear: [], qSince: "", qDays: "" };
          Object.keys(ch.care).forEach((x) => { ch.careSet[x] = R.today(); });
          const tgt = (gf && gf.tgt && Object.keys(gf.tgt).length ? gf.tgt : dam.tgt) || {}; if (Object.keys(tgt).length) ch.tgt = JSON.parse(JSON.stringify(tgt));
          if (gf && gf.preyPct && dam.group === "snake") ch.preyPct = gf.preyPct.slice();
          const plan = R.L.update(R.db.forLogic(), { animal: w.name, add: true, changes: ch }, R.stamp(), R.zone ? R.zone(R.now()) : undefined);
          if (!plan.result.ok) return { error: plan.result.error };
          R.db.apply(plan);
        }
        const what = add.length === 1 ? `Added ${add[0].name}` : `Added ${add.length} ${baby}s From ${cname(c)}`;
        const cut = (spCut ? " · Species Is Longer Than 80 Characters: Cut To Fit" : "") + (snCut ? " · Father's Name Is Longer Than 80 Characters: Cut To Fit" : "") + (lnCut ? " · Lineage Is Longer Than 200 Characters: Cut To Fit" : "") + (gdBad ? " · The Mother's Care Guide Link Isn't One Corkbark Knows: Not Copied" : "");
        const fed = first.prey ? ` · First Feeder: ${first.prey}` : "";
        return { msg: (left ? `${what}${fed} · Free Keeps Up To ${R.Gate.limit} Active Animals: ${left} Still Waiting For ${R.CFG.proName}` : `${what}${fed}${c.waiting - add.length > 0 ? ` · ${c.waiting - add.length} Still Waiting` : ""}`) + cut };
      }).then((ok) => {
        // one added and more waiting: the sheet stays open with the rest (names typed for them kept)
        if (ok && one != null) { const c2 = bm().byId[c.id]; if (c2 && c2.waiting) { const f = {}; let j = 0; names.forEach((n, i) => { if (i === one) return; ["n", "m", "x", "h"].forEach((p) => { f[p + j] = kept[p + i]; }); j++; }); R.openSheet("brhatchlings", { cid: c.id, f }); } }
        return ok;
      });
    }

    // ---------- taps ----------
    // re-draw a form with what's typed so far (a pick that changes which boxes show)
    function redraw(extra) {
      const s = R.ui.sheet; if (!s) return;
      const f = {}; D.querySelectorAll("#sheethost input, #sheethost textarea, #sheethost select").forEach((e) => { if (e.id && e.id.startsWith("b_")) f[e.id.slice(2)] = e.value; });
      const keep = { init: s.init, keepInit: true }; // what the form showed when it opened (no-change saves, R6)
      if (s.kind === "brpair") R.openSheet("brpair", { uid: s.uid, dam: f.dam, type: R.pressed("brpk"), sire: f.sire, sirename: f.sirename, date: f.date, note: f.note, ...extra, ...keep });
      if (s.kind === "brclutch") {
        const map = { count: f.count, good: f.good, slugs: f.slugs, still: f.still, incName: f.incname, incF: f.incf, incRh: f.incrh, method: f.method, expect: f.expect, date: f.date, note: f.note, sire: f.sire, sirename: f.sirename };
        if (extra && "sire" in extra) { delete map.sire; delete map.sirename; } // a new mother: her own male again
        // Eggs / Live Birth follows the mother until the keeper picks one
        const touched = s.kindTouched || (extra && extra.kindTouched);
        R.openSheet("brclutch", { uid: s.uid, dam: f.dam, ckind: touched || s.uid ? R.pressed("brkind") : "", f: map, ...extra, kindTouched: !!touched, ...keep, typed: s.typed });
      }
      if (R.ui.sheet) R.ui.sheet.dirty = true;
    }
    function click(act, el) {
      const id = el.dataset.id;
      switch (act) {
        case "brclutch": R.go(() => { ui.clutch = id; }); return true;
        case "bredit": { const c = bm().byId[id]; if (c) R.openSheet("brclutch", { uid: c.uid }); return true; }
        case "brpairnew": { const a = R.model.byId[id]; if (a && isMale(a)) R.openSheet("brpair", { sire: a.id }); else R.openSheet("brpair", { dam: id || "", type: el.dataset.type || "" }); return true; }
        case "brclutchnew": R.openSheet("brclutch", { dam: id || "" }); return true;
        case "brcandle": case "brloss": case "brhatch": R.openSheet(act, { cid: id }); return true;
        case "brhatchlings": R.openSheet("brhatchlings", { cid: id }); return true;
        case "brmake": if (R.ui.sheet && R.ui.sheet.kind === "brhatchlings") makeAnimals(R.ui.sheet, +el.dataset.i); return true;
        case "brmakeall": if (R.ui.sheet && R.ui.sheet.kind === "brhatchlings") makeAnimals(R.ui.sheet, null); return true;
        case "brpk": case "brkind": el.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === el)); redraw(act === "brkind" ? { kindTouched: true } : undefined); return true;
        case "brmethod": { const inp = $("b_method"); if (inp) inp.value = el.dataset.v; el.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === el)); if (R.ui.sheet) R.ui.sheet.dirty = true; return true; }
        case "brlock": {
          const dam = R.model.byId[id]; if (!dam) return true;
          const mv = el.dataset.m || "", male = R.model.byId[mv];
          const x = { type: "lock", animal: dam.name, date: R.today() }; if (male) { x.what = male.name; x.extra = { mateId: male.id }; } else if (mv) x.what = mv;
          R.run(() => { const r = R.logEntry(x); return r.ok ? { msg: `Logged: ${dam.name} Lock Observed${x.what ? ` With ${x.what}` : ""}` } : { error: r.error }; }, { close: false });
          return true;
        }
      }
      return false;
    }
    // the mother / female picker and the father picker change which boxes show
    D.addEventListener("change", (e) => {
      const t = e.target; if (!t || !R.ui.sheet || !owns(R.ui.sheet.kind)) return;
      if (t.id === "b_dam") redraw({ sire: undefined, sirename: undefined });
      if (t.id === "b_sire") { const box = $("b_sirename"); if (box) { box.classList.toggle("hidden", t.value !== "__other"); if (t.value === "__other") box.focus(); } }
    });
    // R6 #38: Good and Slugs follow each other (Good + Slugs = the eggs) until the other one is typed in itself.
    // Log A Clutch: a blank Good stays blank (it means every egg that isn't a slug)
    D.addEventListener("input", (e) => {
      const t = e.target, s = R.ui.sheet; if (!t || !s || !["brcandle", "brclutch"].includes(s.kind) || !["b_good", "b_slugs", "b_count"].includes(t.id)) return;
      const typed = s.typed || (s.typed = {}); if (t.id !== "b_count") typed[t.id] = true;
      let eggs = null;
      if (s.kind === "brcandle") { const it = s.uid && logOf(s.uid), d = it ? M.P(it.description) : {}, c = bm().byId[s.cid || d.clutchId]; eggs = c ? c.eggs : null; }
      else if (R.pressed("brkind") !== "birth") { const v = R.val("b_count"); eggs = /^\d+$/.test(v) ? +v : null; }
      const g = $("b_good"), sl = $("b_slugs"); if (eggs == null || !g || !sl) return;
      // R7: on Edit, Good and Slugs as saved count as typed when only Eggs Laid changes (8 → 10 keeps Slugs 2)
      if (t.id === "b_count" && s.uid && (g.defaultValue !== "" || sl.defaultValue !== "")) return;
      const n = (el) => { const v = el.value.trim(); return /^\d+$/.test(v) ? +v : null; };
      if (t.id !== "b_slugs" && !typed.b_slugs && n(g) != null && n(g) <= eggs) sl.value = String(eggs - n(g));
      else if (t.id !== "b_good" && !typed.b_good && g.value.trim() !== "" && n(sl) != null && n(sl) <= eggs) g.value = String(eggs - n(sl));
    });
    // Edit on a breeding entry opens its own form; the Log sheet's Paired and Clutch Laid open these forms
    function openEdit(uid) {
      const it = logOf(uid); if (!it) return false;
      const d = M.P(it.description);
      if (B.PAIRING.includes(d.type)) { R.openSheet("brpair", { uid }); return true; }
      if (B.LITTER.includes(d.type)) { R.openSheet("brclutch", { uid }); return true; }
      if (d.type === "candle" || d.type === "eggloss" || (d.type === "hatch" && d.clutchId)) { R.openSheet({ candle: "brcandle", eggloss: "brloss", hatch: "brhatch" }[d.type], { uid }); return true; }
      return false;
    }
    function openFor(kind, animalId) {
      const a = R.model.byId[animalId];
      if (kind === "pair") { if (a && isMale(a)) R.openSheet("brpair", { sire: a.id }); else R.openSheet("brpair", { dam: animalId || "" }); return true; }
      if (kind === "clutch") { R.openSheet("brclutch", { dam: a && !isMale(a) ? a.id : "" }); return true; }
      return false;
    }
    // deleting a clutch or birth takes its candlings, losses and hatches with it: how many went
    function dropChildren(id) {
      if (!id) return 0;
      const kids = R.db.lists.log.filter((x) => M.P(x.description).clutchId === id).map((x) => x.uid);
      kids.forEach((uid) => R.db.remove("log", uid, nowTs()));
      return kids.length;
    }
    function back() { if (ui.clutch) { R.go(() => { ui.clutch = null; }); return true; } return false; }
    return { TYPES: B.TYPES, entryText, screen, forget, moreSub, todayHtml, animalHtml, detailRows, familyHtml, page, sheetHtml, owns, save, click, openEdit, openFor, dropChildren, back, model: bm };
  }
  W.ReptileBreedUI = { attach };
})();
