// Corkbark Pro: the Genetics Calculator's screen (More → Genetics Calculator, Breeding, and 🧬 Odds on a pairing). Pick
// the female and the male (one of your animals, whose Morph and Hets fill in their genes, or typed by hand), then every
// possible baby shows with its share of the clutch, its name and its hets, and the welfare notes breeders look for. The
// odds come from rgenetics.js (window.ReptileGenetics). Free shows what it does with an example and opens the Pro sheet;
// nothing is saved, so there's nothing to undo.
(function () {
  "use strict";
  const W = window;
  function attach(R) {
    const G = W.ReptileGenetics, M = R.M, esc = R.esc, ui = R.ui;
    const blank = () => ({ id: "", picks: {}, unknown: [], notes: [], line: [] });
    const st = () => { if (!ui.gen) ui.gen = { sp: "bp", dam: blank(), sire: blank() }; return ui.gen; };
    const isMale = (a) => /^m/i.test((a && a.sex) || ""), isFemale = (a) => /^f/i.test((a && a.sex) || "");
    const spOf = (a) => (a ? G.speciesOf(`${a.species || ""} ${a.guide || ""}`) : "");
    const word = (side) => (side === "dam" ? "Female" : "Male");
    // the animals that can be this parent: the species, the sex (or not set), not a sample
    const choices = (sp, side) => R.model.animals.filter((a) => !a.sample && spOf(a) === sp && (side === "dam" ? !isMale(a) : !isFemale(a)));
    // a parent from one of your animals: its Morph and Hets read into genes
    function fromAnimal(side, a) {
      const s = st(), r = G.readMorph(s.sp, a.morph, a.hets);
      s[side] = { id: a.id, picks: r.picks, unknown: r.unknown, notes: r.notes || [], line: r.line || [] };
    }
    // 🧬 Odds on a pairing (or an animal page): both parents filled in from the animals
    function openPair(damId, sireId) {
      const d = R.model.byId[damId], m = sireId ? R.model.byId[sireId] || R.model.animals.find((x) => x.name === sireId) : null;
      const sp = spOf(d) || spOf(m) || st().sp;
      ui.gen = { sp, dam: blank(), sire: blank() };
      if (d && spOf(d) === sp) fromAnimal("dam", d);
      if (m && spOf(m) === sp) fromAnimal("sire", m);
      R.go(() => { ui.tab = "more"; ui.animal = null; ui.clutch = null; ui.more = "genetics"; });
      if (!spOf(d) && !spOf(m)) R.toast("The Genetics Calculator Knows Ball Pythons And Leopard Geckos So Far");
    }
    const sect = (t) => `<div class="sect" role="heading" aria-level="2">${t}</div>`;
    function parentCard(side) {
      const s = st(), p = s[side], a = p.id ? R.model.byId[p.id] : null;
      const genes = G.describe(s.sp, p.picks);
      const unk = (p.unknown && p.unknown.length ? `<p class="small muted">Not In The Gene List: ${esc(p.unknown.join(", "))}. The odds leave these out; Edit Genes lists only the genes the calculator knows.</p>` : "")
        + (p.line && p.line.length ? `<p class="small muted">Line-Bred: ${esc(p.line.join(", "))} (no fixed odds).</p>` : "")
        + (p.notes || []).map((t) => `<p class="small warn gennote">⚠️ ${esc(t)}</p>`).join("");
      return `<div class="card genpar" data-side="${side}"><div class="gphead"><b>${word(side)}</b>${a ? ` · ${esc(a.name)}` : ""}</div><div class="gpgenes">${esc(genes)}</div>${unk}<div class="chips"><button type="button" class="qb" data-act="genpick" data-v="${side}">${a ? "🔄 Change Animal" : "🦎 Pick An Animal"}</button><button type="button" class="qb" data-act="genedit" data-v="${side}">🧬 Edit Genes</button></div></div>`;
    }
    function resultsHtml(r) {
      if (!r.ok) return `<p class="warn">⚠️ ${esc(r.error)}</p>`;
      const s = st(), picked = !!(s.dam.id || s.sire.id), line = [...new Set((s.dam.line || []).concat(s.sire.line || []))];
      const lineNote = line.length ? `<p class="muted small genline">💡 Line-Bred, No Fixed Odds: ${esc(line.join(", "))}. These looks come from many genes, so they don't follow set odds and aren't in the shares below; babies of parents that show one are likely to show it too, more or less strongly.</p>` : "";
      const none = r.any ? "" : picked ? `<p class="muted small">Neither parent carries a gene from the calculator's list, so for those genes every baby is Normal.</p>` : `<p class="muted small">No genes picked yet: every baby is Normal. Pick the animals or edit their genes.</p>`;
      // (clutch mates, or a parent with its own offspring: one warning line, not blocking; rbreed.js kin)
      const k = s.dam.id && s.sire.id && W.ReptileBreed && W.ReptileBreed.kin ? W.ReptileBreed.kin(R.model.animals, s.dam.id, s.sire.id) : null;
      const warns = (k ? `<p class="warn small genkin">⚠️ ${esc(k.text)}</p>` : "") + r.warns.map((t) => `<p class="warn small genwarn">⚠️ ${esc(t)}</p>`).join("");
      const notes = r.notes.map((t) => `<p class="muted small">💡 ${esc(t)}</p>`).join("");
      const rows = r.outcomes.map((o) => `<div class="trow s-ok genrow"><div class="tt"><div class="tn">${esc(o.name)}</div>${o.from ? `<div class="tx">${esc(o.from)}</div>` : ""}${o.hets.length ? `<div class="tx">${esc(o.hets.join(" · "))}</div>` : ""}</div><div class="genpct"><b>${esc(o.pct)}</b>${o.oneIn ? `<span class="small muted">${esc(o.oneIn)}</span>` : ""}</div></div>`).join("");
      return sect(`Possible Babies (${r.outcomes.length})`) + none + warns + rows + lineNote + notes + `<p class="muted small">Each percentage is that baby's share of a clutch on average; a real clutch can come out differently. A possible het counts as the chance it really is het.</p>`;
    }
    function spChips() {
      const s = st();
      return `<div class="chips" role="group" aria-label="Species">${Object.values(G.SPECIES).map((x) => `<button type="button" class="qb" data-act="gensp" data-v="${x.id}" aria-pressed="${s.sp === x.id}">${esc(x.name)}</button>`).join("")}</div>`;
    }
    function screen() {
      const title = "Genetics Calculator";
      if (!R.Gate.isPro()) {
        const ex = G.pair("bp", { pastel: "1", clown: "het" }, { mojave: "1", clown: "het" });
        return R.appbar(title, "", true) + `<main><div class="card"><p><b>🧬 What will the babies be?</b> Pick a female and a male and see every possible baby with its odds: recessives, hets and 66% / 50% possible hets, super forms and named combinations, for ball pythons and leopard geckos.</p><button type="button" class="k-btn pri btn acc wide" data-act="genpro">⭐ Unlock With ${esc(R.CFG.proName)}</button></div>${sect("Example: Pastel Het Clown × Mojave Het Clown")}<div class="genex" aria-label="Example results">${ex.outcomes.slice(0, 4).map((o) => `<div class="trow s-ok genrow"><div class="tt"><div class="tn">${esc(o.name)}</div>${o.hets.length ? `<div class="tx">${esc(o.hets.join(" · "))}</div>` : ""}</div><div class="genpct"><b>${esc(o.pct)}</b></div></div>`).join("")}<p class="muted small">…and ${ex.outcomes.length - 4} more possible babies.</p></div></main>`;
      }
      const s = st(), r = G.pair(s.sp, s.dam.picks, s.sire.picks);
      return R.appbar(title, "", true) + `<main>${spChips()}${parentCard("dam")}<div class="gentimes" aria-hidden="true">×</div>${parentCard("sire")}${s.dam.id || s.sire.id || Object.keys(s.dam.picks).length || Object.keys(s.sire.picks).length ? `<div class="chips"><button type="button" class="qb" data-act="genclear">Start Over</button></div>` : ""}${resultsHtml(r)}</main>`;
    }
    // ---------- sheets ----------
    const owns = (k) => k === "genparent" || k === "gengenes";
    function sheetHtml(s) {
      const g = st();
      if (s.kind === "genparent") {
        const list = choices(g.sp, s.side);
        const rows = list.map((a) => `<button type="button" class="k-row" data-act="genuse" data-id="${esc(a.id)}"><span class="k-row-main"><span class="k-row-t">${esc(a.name)}${a.archived ? " (Archived)" : ""}</span><span class="k-row-sub">${esc([a.sex, a.morph, a.hets ? `Hets: ${a.hets}` : ""].filter(Boolean).join(" · ") || "No Morph Or Hets Saved")}</span></span></button>`).join("");
        return R.sh(`Pick The ${word(s.side)}`) + (rows ? `<div class="k-group">${rows}</div>` : `<p class="muted">No ${esc(G.SPECIES[g.sp].name)} ${s.side === "dam" ? "females" : "males"} in your animals yet.</p>`) + `<button type="button" class="k-btn sec btn wide" data-act="genedit" data-v="${s.side}">🧬 Type The Genes Instead</button><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button></div>`;
      }
      if (s.kind === "gengenes") {
        const picks = g[s.side].picks, sp = G.SPECIES[g.sp];
        const grp = (type, head) => { const gs = sp.genes.filter((x) => x.type === type); return gs.length ? `<div class="sect" role="heading" aria-level="3">${head}</div>` + gs.map((x) => `<label class="genpick">${esc(x.name)}<select id="gg_${x.id}"><option value="">None</option>${G.statesFor(x).map(([v, t]) => `<option value="${v}" ${picks[x.id] === v ? "selected" : ""}>${esc(t)}</option>`).join("")}${G.isShare(picks[x.id]) && !G.statesFor(x).some(([v]) => v === picks[x.id]) ? `<option value="${esc(picks[x.id])}" selected>${esc(picks[x.id])}% Possible Het</option>` : ""}</select></label>`).join("") : ""; };
        return R.sh(`${word(s.side)}'s Genes`) + `<p class="muted small">${esc(sp.name)}. Pick how this animal carries each gene; leave the rest at None.</p>${grp("inc", "Incomplete Dominant (Super Forms)")}${grp("dom", "Dominant")}${grp("rec", "Recessive")}` + R.acts("Use These Genes");
      }
      return "";
    }
    function save(s) {
      if (s.kind !== "gengenes") return false;
      const g = st(), picks = {};
      G.SPECIES[g.sp].genes.forEach((x) => { const v = R.val(`gg_${x.id}`); if (v) picks[x.id] = v; });
      const chk = G.genotypes(g.sp, picks);
      if (chk.error) { R.sheetErr(chk.error); return false; }
      const keepId = g[s.side].id && R.model.byId[g[s.side].id] ? g[s.side].id : "";
      g[s.side] = { id: keepId, picks, unknown: keepId ? g[s.side].unknown : [], notes: [], line: keepId ? g[s.side].line || [] : [] };
      R.closeSheet(); R.render();
      R.toast(`✅ ${word(s.side)}: ${G.describe(g.sp, picks)}`);
      return true;
    }
    // ---------- taps ----------
    function click(act, el) {
      const g = st();
      if (act === "genpro") { R.openSheet("pro", { why: "genetics" }); return true; }
      if (act === "genopen") { R.go(() => { ui.tab = "more"; ui.animal = null; ui.clutch = null; ui.more = "genetics"; }); return true; }
      if (act === "genpair") { openPair(el.dataset.id, el.dataset.m || ""); return true; }
      if (!R.Gate.isPro()) { R.openSheet("pro", { why: "genetics" }); return true; }
      if (act === "gensp") { const v = el.dataset.v; if (G.SPECIES[v] && v !== g.sp) { ui.gen = { sp: v, dam: blank(), sire: blank() }; R.render(); R.toast(`${G.SPECIES[v].name}: Pick The Parents`); } return true; }
      if (act === "genpick") { R.openSheet("genparent", { side: el.dataset.v === "sire" ? "sire" : "dam" }); return true; }
      if (act === "genedit") { const side = el.dataset.v === "sire" ? "sire" : "dam"; R.closeSheet(); R.openSheet("gengenes", { side }); return true; }
      if (act === "genuse") {
        const s = ui.sheet, a = R.model.byId[el.dataset.id]; if (!s || !a) return true;
        fromAnimal(s.side, a); R.closeSheet(); R.render();
        const p = g[s.side];
        R.toast(`✅ ${word(s.side)}: ${a.name} · ${G.describe(g.sp, p.picks)}${p.unknown.length ? ` · ${p.unknown.length} Not In The Gene List` : ""}`);
        return true;
      }
      if (act === "genclear") { ui.gen = { sp: g.sp, dam: blank(), sire: blank() }; R.render(); R.toast("Cleared: Pick The Parents Again"); return true; }
      return false;
    }
    // a pairing row's button, for rbreedui.js (only for the species the calculator knows)
    const pairBtn = (dam, male) => (spOf(dam) ? `<button type="button" class="qb" data-act="genpair" data-id="${esc(dam.id)}" data-m="${esc(male ? male.id || male.name : "")}" aria-label="Genetics Odds For ${esc(dam.name)}${male ? ` × ${esc(male.name)}` : ""}">🧬 Odds</button>` : "");
    // the Hets a hatchling of these two starts with (both parents your animals of a species the calculator knows): text, or ""
    function babyHets(dam, sire) {
      const sp = spOf(dam); if (!sp || !sire || spOf(sire) !== sp) return "";
      return G.babyHets(sp, G.readMorph(sp, dam.morph, dam.hets).picks, G.readMorph(sp, sire.morph, sire.hets).picks).join(", ");
    }
    return { screen, owns, sheetHtml, save, click, pairBtn, openPair, babyHets, knows: spOf };
  }
  W.ReptileGeneticsUI = { attach };
})();
