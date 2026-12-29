// Leaflitter: Your Own Species (free; tests 4703, 4705, 4706). Species, morphs or springtail cultures the keeper adds when the
// guide doesn't have them, with the guide's own keys (isoguide-data.js: n, sci, g, kind, diff, moist, grad, t, vent, sub,
// diet, pro, breed, brood, sz, temper, spring, price, note) and own: true. The form and its rules are the shared kit
// (apps/shared/ownspkit.js → www/lib/ownspkit.js); this file gives it Leaflitter's fields, keeps the list on this phone
// (localStorage isopod/species.own) and hands it to the guide (ARC.ISOGUIDE.setOwn), so search, "Is this the right
// species?", the care card, Bin Mates, Compare and Use These Settings treat them like built-in ones. In the backup file as
// `ownSpecies` (isoapp.js backupDoc / readBackup; a restore puts the backup's list back). Never synced (the link moves only
// the four lists). Suggest It To Us: an email to the app's own support address (ISO_CONFIG.feedbackEmail).
(function () {
  "use strict";
  const W = window, ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOOWN || !W.OWNSPKIT) return;
  const KEY = "isopod/species.own";
  const CFG = W.ISO_CONFIG || {};
  const esc = W.OWNSPKIT.esc;
  const opts = (xs) => xs.map((x) => (Array.isArray(x) ? x : [x, x]));
  const ISO_ONLY = ["pro", "brood", "temper", "spring", "price"]; // (a springtail culture has none of these: isoguide-data.js)
  const FIELDS = [
    { k: "n", t: "text", label: "Common Name", req: true, max: 80, ph: "e.g. Porcellio Hoffmannseggi" },
    { k: "sci", t: "text", label: "Scientific Name", max: 100, ph: "e.g. Porcellio hoffmannseggi" },
    { k: "g", t: "text", label: "Genus", max: 40, ph: "e.g. Porcellio" },
    { k: "kind", t: "chips", label: "Kind", req: true, def: "isopod", opts: [["isopod", "Isopod"], ["springtail", "Springtail Culture"]] },
    { k: "diff", t: "chips", label: "Difficulty", opts: opts(["Beginner", "Intermediate", "Advanced"]) },
    { t: "head", label: "Bin Conditions", hint: "Leave anything blank you don't know." },
    { k: "moist", t: "chips", label: "Moisture", opts: [["dry", "Dry"], ["medium", "Medium"], ["humid", "Humid"]] },
    { k: "grad", t: "text", label: "Gradient", max: 80, ph: "e.g. Half damp, half dry" },
    { k: "t", t: "range", label: "Temperature", unit: "°F", min: 40, max: 100, dec: 0 },
    { k: "vent", t: "chips", label: "Ventilation", opts: opts(["High", "Medium", "Low"]) },
    { k: "sub", t: "text", label: "Substrate", max: 200, ph: "e.g. Coco fiber with rotting hardwood and leaf litter" },
    { t: "head", label: "Food And Breeding" },
    { k: "diet", t: "text", label: "Diet", max: 200, ph: "e.g. Leaf litter, vegetables, fish flakes" },
    { k: "pro", t: "chips", label: "Protein Need", opts: opts(["Low", "Medium", "High"]) },
    { k: "breed", t: "chips", label: "Breeding Speed", opts: opts(["Fast", "Moderate", "Slow"]) },
    { k: "brood", t: "text", label: "Young Per Brood", max: 20, ph: "e.g. 20-40" },
    { k: "sz", t: "num", label: "Adult Size", unit: "In", min: 0.05, max: 4, dec: 2 },
    { k: "temper", t: "chips", label: "Temperament", opts: [["calm", "Peaceful"], ["molts", "May Eat Molting Isopods"]] },
    { k: "spring", t: "chips", label: "Springtails", opts: [["yes", "Good Together"], ["caution", "Only On The Damp Side"]] },
    { k: "price", t: "chips", label: "Starter Price", opts: [[1, "Under ~$20"], [2, "About $20–40"], [3, "About $40–100"], [4, "Over ~$100"]] },
    { k: "note", t: "area", label: "Notes", max: 300, ph: "Anything worth knowing" },
  ];
  const G = () => ARC.ISOGUIDE || null;
  const read = () => { try { const v = JSON.parse(W.localStorage.getItem(KEY) || "null"); return v && Array.isArray(v.list) ? v.list : []; } catch (e) { return []; } };
  const write = (list) => { W.localStorage.setItem(KEY, JSON.stringify({ v: 1, list })); };
  const app = () => W.IsoApp || null;
  const cardOf = () => { const a = app(); return (a && a.card) || null; };
  const say = (m, undo) => { const c = cardOf(); if (undo && c && c._toastAct) c._toastAct(m, undo); else if (c && c._toast) c._toast(m); else if (app() && app().toast) app().toast(undo ? { message: m, action: { text: "Undo", action: undo } } : m); };
  const redraw = () => { const c = cardOf(); if (c && c._render) try { c._render(); } catch (e) { /* the card's own */ } };
  // the guide: built-in entries only (a name already there is not one of the keeper's own)
  const builtin = (n) => { const g = G(); if (!g || !g.ensure || !g.ensure()) return null; const k = g.tokens(n).join(" "); return k ? g.list.find((e) => !e.own && g.tokens(e.n).join(" ") === k) || null : null; };
  let K = null;
  const apply = () => { if (G() && G().setOwn) G().setOwn(K.all()); };
  K = W.OWNSPKIT.create({
    appName: String(CFG.appName || "Leaflitter").replace(/ Test$/, ""), address: () => CFG.feedbackEmail || "", fields: FIELDS, max: 200,
    intro: "Not in the guide? Add it with the values from your breeder or care sheet. Linking a colony to it fills its care targets just like the guide's own species.",
    editIntro: "Changes apply to its guide page; colonies linked to it keep their own care card and targets until you use these settings again.",
    theme: { bg: "#140b06", card: "#2e1f14", line: "#4a3423", ink: "#efe6d0", muted: "#c9bda8", acc: "#b9eaa0", accInk: "#14210c", danger: "#ffb4a8" },
    builtin,
    finish: (e) => { const o = { ...e, syn: [], own: true, unc: [], src: [] }; if (o.kind === "springtail") ISO_ONLY.forEach((k) => delete o[k]); else delete o.kind; if (!o.g && o.sci) o.g = String(o.sci).split(/\s+/)[0]; return o; },
    list: read,
    save: async (list, how) => {
      const before = read();
      try { write(list); } catch (e) { say("⚠️ Not Saved: This Phone Couldn't Store It"); return false; }
      apply(); redraw();
      const e = how.entry;
      const undo = () => { try { write(before); } catch (er) { say("⚠️ Couldn't Undo: This Phone Couldn't Change Its List"); return; } apply(); const c = cardOf(), s = c && c._state; if (s && s.gSel && !G().byId(s.gSel)) s.gSel = null; redraw(); say(`↩️ Undone: ${how.kind === "del" ? `${e.n} Is Back` : how.kind === "edit" ? `${e.n} Put Back` : `${e.n} Taken Away`}`); };
      say(how.kind === "del" ? `✅ Deleted ${e.n}` : how.kind === "edit" ? `✅ Saved Changes To ${e.n}` : `✅ Added ${e.n} To Your Species`, undo);
      return true;
    },
    toast: (m) => say(m),
    usedBy: (id) => {
      const c = cardOf(), names = [];
      try { for (const b of (c && c._items ? c._items("todo.isopods") : [])) { let d = {}; try { d = JSON.parse(b.description || "{}"); } catch (e) { d = {}; } if (d && d.guide === id) names.push(b.summary); } } catch (e) { /* no colonies */ }
      return names.length ? `${names.length === 1 ? "1 colony is" : `${names.length} colonies are`} linked to it (${names.slice(0, 6).join(", ")}${names.length > 6 ? "…" : ""}). ${names.length === 1 ? "It keeps its care card and targets" : "They keep their care cards and targets"}; only the guide link goes.` : "";
    },
    // back where it came from: the Add Species form with it picked, else its guide page
    done: (e, ctx) => {
      const c = (ctx && ctx.card) || cardOf(), s = c && c._state; if (!s) return;
      const nn = c.shadowRoot && c.shadowRoot.getElementById("newname");
      if (ctx && ctx.from === "add" && s.modal === "add" && nn) {
        // (the name first, as typed; then this entry picked and the Kind set to match, which redraws the guide line)
        nn.value = e.n;
        try { nn.dispatchEvent(new W.Event("input", { bubbles: true, composed: true })); } catch (er) { /* gone */ }
        s.addGuide = e.id;
        const nk = c.shadowRoot.getElementById("newkind");
        if (nk) { nk.value = e.kind === "springtail" ? "springtail" : ""; try { nk.dispatchEvent(new W.Event("change", { bubbles: true, composed: true })); } catch (er) { /* gone */ } }
        try { nn.focus(); } catch (er) { /* gone */ }
        return;
      }
      if (s.modal !== "guide") Object.assign(s, { modal: "guide", guideFor: null, gQ: "", gF: "all", open: null });
      Object.assign(s, { gSel: e.id, gCmp: null, gUse: null }); if (G().remember) G().remember(e.id); redraw();
    },
    gone: (id, ctx) => { const c = (ctx && ctx.card) || cardOf(), s = c && c._state; if (s && s.gSel === id) { s.gSel = null; s.gCmp = null; s.gUse = null; } redraw(); },
  });
  // the taps on the card's screens, once (they're redrawn often): ➕ Add Your Own Species, ✉️ Suggest It To Us, ✏️ Edit
  function bindCard(card) {
    if (!card || !card.shadowRoot || card._isoOwnBound) return;
    card._isoOwnBound = true;
    card.shadowRoot.addEventListener("click", (ev) => {
      const b = ev.target && ev.target.closest && ev.target.closest("[data-ownadd],[data-ownsug],[data-ownedit]");
      if (!b || b.disabled) return;
      ev.stopPropagation(); ev.preventDefault();
      const s = card._state || {}, ctx = { card, from: s.modal === "add" ? "add" : "guide" };
      if (b.dataset.ownedit != null) { K.open({ edit: b.dataset.ownedit, ctx }); return; }
      if (b.dataset.ownadd != null) { K.open({ q: b.dataset.ownadd, ctx }); return; }
      const e = b.dataset.ownsp ? K.get(b.dataset.ownsp) : null;
      K.suggest(e ? K.formOf(e) : { n: b.dataset.ownsug }, ctx);
    });
  }
  // a search with no match (q: what was typed), or a quiet "Not Listed?" line under results that may not be the one
  function missHtml(card, q, more) {
    bindCard(card);
    const t = String(q || "").trim().slice(0, 80); if (!t) return "";
    const cls = more ? "link small" : "primary alt";
    return `<div class="gchips ownnm">${more ? `<span class="muted small">Not Listed?</span>` : ""}<button class="${cls}" style="min-height:48px" data-ownadd="${esc(t)}">➕ Add Your Own Species</button>${K.address() ? `<button class="${cls}" style="min-height:48px" data-ownsug="${esc(t)}">✉️ Suggest It To Us</button>` : ""}</div>`;
  }
  // the guide's home: Your Species (the keeper's own) and the two ways to add one
  function homeHtml(card, own, row) {
    bindCard(card);
    // (none yet: just the two buttons, no heading)
    const btns = `<div class="gacts ownnm">${own.length ? "" : `<span class="muted small">Not In The Guide?</span>`}<button class="primary alt" data-ownadd="">➕ Add Your Own Species</button>${K.address() ? `<button class="primary alt" data-ownsug="">✉️ Suggest It To Us</button>` : ""}</div>`;
    return `<div id="gown">${own.length ? `${card._sect("Your Species")}${own.map(row).join("")}` : ""}${btns}</div>`;
  }
  // an own species' page: Edit and Suggest It To Us
  function pageActsHtml(card, e) {
    bindCard(card);
    return `<div class="gacts ownnm"><button class="primary alt" data-ownedit="${esc(e.id)}">✏️ Edit</button>${K.address() ? `<button class="primary alt" data-ownsug="${esc(e.n)}" data-ownsp="${esc(e.id)}">✉️ Suggest It To Us</button>` : ""}</div>`;
  }
  // a restored backup's list (isoapp.js): the backup's own, cleaned; a backup without one keeps this phone's
  const fromBackup = (x) => (Array.isArray(x) ? K.cleanAll(x) : null);
  const restore = (list) => { if (!Array.isArray(list)) return false; write(K.cleanAll(list)); apply(); redraw(); return true; };
  ARC.ISOOWN = { KEY, FIELDS, kit: K, all: () => K.all(), get: (id) => K.get(id), check: K.check, clean: K.clean, cleanAll: K.cleanAll, open: K.open, back: K.back, close: K.close, isOpen: K.isOpen, suggest: K.suggest, address: K.address, missHtml, homeHtml, pageActsHtml, bindCard, fromBackup, restore, apply };
  apply();
})();
