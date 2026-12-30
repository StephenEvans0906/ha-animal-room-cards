// Species & Plant Guide (the Siphon app only; tests 1290-1295): a full-screen page in the Fish Room card (modal
// "spguide"), opened from the Tanks screen's ⋮ menu or a care card's Open In Guide. Home: search (species and plants),
// Your Tanks' Species, Your Plants, Recently Viewed (this phone: localStorage fishroom/guide.recent, last 10) and Browse.
// A species page: its care card, Good / Bad Tankmates (SpeciesData.mates), Compare and Use These Settings (the tank's
// water targets from the species it holds plus this one, saved through fish_tank_update like Edit Tank's Use These,
// with Undo). A plant page: its care card and Compare. Rules live in app/www/species.js and app/www/plants.js; this file
// only draws and saves through the card. The app loads it after plants.js; it is not in the dashboard bundle, so the
// dashboard card never shows any of it.
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.GUIDE) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v) => { const n = Math.round(+v * 10) / 10; return isFinite(n) ? String(n) : ""; };
  const RECENT = "fishroom/guide.recent", PAGE = 40;
  const tc = (v) => String(v || "").replace(/(^|[\s-])([a-z])/g, (m, a, c) => a + c.toUpperCase());
  const WATER = { fresh: "Freshwater", brackish: "Brackish", salt: "Saltwater" };
  const TYPE = { stem: "Stem Plant", rosette: "Rosette", crypt: "Crypt", sword: "Sword", epiphyte: "Epiphyte", carpet: "Carpet", moss: "Moss", floater: "Floating Plant", bulb: "Bulb", grass: "Grass-Like" };
  const PLACE = { foreground: "Foreground", midground: "Midground", background: "Background", epiphyte: "On Wood Or Rock", floating: "Floating" };
  const LV = { low: "Low", medium: "Medium", high: "High", slow: "Slow", fast: "Fast", easy: "Easy", hard: "Hard" }, CO2 = { no: "Not Needed", helps: "Helps", needed: "Needed" };
  const K2 = { temp: "t", ph: "ph", gh: "gh", kh: "kh", sg: "sg" };
  // Browse: species by kind of animal and water, plants by type
  const BROWSE = [
    ["fresh", "Freshwater Fish", (s) => s.g === "Fish" && (s.w || "fresh") === "fresh"], ["salt", "Saltwater Fish", (s) => s.g === "Fish" && s.w === "salt"],
    ["brackish", "Brackish Water", (s) => s.w === "brackish"], ["shrimp", "Shrimp", (s) => s.g === "Shrimp" && s.w !== "brackish"], ["snail", "Snails", (s) => s.g === "Snail" && s.w !== "brackish"],
    ["crab", "Crabs And Crayfish", (s) => (s.g === "Crab" || s.g === "Crayfish") && s.w !== "brackish"], ["amph", "Amphibians", (s) => s.g === "Amphibian"], ["inv", "Other Invertebrates", (s) => s.g === "Invert" && s.w !== "brackish"],
    ["coral", "Corals", (s) => s.g === "Coral"],
  ];
  const PL_BROWSE = Object.entries({ stem: "Stem Plants", rosette: "Rosettes", crypt: "Crypts", sword: "Swords", epiphyte: "Epiphytes", carpet: "Carpets", moss: "Mosses", floater: "Floating Plants", bulb: "Bulbs", grass: "Grass-Like Plants" });

  const S = (card) => card._sp(), P = (card) => card._pg();
  const st = (card) => card._state.sgd;
  const top = (g) => g.stack[g.stack.length - 1];
  const ic = (n) => (ARC.APP && ARC.APP.ic ? ARC.APP.ic(n, 22) : "");
  // ---------- this phone's Recently Viewed ----------
  const recent = () => { try { const v = JSON.parse(W.localStorage.getItem(RECENT) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string" && /^(sp|pl):/.test(x)).slice(0, 10) : []; } catch (e) { return []; } };
  const remember = (key) => { try { W.localStorage.setItem(RECENT, JSON.stringify([key, ...recent().filter((x) => x !== key)].slice(0, 10))); } catch (e) { /* not kept on this phone */ } };
  // ---------- what the tanks hold ----------
  const tanks = (card) => card._model().tanks.filter((t) => !t.broken && !t.archived && t.id);
  const liveRow = (x) => x && !(x.count === 0 || x.count === "0");
  const spIn = (t) => [...new Set((t.livestock || []).filter((x) => liveRow(x) && x.species).map((x) => x.species))];
  const plIn = (t) => [...new Set((Array.isArray(t.plants2) ? t.plants2 : []).filter((x) => x && !x.gone && x.plant).map((x) => x.plant))];
  const mine = (card, kind) => {
    const by = new Map(), get = kind === "sp" ? S(card).byId : P(card).byId;
    for (const t of tanks(card)) for (const id of kind === "sp" ? spIn(t) : plIn(t)) { if (!get(id)) continue; if (!by.has(id)) by.set(id, []); by.get(id).push(t.name); }
    return [...by.entries()].map(([id, names]) => ({ id, x: get(id), names })).sort((a, b) => a.x.n.localeCompare(b.x.n));
  };
  const names = (xs) => (xs.length <= 1 ? xs.join("") : xs.length <= 3 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more`);

  // ---------- open, go, back ----------
  // open(card, "sp:neon-tetra" | "pl:java-fern" | ""): the guide on that page (or its home); Back returns to the tank it came from
  const open = (card, key) => {
    const s = card._state;
    // (from a care card: its page alone, so Back goes straight back to the tank; from the menu: the guide's home)
    const g = { stack: key ? [] : [{ v: "home", q: "", br: "", n: PAGE }], from: s.open && !s.modal ? s.open : null, tab: s.ttab || "" };
    s.sgd = g;
    Object.assign(s, { open: null, modal: "spguide", editing: null, moving: null, editLog: null, confirmDel: null, appMenu: null });
    if (key) push(card, key); else draw(card);
  };
  const push = (card, key) => {
    const g = st(card), [kind, id] = String(key).split(/:(.*)/s);
    if (kind === "sp" && S(card) && S(card).byId(id)) g.stack.push({ v: "sp", id });
    else if (kind === "pl" && P(card) && P(card).byId(id)) g.stack.push({ v: "pl", id });
    else { card._toast("⚠️ Not In The Guide"); if (!g.stack.length) g.stack.push({ v: "home", q: "", br: "", n: PAGE }); draw(card); return; }
    remember(`${kind}:${id}`);
    draw(card);
  };
  const draw = (card) => { card._skipIds = /^sgd/; card._sgdTop = true; card._render(); };
  // Back: one page back, then to the tank it was opened from; false when it should close
  const back = (card) => {
    const s = card._state, g = s.sgd; if (s.modal !== "spguide" || !g) return false;
    if (g.stack.length > 1) { g.stack.pop(); draw(card); return true; }
    if (g.from && card._model().tanks.some((x) => x.uid === g.from)) { const u = g.from; s.sgd = null; Object.assign(s, { modal: null, open: u, ttabKeep: true }, g.tab ? { ttab: g.tab } : {}); card._render(); return true; }
    s.sgd = null; return false;
  };

  // ---------- pieces ----------
  const item = (key, title, sub, extra) => `<button type="button" class="sgdit" data-sgdgo="${esc(key)}"><span class="sgdn"><b>${esc(title)}</b>${sub ? `<span class="muted small">${esc(sub)}</span>` : ""}${extra || ""}</span><span class="sgdgo" aria-hidden="true">›</span></button>`;
  const h3 = (t) => `<h3 class="sgdh">${esc(t)}</h3>`;
  const spSub = (s) => [s.g === "Invert" ? "Invertebrate" : s.g, WATER[s.w || "fresh"], s.own ? "⭐ Your Species" : s.est ? "Estimated" : ""].filter(Boolean).join(" · ");
  // Your Own Species (app/www/ownspecies.js): the ways to add one, when it is loaded
  const O = () => ARC.OWNSP || null;
  const ownMiss = (card, q, more) => (O() ? O().noMatchHtml(card, q, "sgdq", more) : "");
  const plSub = (p) => ["Plant", TYPE[p.type] || ""].filter(Boolean).join(" · ");
  // a kind of animal typed ("snail", "shrimp", "fish"): the species search leaves those words out (they name no one
  // species), so the matching Browse lists are offered, opened with the search cleared
  const GROUPW = { snail: ["snail"], shrimp: ["shrimp"], prawn: ["shrimp"], crab: ["crab"], crayfish: ["crab"], crawfish: ["crab"], lobster: ["crab"], frog: ["amph"], amphibian: ["amph"], newt: ["amph"], axolotl: ["amph"], fish: ["fresh", "salt", "brackish"], invertebrate: ["inv", "shrimp", "snail", "crab"], invert: ["inv", "shrimp", "snail", "crab"], coral: ["coral"], polyp: ["coral"] };
  const groupsOf = (q) => { const out = []; for (const w of String(q || "").toLowerCase().split(/[^a-z]+/)) { const k = GROUPW[w] || GROUPW[w.replace(/(es|s)$/, "")] || GROUPW[w.replace(/s$/, "")]; if (k) k.forEach((x) => { if (!out.includes(x)) out.push(x); }); } return out; };
  const resHtml = (card, q) => {
    const sp = S(card).search(q, 8), pl = P(card) ? P(card).search(q, 6) : [];
    const grp = groupsOf(q).map((k) => BROWSE.find((b) => b[0] === k)).filter(Boolean).map(([k, n, f]) => [k, n, S(card).list.filter(f).length]).filter((x) => x[2]);
    const grpHtml = grp.length ? `<div class="sgdchips" role="group" aria-label="Browse The Guide">${grp.map(([k, n, c]) => `<button type="button" class="sgdchip" data-sgdgrp="sp-${esc(k)}">${esc(`All ${n} (${c})`)}</button>`).join("")}</div>` : "";
    if (!sp.length && !pl.length && grpHtml) return grpHtml + ownMiss(card, q, true);
    if (!sp.length && !pl.length) return `<div class="muted sgdempty">Nothing in the guide matches “${esc(q)}”. Try another name, or the scientific name.</div>${ownMiss(card, q)}`;
    const via = (x) => (x.via && x.via !== x.n && x.via !== x.sci ? ` · ${x.via}` : "");
    return `${grpHtml}<div class="sgdlist" role="list">${sp.map((x) => `<div role="listitem">${item(`sp:${x.id}`, x.n, spSub(S(card).byId(x.id)) + via(x))}</div>`).join("")}${pl.map((x) => `<div role="listitem">${item(`pl:${x.id}`, x.n, plSub(P(card).byId(x.id)) + via(x))}</div>`).join("")}</div>${ownMiss(card, q, true)}`;
  };
  const browseHtml = (card, v) => {
    const chips = [...BROWSE.map(([k, n]) => [`sp-${k}`, n]), ...(P(card) ? PL_BROWSE.map(([k, n]) => [`pl-${k}`, n]) : [])];
    let list = "";
    if (v.br) {
      const [kind, k] = v.br.split("-");
      const all = kind === "sp" ? S(card).list.filter((BROWSE.find((b) => b[0] === k) || [0, 0, () => false])[2]) : P(card).list.filter((p) => p.type === k);
      const rows = all.slice().sort((a, b) => a.n.localeCompare(b.n)), shown = rows.slice(0, v.n || PAGE);
      list = `<div class="muted small sgdcount">${rows.length} In The Guide</div><div class="sgdlist" role="list">${shown.map((x) => `<div role="listitem">${item(`${kind}:${x.id}`, x.n, kind === "sp" ? spSub(x) : plSub(x))}</div>`).join("")}</div>${rows.length > shown.length ? `<button type="button" class="primary alt sgdmore" id="sgdmore">Show More (${rows.length - shown.length} Left)</button>` : ""}`;
    }
    return `${h3("Browse")}<div class="sgdchips" role="group" aria-label="Browse The Guide">${chips.map(([k, n]) => `<button type="button" class="sgdchip" data-sgdbr="${esc(k)}" aria-pressed="${v.br === k}">${esc(n)}</button>`).join("")}</div>${list}`;
  };
  const homeHtml = (card, g, v) => {
    const q = String(v.q || "");
    return `<label class="lf sgdsearch">Search Species And Plants<input id="sgdq" class="sgdq" type="search" autocomplete="off" maxlength="80" value="${esc(q)}" placeholder="e.g. Neon Tetra, Java Fern"></label>
      <div id="sgdres">${homeRes(card, v)}</div>`;
  };
  // under the search box: its results, or the sections
  const homeRes = (card, v) => {
    const q = String(v.q || "");
    if (q.trim()) return resHtml(card, q);
    const msp = mine(card, "sp"), mpl = P(card) ? mine(card, "pl") : [];
    const rec = recent().map((k) => { const [kind, id] = k.split(/:(.*)/s), x = kind === "sp" ? S(card).byId(id) : P(card) ? P(card).byId(id) : null; return x ? { k, x, kind } : null; }).filter(Boolean);
    return `${h3("Your Tanks' Species")}${msp.length ? `<div class="sgdlist" role="list">${msp.map((o) => `<div role="listitem">${item(`sp:${o.id}`, o.x.n, `In ${names(o.names)}`)}</div>`).join("")}</div>` : `<div class="muted sgdempty">No species linked yet. Open a tank's Edit Tank and link its livestock to the species guide, or search above.</div>`}
      ${h3("Your Plants")}${mpl.length ? `<div class="sgdlist" role="list">${mpl.map((o) => `<div role="listitem">${item(`pl:${o.id}`, o.x.n, `In ${names(o.names)}`)}</div>`).join("")}</div>` : `<div class="muted sgdempty">No plants linked yet. Add plants on a tank's Tank Map, then accept their care info.</div>`}
      ${ownHtml(card)}
      ${h3("Recently Viewed")}${rec.length ? `<div class="sgdlist" role="list">${rec.map((o) => `<div role="listitem">${item(o.k, o.x.n, o.kind === "sp" ? spSub(o.x) : plSub(o.x))}</div>`).join("")}</div>` : `<div class="muted sgdempty">Species and plants you open show up here, on this phone.</div>`}
      ${browseHtml(card, v)}`;
  };
  // this phone's own species (ownspecies.js), with the button that adds one
  const ownHtml = (card) => {
    if (!O()) return "";
    O().bindCard(card);
    const own = O().all().filter((x) => S(card).byId(x.id)).sort((a, b) => a.n.localeCompare(b.n));
    return O().kit(`${h3("Your Species")}${own.length ? `<div class="sgdlist" role="list">${own.map((x) => `<div role="listitem">${item(`sp:${x.id}`, x.n, spSub(x))}</div>`).join("")}</div>` : `<div class="muted sgdempty">Keep a fish, shrimp or snail the guide doesn't have? Add it with its care values and the Tank Planner checks it too.</div>`}
      <div class="sgdacts" data-ownq=""><button type="button" class="primary alt" data-ownadd="">➕ Add Your Own Species</button><button type="button" class="primary alt" data-ownsug="">✉️ Suggest It To Us</button></div>`); // (drawn in the app's look: #sgdres redraws by itself)
  };
  // the tanks a species or plant is in now
  const inTanks = (card, kind, id) => tanks(card).filter((t) => (kind === "sp" ? spIn(t) : plIn(t)).includes(id)).map((t) => t.name);
  const galTxt = (g) => String(Math.round(g * 10) / 10);
  const plural = (sp) => (W.SpeciesData && W.SpeciesData.plural ? W.SpeciesData.plural(sp) : sp.n);
  const spHtml = (card, v) => {
    const sp = S(card).byId(v.id), here = inTanks(card, "sp", sp.id);
    // in a tank: Good Tankmates only those that fit the biggest tank it's in (test5939; s-betta: Kribensis and Lionhead
    // Cichlid offered for her 5 gal)
    const gals = tanks(card).filter((t) => spIn(t).includes(sp.id)).map((t) => card._spGal(t)).filter((g) => +g > 0), gal = gals.length ? Math.max(...gals) : 0;
    const m = S(card).mates(sp.id, { limit: 8, gal });
    const shared = (x) => (x.win && x.win.t ? `<span class="muted small">Shared Temp ${esc(card._spRange("t", x.win.t))}${x.win.ph ? ` · pH ${esc(card._spRange("ph", x.win.ph))}` : ""}</span>` : "");
    const list = (xs, good) => (xs.length ? `<div class="sgdlist" role="list">${xs.map((x) => { const o = S(card).byId(x.id); return `<div role="listitem">${item(`sp:${x.id}`, o.n, x.why, good ? shared(x) : "")}</div>`; }).join("")}</div>`
      : `<div class="muted sgdempty">${good ? (gal ? `None in the guide pass every check for a ${esc(galTxt(gal))} gal tank. ${esc(plural(sp))} are best kept alone there.` : "No species in the guide pass every check with these. Keep species separate, or check one with Compare.") : "No clear conflicts found in the guide."}</div>`);
    return `${here.length ? `<div class="muted small sgdhere">In ${esc(names(here))}</div>` : ""}${card._spCardHtml(sp, { guide: true })}${sp.own && O() ? O().pageActsHtml(card, sp) : ""}
      <div class="sgdacts"><button type="button" class="primary alt" id="sgdcmp">Compare</button><button type="button" class="primary alt" id="sgduseopen">Use These Settings</button></div>
      ${h3(gal ? `Good Tankmates For ${galTxt(gal)} Gal` : "Good Tankmates")}${list(m.good, true)}
      ${h3("Bad Tankmates")}${list(m.bad, false)}
      <div class="muted small sgdnote">Worked out from the guide's typical ranges, temperament, size and fin and predator notes. Individual fish vary, so use it as a guide.</div>`;
  };
  const plHtml = (card, v) => {
    const p = P(card).byId(v.id), here = inTanks(card, "pl", p.id);
    return `${here.length ? `<div class="muted small sgdhere">In ${esc(names(here))}</div>` : ""}${card._pgCardHtml(p, { guide: true })}<div class="sgdacts"><button type="button" class="primary alt" id="sgdcmp">Compare</button></div>`;
  };
  // Compare: pick the other one, then the rows
  const pickHtml = (card, v) => {
    const q = String(v.q || ""), self = v.kind === "sp" ? S(card).byId(v.id) : P(card).byId(v.id);
    return `<div class="muted small">Compare ${esc(self.n)} with:</div><label class="lf sgdsearch">${v.kind === "sp" ? "Search Species" : "Search Plants"}<input id="sgdcq" class="sgdq" type="search" autocomplete="off" maxlength="80" value="${esc(q)}" placeholder="${v.kind === "sp" ? "e.g. Cardinal Tetra" : "e.g. Anubias Nana"}"></label><div id="sgdcres">${pickRes(card, v)}</div>`;
  };
  const pickRes = (card, v) => {
    const q = String(v.q || "");
    const res = q.trim() ? (v.kind === "sp" ? S(card).search(q, 8) : P(card).search(q, 8)).filter((x) => x.id !== v.id) : [];
    const sug = mine(card, v.kind).filter((o) => o.id !== v.id).slice(0, 8);
    const opt = (id, n, sub) => `<button type="button" class="sgdit" data-sgdcmp="${esc(id)}"><span class="sgdn"><b>${esc(n)}</b>${sub ? `<span class="muted small">${esc(sub)}</span>` : ""}</span><span class="sgdgo" aria-hidden="true">›</span></button>`;
    return q.trim() ? (res.length ? `<div class="sgdlist" role="list">${res.map((x) => `<div role="listitem">${opt(x.id, x.n, x.sci)}</div>`).join("")}</div>` : `<div class="muted sgdempty">Nothing in the guide matches “${esc(q)}”.</div>`)
      : sug.length ? `${h3("From Your Tanks")}<div class="sgdlist" role="list">${sug.map((o) => `<div role="listitem">${opt(o.id, o.x.n, `In ${names(o.names)}`)}</div>`).join("")}</div>` : `<div class="muted sgdempty">Type a name to find one to compare.</div>`;
  };
  const SP_ROW = { w: "Water", t: "Temp", ph: "pH", gh: "GH", kh: "KH", sg: "Salinity", sz: "Adult Size", tank: "Smallest Tank", diet: "Diet", temp: "Temperament", school: "Group", care: "Care" };
  const PL_ROW = { type: "Type", placement: "Placement", light: "Light", co2: "CO2", growth: "Growth", difficulty: "Difficulty", height: "Height", t: "Temp", ph: "pH" };
  const cmpVal = (card, kind, k, v, about) => {
    if (v == null) return "Not Listed";
    const ab = about ? "≈ " : "";
    if (kind === "sp") {
      if (k === "w") return WATER[v] || v;
      if (["t", "ph", "gh", "kh", "sg"].includes(k)) return ab + card._spRange(k, v);
      if (k === "sz") return `${ab}${num(v)} In`;
      if (k === "tank") return `${ab}${num(v)} Gal`;
      if (k === "temp") return tc(v);
      if (k === "school") return +v > 1 ? `Groups Of ${ab}${v}+` : "Fine Alone";
      return ab + String(v);
    }
    if (k === "type") return TYPE[v] || tc(v);
    if (k === "placement") return v.map((x) => PLACE[x] || tc(x)).join(", ");
    if (k === "co2") return ab + (CO2[v] || tc(v));
    if (k === "light" || k === "growth" || k === "difficulty") return ab + (LV[v] || tc(v));
    if (k === "height") return `${ab}${num(v[0]) === num(v[1]) ? num(v[0]) : `${num(v[0])}–${num(v[1])}`} In`;
    return ab + card._spRange(k, v);
  };
  const cmpHtml = (card, v) => {
    const res = v.kind === "sp" ? S(card).compare(v.a, v.b) : P(card).compare(v.a, v.b); if (!res) return `<div class="muted">One of these is no longer in the guide.</div>`;
    const L = v.kind === "sp" ? SP_ROW : PL_ROW, nd = res.rows.filter((r) => !r.same).length;
    const ovTxt = (r) => (r.ov ? `Overlap: ${v.kind === "pl" && r.k === "height" ? cmpVal(card, "pl", "height", r.ov) : card._spRange(r.k, r.ov)}` : r.none ? "No Overlap" : "");
    const rows = res.rows.map((r) => `<tr class="${r.same ? "same" : "dif"}"><th scope="row">${esc(L[r.k] || r.k)}${r.same ? "" : `<span class="sgddif">≠ Differs</span>`}</th><td>${esc(cmpVal(card, v.kind, r.k, r.a, r.ua))}</td><td>${esc(cmpVal(card, v.kind, r.k, r.b, r.ub))}</td></tr>${r.range && (r.ov || r.none) && !r.same ? `<tr class="sgdov${r.none ? " none" : ""}"><td colspan="3">${esc(ovTxt(r))}</td></tr>` : ""}`).join("");
    return `<div class="muted small">${nd ? `${nd} of ${res.rows.length} rows differ, marked ≠ Differs.` : "These two are the same in every row."}</div>
      <table class="sgdct"><caption class="sgdcap">${esc(res.a.n)} And ${esc(res.b.n)}</caption><thead><tr><td></td><th scope="col">${esc(res.a.n)}</th><th scope="col">${esc(res.b.n)}</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="sgdacts"><button type="button" class="primary alt" data-sgdgo="${esc(`${v.kind}:${v.b}`)}">Open ${esc(res.b.n)}</button><button type="button" class="link" id="sgdcmpre">Compare Another</button></div>`;
  };
  // Use These Settings: pick a tank, see the targets, confirm
  const useTanks = (card, id) => { const all = tanks(card).filter((t) => !(card._isPaused && card._isPaused(t))); return all.filter((t) => spIn(t).includes(id)).concat(all.filter((t) => !spIn(t).includes(id))); };
  const usePlan = (card, t, id) => {
    const ids = [...new Set([...spIn(t), id])].filter((x) => S(card).byId(x));
    const sug = card.suggestTargets(ids), now = card._spTargets(t);
    const rows = sug.waterParams.map((p) => { const k = K2[p.k], r = [p.lo, p.hi], cur = now[k] || null; return { k, r, cur, same: !!cur && cur[0] === r[0] && cur[1] === r[1] }; });
    // freshwater and saltwater species can't share a tank: nothing is set (a salinity target would go on a fresh tank)
    const ws = new Set(ids.map((x) => S(card).byId(x).w || "fresh")), mixed = ws.has("fresh") && ws.has("salt");
    return { ids, sug, rows: mixed ? [] : rows, mixed, change: !mixed && rows.some((x) => !x.same) };
  };
  const useHtml = (card, v) => {
    const sp = S(card).byId(v.id), all = useTanks(card, v.id), busy = card._state.busy === "sgd";
    if (!all.length) return `<div class="muted sgdempty">No active tanks yet. Add a tank first, then set its targets here.</div>`;
    const t = all.find((x) => x.uid === v.tank) || null;
    const chips = `<div class="sgdchips" role="group" aria-label="Pick A Tank">${all.map((x) => `<button type="button" class="sgdchip" data-sgdtank="${esc(x.uid)}" aria-pressed="${!!t && t.uid === x.uid}">${esc(x.name)}${spIn(x).includes(sp.id) ? ` · Has ${esc(card._spPl(sp))}` : ""}</button>`).join("")}</div>`;
    let body = `<div class="muted sgdempty">Pick the tank to set up for ${esc(card._spPl(sp))}.</div>`;
    if (t) {
      const pl = usePlan(card, t, sp.id), others = pl.ids.length - 1;
      const lines = pl.rows.map((x) => `<div class="sptg"><span class="sptk">${esc(card._spKName(x.k))}</span><b>${esc(card._spRange(x.k, x.r))}</b><span class="muted small">${x.same ? "✓ Same As Now" : x.cur ? `Now ${esc(card._spRange(x.k, x.cur))}` : "Not Set Now"}</span></div>`).join("");
      const conf = pl.sug.conflicts.map((c) => `<div class="small warnc spconf">⚠️ ${esc(c)}</div>`).join("");
      body = `<div class="muted small">${others ? `The water ${esc(card._spPl(sp))} share with the ${others} other species linked in ${esc(t.name)}.` : `The water ${esc(card._spPl(sp))} like. ${esc(t.name)} has no other linked species.`}</div>${lines}${conf}${conf && pl.rows.length ? `<div class="muted small">No single range suits them all; the others still overlap.</div>` : ""}
        ${pl.mixed ? `<div class="banner">⚠️ Nothing To Set</div><div class="muted small">Freshwater and saltwater species can't share a tank, so no targets are set for ${esc(t.name)}.</div>`
          : !pl.rows.length ? `<div class="banner">⚠️ Nothing To Set</div><div class="muted small">These species share no water range, so no targets can be set for ${esc(t.name)}.</div>`
          : pl.change ? `<button type="button" class="primary sgdset" id="sgdset" ${busy ? "disabled" : ""}>${busy ? "Saving…" : `Set Targets For ${esc(t.name)}`}</button>` : `<div class="muted">✓ ${esc(t.name)} already uses these targets.</div>`}`;
    }
    return `<div class="muted small">Sets a tank's water targets for ${esc(card._spPl(sp))}. Nothing changes until you confirm.</div>${h3("Which Tank?")}${chips}<div id="sgdplan">${body}</div>`;
  };
  // the save: the same path as Edit Tank's Use These (fish_tank_update with the tank's waterParams), Undo puts them back
  const useSave = async (card, v) => {
    const s = card._state; if (s.busy) return;
    const t = useTanks(card, v.id).find((x) => x.uid === v.tank); if (!t) { card._refuse("⚠️ Not Saved: Pick A Tank"); return; }
    const pl = usePlan(card, t, v.id);
    if (pl.mixed) { card._refuse("⚠️ Nothing To Set: freshwater and saltwater species can't share a tank."); return; }
    if (!pl.rows.length) { card._refuse("⚠️ Nothing To Set: these species share no water range."); return; }
    if (!pl.change) { card._refuse(`⚠️ Already Set: ${t.name} uses these targets.`); return; }
    const raw = card._spRaw(t.uid), prev = Array.isArray(raw.waterParams) ? raw.waterParams : null;
    const base = (prev && prev.length ? prev : card._wpDefault().map((k) => ({ k }))).filter((p) => p && typeof p === "object");
    const next = base.map((p) => { const n = pl.sug.waterParams.find((x) => x.k === p.k); return n ? { ...p, lo: n.lo, hi: n.hi } : p; });
    pl.sug.waterParams.forEach((n) => { if (!next.some((p) => p.k === n.k)) next.push({ k: n.k, lo: n.lo, hi: n.hi }); });
    s.busy = "sgd"; draw(card);
    const res = await card._script("fish_tank_update", { tank: raw.id || t.id, changes: { waterParams: next } });
    s.busy = null;
    if (!res.ok) { card._toast(`⚠️ Not Saved: ${res.error}`); card._render(); return; }
    card._spUndoToast(`✅ Targets Set For ${t.name}`, () => useUndo(card, t.uid, next, prev));
    card._render();
  };
  const useUndo = async (card, uid, next, prev) => {
    const raw = card._spRaw(uid);
    if (JSON.stringify(raw.waterParams || null) !== JSON.stringify(next)) { card._toast("⚠️ Couldn't Undo: The Targets Changed Since"); return; }
    const res = await card._script("fish_tank_update", { tank: raw.id, changes: { waterParams: prev || [] } });
    card._toast(res.ok ? "↩️ Undone: Old Targets Put Back" : `⚠️ Couldn't Undo: ${res.error}`);
    card._render();
  };

  // ---------- the page ----------
  const TITLE = { home: () => "Species & Plant Guide", pick: () => "Compare", cmp: () => "Compare", use: () => "Use These Settings" };
  const html = (card) => {
    const g = st(card), sp = S(card);
    const head = (title) => `<div class="overlay" id="ov"><div class="modal sgdm" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${esc(title)}</div><button class="x" id="close" aria-label="Back">${ic("back") || "←"}</button></div>`;
    if (!g || !sp) return `${head("Species & Plant Guide")}<div class="muted">The guide is still loading. Try again in a moment.</div></div></div>`;
    const v = top(g);
    let title = (TITLE[v.v] || TITLE.home)(), body = "";
    try {
      if (v.v === "sp" && sp.byId(v.id)) { title = sp.byId(v.id).n; body = spHtml(card, v); }
      else if (v.v === "pl" && P(card) && P(card).byId(v.id)) { title = P(card).byId(v.id).n; body = plHtml(card, v); }
      else if (v.v === "pick") body = pickHtml(card, v);
      else if (v.v === "cmp") body = cmpHtml(card, v);
      else if (v.v === "use" && sp.byId(v.id)) body = useHtml(card, v);
      else body = homeHtml(card, g, v);
    } catch (e) { body = `<div class="muted">This page can't be shown. Go back and try again.</div>`; }
    return `${head(title)}<div class="sgdbody" data-sgdv="${esc(v.v)}">${body}</div></div></div>`;
  };
  const bind = (card) => {
    const s = card._state, r = card.shadowRoot;
    // the ways in: the Tanks screen's ⋮ menu and a care card's Open In Guide
    r.getElementById("sgdopen")?.addEventListener("click", () => open(card, ""));
    r.querySelectorAll("[data-sgdopen]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); open(card, b.dataset.sgdopen); }));
    if (s.modal !== "spguide" || !s.sgd) return;
    const g = s.sgd, v = top(g);
    if (card._sgdTop) { card._sgdTop = false; const ov = r.getElementById("ov"); if (ov) ov.scrollTop = 0; }
    const goes = (root) => root.querySelectorAll("[data-sgdgo]").forEach((b) => b.addEventListener("click", () => push(card, b.dataset.sgdgo)));
    goes(r);
    const live = (id, box, fill) => {
      const q = r.getElementById(id); if (!q) return;
      q.addEventListener("input", () => { v.q = q.value; const b = r.getElementById(box); if (b) { b.innerHTML = fill(); goes(b); bindCmp(b); bindBrowse(b); } });
    };
    const bindBrowse = (root) => {
      root.querySelectorAll("[data-sgdbr]").forEach((b) => b.addEventListener("click", () => { v.br = v.br === b.dataset.sgdbr ? "" : b.dataset.sgdbr; v.n = PAGE; card._skipIds = /^sgd/; card._render(); }));
      root.querySelectorAll("[data-sgdgrp]").forEach((b) => b.addEventListener("click", () => { v.q = ""; v.br = b.dataset.sgdgrp; v.n = PAGE; card._skipIds = /^sgd/; card._render(); }));
      root.querySelector("#sgdmore")?.addEventListener("click", () => { v.n = (v.n || PAGE) + PAGE; card._skipIds = /^sgd/; card._render(); });
    };
    const bindCmp = (root) => root.querySelectorAll("[data-sgdcmp]").forEach((b) => b.addEventListener("click", () => {
      g.stack[g.stack.length - 1] = { v: "cmp", kind: v.kind, a: v.id, b: b.dataset.sgdcmp }; draw(card);
    }));
    if (v.v === "home") { live("sgdq", "sgdres", () => homeRes(card, v)); bindBrowse(r); }
    if (v.v === "pick") { live("sgdcq", "sgdcres", () => pickRes(card, v)); bindCmp(r); }
    r.getElementById("sgdcmp")?.addEventListener("click", () => { g.stack.push({ v: "pick", kind: v.v === "pl" ? "pl" : "sp", id: v.id, q: "" }); draw(card); const q = r.getElementById("sgdcq"); if (q) { try { q.focus({ preventScroll: true }); } catch (e) { /* no focus */ } } });
    r.getElementById("sgdcmpre")?.addEventListener("click", () => { g.stack[g.stack.length - 1] = { v: "pick", kind: v.kind, id: v.a, q: "" }; draw(card); });
    r.getElementById("sgduseopen")?.addEventListener("click", () => { const first = useTanks(card, v.id)[0]; g.stack.push({ v: "use", id: v.id, tank: first && spIn(first).includes(v.id) ? first.uid : "" }); draw(card); });
    r.querySelectorAll("[data-sgdtank]").forEach((b) => b.addEventListener("click", () => { v.tank = b.dataset.sgdtank; card._skipIds = /^sgd/; card._render(); }));
    r.getElementById("sgdset")?.addEventListener("click", () => useSave(card, v));
  };
  const CSS = `
.sgdm .sgdbody { display: flex; flex-direction: column; gap: 8px; padding-bottom: 24px; }
.sgdm .sgdh { margin: 16px 0 4px; font-size: 1.05em; font-weight: 600; color: var(--a-tx, var(--t-ink)); }
.sgdm .sgdsearch { display: flex; flex-direction: column; gap: 6px; }
.sgdm .sgdq { min-height: 48px; font: inherit; box-sizing: border-box; width: 100%; }
.sgdm .sgdlist { display: flex; flex-direction: column; gap: 6px; }
.sgdm .sgdit { display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; min-height: 56px; padding: 10px 14px; border-radius: 14px; border: 1px solid var(--t-line); background: var(--a-s1, rgba(124,196,255,.05)); color: var(--a-tx, var(--t-ink)); font: inherit; text-align: left; cursor: pointer; }
.sgdm .sgdn { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; overflow-wrap: anywhere; }
.sgdm .sgdn .muted { display: block; }
.sgdm .sgdgo { margin-left: auto; color: var(--t-soft); font-size: 1.2em; flex: none; }
.sgdm .sgdchips { display: flex; flex-wrap: wrap; gap: 8px; }
.sgdm .sgdchip { min-height: 48px; padding: 8px 14px; border-radius: 24px; border: 1px solid var(--t-line); background: var(--a-s1, transparent); color: var(--a-tx, var(--t-ink)); font: inherit; cursor: pointer; text-align: left; max-width: 100%; overflow-wrap: anywhere; }
.sgdm .sgdchip[aria-pressed="true"] { background: var(--a-acc, rgba(95,224,208,.16)); border-color: var(--t-accent); font-weight: 600; }
.sgdm .sgdacts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.sgdm .sgdacts > button, .sgdm .sgdmore, .sgdm .sgdset { min-height: 48px; }
.sgdm .sgdempty { padding: 4px 2px; }
.sgdm .sgdct { width: 100%; table-layout: fixed; border-collapse: collapse; margin-top: 8px; }
.sgdm .sgdct th, .sgdm .sgdct td { padding: 10px 6px; text-align: left; vertical-align: top; overflow-wrap: anywhere; border-bottom: 1px solid var(--t-line); }
.sgdm .sgdct thead th { color: var(--t-accent); }
.sgdm .sgdct tbody th { font-weight: 500; color: var(--t-soft); width: 32%; }
.sgdm .sgdct tr.dif td { font-weight: 600; color: var(--a-tx, var(--t-ink)); }
.sgdm .sgdct tr.dif th, .sgdm .sgdct tr.dif td { background: rgba(242,177,76,.10); }
.sgdm .sgddif { display: block; font-size: .85em; color: var(--a-warn, var(--t-warn)); font-weight: 600; }
.sgdm .sgdct tr.sgdov td { padding-top: 0; color: var(--t-soft); font-size: .9em; }
.sgdm .sgdct tr.sgdov.none td { color: var(--a-late, var(--t-late)); font-weight: 600; }
.sgdm .sgdcap { text-align: left; font-weight: 600; padding-bottom: 4px; }
.sgdm .sgdhere { margin-top: 2px; }
.sgdopen { min-height: 48px; }
`;
  ARC.GUIDE = { html, bind, open, back, push, recent, mine, usePlan, CSS, RECENT };
})();
