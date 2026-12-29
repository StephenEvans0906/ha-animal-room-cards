// Your Own Species, for Corkbark and Leaflitter (Siphon has its own: app/www/ownspecies.js). Copied as it is into each app's
// web folder (apps/reptile/scripts/configure.js → apps/reptile/www/ownspkit.js, apps/isopod/scripts/build.js →
// www/lib/ownspkit.js). window.OWNSPKIT.create(cfg) gives one app its own list of species it adds itself when the guide
// doesn't have them: the rules (a form's values checked and turned into a guide entry with exactly the guide's own keys,
// a stored or restored list cleaned) and the full-screen form over the app (#ownspov), with Suggest It To Us (a pre-filled
// email to the app's own support address in the person's own email app; the app sends nothing; no email app: the same
// text with Copy). Free. Where the list is kept is the app's: cfg.list() reads it, cfg.save(list, how) keeps it (and says
// so, with Undo). Tests: test4703-test4706.
// cfg: {appName, address(), idPrefix ("my-"), max, fields (below), builtin(name) → a guide entry with that name or null,
//   list(), save(list, {kind: "add" | "edit" | "del", entry, at}) → Promise<boolean>, toast(msg), finish(entry, old) → the
//   entry with the app's own extra keys, usedBy(id) → a sentence ("" = nothing uses it), done(entry, ctx) after a save,
//   gone(id, ctx) after a delete, intro / editIntro (the form's first line), theme {bg, card, line, ink, muted, acc, accInk,
//   danger}, openUrl(url), copy(text) → Promise}
// fields: [{k: "n" | path ("feed.adult"), t: "text" | "area" | "chips" | "select" | "range" | "num" | "head", label, unit,
//   req, max (length or top value), min, int, dec, opts [[value, label]], ph (placeholder), hint, def}]
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  if (W.OWNSPKIT) return;
  const TAP_MS = 500;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  const str = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max || 300) : "");
  const keyOf = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const getP = (o, p) => p.split(".").reduce((a, k) => (isObj(a) ? a[k] : undefined), o);
  const setP = (o, p, v) => { const ks = p.split("."); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (!isObj(a[ks[i]])) a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; };
  const numOf = (v) => { const t = String(v == null ? "" : v).trim().replace(",", "."); if (!t) return null; return /^-?\d*\.?\d+$/.test(t) ? +t : NaN; };
  const rnd = (v, d) => { const f = Math.pow(10, d || 0); return Math.round(v * f) / f; };

  function create(cfg) {
    const F = (cfg.fields || []).filter((f) => f && f.k && f.t !== "head");
    const PREFIX = cfg.idPrefix || "my-", MAX = cfg.max || 200, ID_RE = new RegExp(`^${PREFIX.replace(/[-]/g, "\\-")}[a-z0-9][a-z0-9-]{0,90}$`);
    const nameF = F.find((f) => f.k === "n") || { k: "n", label: "Common Name", max: 80 };
    const say = (m) => { try { cfg.toast(m); } catch (e) { /* no toast */ } };

    // ---------- one field: its value from a form box (strings) or a stored entry → {v} | {none} | {err} ----------
    function val(f, raw, stored) {
      if (f.t === "text" || f.t === "area") { const s = str(raw, f.max || 300); return s ? { v: s } : f.req ? { err: `${f.label} Is Needed` } : { none: true }; }
      if (f.t === "chips" || f.t === "select") {
        const s = raw == null ? "" : String(raw);
        if (!s) return f.req ? { err: `Pick A ${f.label}` } : { none: true };
        const o = (f.opts || []).find((x) => String(x[0]) === s);
        return o ? { v: o[0] } : { err: `${f.label}: Pick One Of The Choices` };
      }
      const lim = (x) => (typeof f.min === "number" && x < f.min) || (typeof f.max === "number" && x > f.max);
      const span = `${f.min}${f.unit ? ` ${f.unit}` : ""} To ${f.max}${f.unit ? ` ${f.unit}` : ""}`;
      const one = (x) => (stored ? (typeof x === "number" && isFinite(x) ? x : x == null || x === "" ? null : NaN) : numOf(x));
      if (f.t === "num") {
        const x = one(raw);
        if (x === null) return f.req ? { err: `${f.label} Is Needed` } : { none: true };
        if (!isFinite(x) || lim(x)) return { err: `${f.label} Must Be ${span}` };
        if (f.int && x !== Math.round(x)) return { err: `${f.label} Must Be A Whole Number` };
        return { v: rnd(x, f.int ? 0 : f.dec == null ? 1 : f.dec) };
      }
      if (f.t === "range") {
        const r = Array.isArray(raw) ? raw : [];
        const a = one(r[0]), b = one(r[1]);
        if (a === null && b === null) return f.req ? { err: `${f.label} Is Needed` } : { none: true };
        if (a === null || b === null) return { err: `${f.label}: Enter Both Low And High, Or Neither` };
        if (!isFinite(a) || !isFinite(b) || lim(a) || lim(b)) return { err: `${f.label} Must Be ${span}` };
        if (f.int && (a !== Math.round(a) || b !== Math.round(b))) return { err: `${f.label} Must Be Whole Numbers` };
        if (a > b) return { err: `${f.label}: Low Must Not Be Above High` };
        const d = f.int ? 0 : f.dec == null ? 1 : f.dec;
        return { v: [rnd(a, d), rnd(b, d)] };
      }
      return { none: true };
    }
    // ---------- a stored or restored entry, cleaned: null when it isn't one ----------
    function clean(x) {
      if (!isObj(x) || typeof x.id !== "string" || !ID_RE.test(x.id)) return null;
      const n = str(x.n, nameF.max || 80); if (!n) return null;
      const out = { id: x.id, n };
      for (const f of F) { if (f.k === "n") continue; const r = val(f, getP(x, f.k), true); if (r.v !== undefined) setP(out, f.k, r.v); }
      const made = +x.made, upd = +x.updated;
      out.made = isFinite(made) && made > 0 ? made : 0; out.updated = isFinite(upd) && upd > 0 ? upd : out.made;
      return cfg.finish ? cfg.finish(out, x) : out;
    }
    const cleanAll = (arr) => { const seen = new Set(), names = new Set(), out = []; for (const x of Array.isArray(arr) ? arr : []) { const c = clean(x); if (!c || seen.has(c.id) || names.has(keyOf(c.n))) continue; seen.add(c.id); names.add(keyOf(c.n)); out.push(c); if (out.length >= MAX) break; } return out; };
    const all = () => cleanAll(cfg.list ? cfg.list() : []);
    const get = (id) => all().find((x) => x.id === id) || null;
    const newId = (n) => { const slug = keyOf(n).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "species"; return `${PREFIX}${slug}-${Date.now().toString(36)}`; };
    // ---------- a form's values (strings, as typed) → {ok: entry} | {err: "⚠️ Not Saved: …"} ----------
    function check(form, o = {}) {
      const fm = isObj(form) ? form : {}, out = {};
      for (const f of F) { const r = val(f, fm[f.k]); if (r.err) return { err: `⚠️ Not Saved: ${r.err}` }; if (r.v !== undefined) setP(out, f.k, r.v); }
      const k = keyOf(out.n);
      const b = cfg.builtin ? cfg.builtin(out.n) : null;
      if (b && !(o.id && b.id === o.id)) return { err: `⚠️ Not Saved: ${b.n} Is Already In The Guide` };
      const had = (o.taken || []).find((t) => keyOf(t) === k);
      if (had) return { err: `⚠️ Not Saved: You Already Have A Species Called ${str(had, 80)}` };
      const t = o.now || Date.now();
      const e = { id: o.id || newId(out.n), ...out, made: o.made || t, updated: t };
      return { ok: cfg.finish ? cfg.finish(e) : e };
    }
    // a stored entry → the form's strings
    function formOf(e) {
      const fm = {};
      for (const f of F) {
        const v = e ? getP(e, f.k) : undefined;
        if (f.t === "range") fm[f.k] = Array.isArray(v) ? [String(v[0] ?? ""), String(v[1] ?? "")] : ["", ""];
        else fm[f.k] = v == null ? (f.def == null ? "" : String(f.def)) : String(v);
      }
      return fm;
    }
    // ---------- Suggest It To Us: the email ----------
    const address = () => String((cfg.address && cfg.address()) || "").trim();
    function mailText(form) {
      const fm = isObj(form) ? form : {}, n = str(fm.n, nameF.max || 80) || "A Species";
      const lines = [`Please add ${n} to the ${cfg.appName || "app"} guide.`, ""];
      for (const f of F) {
        const v = fm[f.k]; let t = "";
        if (f.t === "range") { const r = Array.isArray(v) ? v.map((x) => str(String(x == null ? "" : x), 12)) : []; if (r[0] || r[1]) t = `${r[0] || "?"}–${r[1] || "?"}${f.unit ? ` ${f.unit}` : ""}`; }
        else if (f.t === "chips" || f.t === "select") { const o = (f.opts || []).find((x) => String(x[0]) === String(v == null ? "" : v)); t = o ? o[1] : ""; }
        else if (f.t === "num") { const s = str(String(v == null ? "" : v), 12); t = s ? `${s}${f.unit ? ` ${f.unit}` : ""}` : ""; }
        else t = str(String(v == null ? "" : v), f.max || 300);
        if (t) lines.push(`${f.label}: ${t}`);
      }
      lines.push("", `Sent from ${cfg.appName || "the app"}.`);
      return { subject: `Species Suggestion: ${n}`, body: lines.join("\n") };
    }
    const mailto = (m) => `mailto:${address()}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;

    // ---------- the screen ----------
    let cur = null, last = null, busy = false; // cur: {view: "form" | "mail", edit, form, confirm, mail, ctx, prevFocus}
    const th = cfg.theme || {};
    const CSS = `#ownspov{--os-bg:${th.bg || "#10140f"};--os-card:${th.card || "#1a2118"};--os-line:${th.line || "#3a4a36"};--os-ink:${th.ink || "#eef2ea"};--os-muted:${th.muted || "#b4c0ad"};--os-acc:${th.acc || "#9fd36b"};--os-accink:${th.accInk || "#10200a"};--os-danger:${th.danger || "#ffb4a8"};position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;background:var(--os-bg);color:var(--os-ink);overflow-y:auto;-webkit-overflow-scrolling:touch;font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 var(--ir, 0px) 0 var(--il, 0px)}
#ownspov *{box-sizing:border-box}#ownspov .osbar{position:sticky;top:0;display:flex;align-items:center;gap:8px;padding:calc(var(--it, env(safe-area-inset-top, 0px)) + 8px) 8px 8px 16px;background:var(--os-bg);border-bottom:1px solid var(--os-line);z-index:2}
#ownspov h1{flex:1;font-size:20px;margin:0;color:var(--os-ink);min-width:0;overflow-wrap:anywhere}#ownspov .osx{width:48px;min-width:48px;min-height:48px;padding:0;border:0;background:transparent;color:var(--os-ink);font-size:22px;border-radius:24px;cursor:pointer}
#ownspov .oswrap{max-width:720px;margin:0 auto;padding:8px 16px max(calc(var(--ib, env(safe-area-inset-bottom, 0px)) + 40px), calc(var(--arc-overlay-bottom, 0px) + 16px))}
#ownspov .oscard{background:var(--os-card);border:1px solid var(--os-line);border-radius:14px;padding:14px;margin:12px 0}#ownspov h2{font-size:17px;margin:0 0 8px;color:var(--os-ink)}
#ownspov .oshint{color:var(--os-muted);font-size:14px;margin:4px 0 8px}#ownspov label{display:block;font-size:14px;color:var(--os-muted);margin:8px 0}
#ownspov input,#ownspov select,#ownspov textarea{display:block;width:100%;min-height:48px;margin-top:4px;padding:10px 12px;border:1px solid var(--os-line);border-radius:10px;background:var(--os-bg);color:var(--os-ink);font:inherit}
#ownspov textarea{min-height:96px;resize:vertical}#ownspov .osrow{display:flex;flex-wrap:wrap;gap:10px}#ownspov .osrow > label{flex:1 1 130px;margin:4px 0}
#ownspov fieldset{border:0;margin:10px 0 0;padding:0;min-width:0}#ownspov legend{font-size:14px;color:var(--os-ink);font-weight:600;padding:0;margin-bottom:2px}
#ownspov .oschips{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}#ownspov .oschip{min-height:48px;min-width:48px;width:auto;padding:8px 14px;border-radius:24px;border:1px solid var(--os-line);background:var(--os-bg);color:var(--os-ink);font:inherit;cursor:pointer;max-width:100%;overflow-wrap:anywhere;text-align:left}
#ownspov .oschip[aria-checked="true"]{background:var(--os-acc);border-color:var(--os-acc);color:var(--os-accink);font-weight:700}
#ownspov .osbtn{min-height:48px;width:auto;max-width:100%;padding:10px 16px;border-radius:12px;border:1px solid var(--os-line);background:var(--os-card);color:var(--os-ink);font:inherit;font-weight:600;cursor:pointer;white-space:normal;text-align:center}
#ownspov .osbtn.p{background:var(--os-acc);border-color:var(--os-acc);color:var(--os-accink)}#ownspov .osbtn.d{color:var(--os-danger)}#ownspov .osacts{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}#ownspov .osacts .osbtn{flex:1 1 150px}
#ownspov .osconfirm{border:1px solid var(--os-danger);border-radius:12px;padding:12px;margin-top:12px}#ownspov .osreq{color:var(--os-acc)}
#ownspov .osmail{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px}#ownspov :focus-visible{outline:2px solid var(--os-acc);outline-offset:2px}#ownspov h1:focus{outline:none}`;
    const doc = () => W.document;
    const deepActive = () => { let a = doc().activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
    const inertBehind = (ov, on) => {
      if (!on) { (ov.__inerted || []).forEach((el) => el.removeAttribute("inert")); ov.__inerted = []; return; }
      ov.__inerted = [...doc().body.children].filter((el) => el !== ov && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName) && !el.hasAttribute("inert") && !el.matches('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], .toast, #toast'));
      ov.__inerted.forEach((el) => el.setAttribute("inert", ""));
    };
    // open({q: the name typed, edit: id, ctx: the app's own (where it came from), mail: the form's values to show as the email text})
    function open(o = {}) {
      if (!W.document) return false;
      if (cur) close(true);
      const e = o.edit ? get(o.edit) : null;
      if (o.edit && !e) { say("⚠️ That Species Is Gone"); return false; }
      const form = e ? formOf(e) : { ...formOf(null), n: str(o.q, nameF.max || 80) };
      last = null; // (a new screen: a quick tap on it is never the last screen's double tap)
      cur = { view: "form", edit: e ? e.id : "", form, confirm: false, mail: null, ctx: o.ctx || null, prevFocus: deepActive() };
      const st = doc().createElement("style"); st.id = "ownspstyle"; st.textContent = CSS; doc().head.appendChild(st);
      const ov = doc().createElement("div"); ov.id = "ownspov"; ov.className = "osov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "ostitle");
      doc().body.appendChild(ov); inertBehind(ov, true);
      doc().documentElement.classList.add("sitter-open"); // (the apps lift their toast above a full-screen sheet with this)
      ov.addEventListener("click", onTap); ov.addEventListener("input", readForm); ov.addEventListener("change", readForm);
      ov.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); back(); } });
      draw(); focusTitle();
      return true;
    }
    const focusTitle = () => { const t = doc().getElementById("ostitle"); if (t) t.focus(); };
    function close(quiet) {
      if (!cur) return false;
      const c = cur; cur = null;
      const ov = doc().getElementById("ownspov"); if (ov) { inertBehind(ov, false); ov.remove(); }
      const st = doc().getElementById("ownspstyle"); if (st) st.remove();
      if (!doc().getElementById("sitterov") && !doc().getElementById("awayov")) doc().documentElement.classList.remove("sitter-open");
      if (!quiet) try { if (c.prevFocus && c.prevFocus.isConnected && c.prevFocus.focus) c.prevFocus.focus(); } catch (e) { /* gone */ }
      return true;
    }
    // Android Back: the mail text first (back to the form), then the screen
    function back() { if (!cur) return false; if (cur.view === "mail") { cur.view = "form"; cur.mail = null; draw(); focusTitle(); return true; } const ed = cur.edit; close(); say(ed ? "✅ Closed: Nothing Changed" : "✅ Closed: Not Added"); return true; }
    const isOpen = () => !!cur;
    const fid = (k) => `os_${k.replace(/\./g, "_")}`;
    const chips = (f, v) => `<div class="oschips" role="radiogroup" aria-labelledby="osl_${fid(f.k)}">${(f.opts || []).map(([k, l]) => `<button type="button" class="oschip" role="radio" aria-checked="${String(v) === String(k)}" data-osset="${esc(f.k)}" data-osv="${esc(k)}">${esc(l)}</button>`).join("")}</div>`;
    const opt = (f) => (f.req ? ` <span class="osreq">(Required)</span>` : f.t === "text" || f.t === "area" || f.t === "select" || f.t === "num" ? " (Optional)" : "");
    const unitTxt = (f) => (f.unit ? ` (${f.unit})` : "");
    function fieldHtml(f, fm) {
      const v = fm[f.k], id = fid(f.k), ph = f.ph ? ` placeholder="${esc(f.ph)}"` : "";
      if (f.t === "text") return `<label>${esc(f.label)}${opt(f)}<input id="${id}" maxlength="${f.max || 80}" autocomplete="off" value="${esc(v)}"${ph}></label>`;
      if (f.t === "area") return `<label>${esc(f.label)}${opt(f)}<textarea id="${id}" maxlength="${f.max || 300}"${ph}>${esc(v)}</textarea></label>`;
      if (f.t === "chips") return `<fieldset><legend id="osl_${id}">${esc(f.label)}${f.req ? "" : " (Optional)"}</legend>${chips(f, v)}</fieldset>`;
      if (f.t === "select") return `<label>${esc(f.label)}${opt(f)}<select id="${id}"><option value="">Not Set</option>${(f.opts || []).map(([k, l]) => `<option value="${esc(k)}" ${String(v) === String(k) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
      if (f.t === "num") return `<label>${esc(f.label + unitTxt(f))}${f.req ? opt(f) : ""}<input id="${id}" inputmode="${f.int ? "numeric" : "decimal"}" autocomplete="off" maxlength="8" value="${esc(v)}"${ph}></label>`;
      if (f.t === "range") { const r = Array.isArray(v) ? v : ["", ""]; return `<fieldset><legend id="osl_${id}">${esc(f.label + unitTxt(f))}</legend><div class="osrow"><label>Low<input id="${id}_lo" inputmode="decimal" autocomplete="off" maxlength="8" value="${esc(r[0])}" aria-label="${esc(f.label)} Low"></label><label>High<input id="${id}_hi" inputmode="decimal" autocomplete="off" maxlength="8" value="${esc(r[1])}" aria-label="${esc(f.label)} High"></label></div></fieldset>`; }
      return "";
    }
    function formHtml(c) {
      const fm = c.form, e = c.edit ? get(c.edit) : null;
      // the fields in their cards: a "head" field starts a new card
      const cards = [[]]; let heads = [null];
      for (const f of cfg.fields || []) { if (f.t === "head") { cards.push([]); heads.push(f); } else cards[cards.length - 1].push(f); }
      const body = cards.map((fs, i) => { const h = heads[i]; if (!fs.length && !h) return ""; return `<div class="oscard">${h ? `<h2>${esc(h.label)}</h2>${h.hint ? `<p class="oshint">${esc(h.hint)}</p>` : ""}` : `<p class="oshint">${esc(e ? cfg.editIntro || "Changes apply wherever it is used." : cfg.intro || "Not in the guide? Add it with the values from your care sheet.")} Kept on this phone and in your backups.</p>`}${fs.map((f) => fieldHtml(f, fm)).join("")}</div>`; }).join("");
      const used = e && cfg.usedBy ? cfg.usedBy(e.id) : "";
      const confirm = c.confirm && e ? `<div class="osconfirm" role="alertdialog" aria-labelledby="osdelq"><b id="osdelq">Delete ${esc(e.n)}?</b><p class="oshint">${esc(used || "Nothing uses it yet.")}</p>
      <div class="osacts"><button type="button" class="osbtn d" data-osdelyes="">🗑️ Delete</button><button type="button" class="osbtn" data-osdelno="">Keep It</button></div></div>` : "";
      return `${body}<div class="osacts"><button type="button" class="osbtn p" data-ossave="">${e ? "Save Changes" : "Save Species"}</button><button type="button" class="osbtn" data-oscancel="">Cancel</button></div>
      <div class="osacts">${address() ? `<button type="button" class="osbtn" data-osmail="">✉️ Suggest It To Us</button>` : ""}${e ? `<button type="button" class="osbtn d" data-osdel="">🗑️ Delete Species</button>` : ""}</div>${confirm}`;
    }
    function mailHtml(c) {
      const m = c.mail, to = address();
      return `<div class="oscard"><h2>No Email App Opened?</h2><p class="oshint">Copy this and send it to ${esc(to)} from any email app. ${esc(cfg.appName || "The app")} doesn't send anything itself.</p>
      <div class="oshint">To: <b>${esc(to)}</b></div><div class="oshint">Subject: <b>${esc(m.subject)}</b></div>
      <div class="oscard osmail" id="osmailtext" tabindex="0" role="document" aria-label="Email Text">${esc(m.body)}</div>
      <div class="osacts"><button type="button" class="osbtn p" data-oscopy="">📋 Copy</button><button type="button" class="osbtn" data-osmailback="">Back</button></div></div>`;
    }
    function draw() {
      const ov = doc().getElementById("ownspov"); if (!ov || !cur) return;
      const title = cur.view === "mail" ? "Suggest It To Us" : cur.edit ? "Edit Your Species" : "Add Your Own Species";
      ov.innerHTML = `<div class="osbar"><h1 id="ostitle" tabindex="-1">${esc(title)}</h1><button type="button" class="osx" data-osclose="" aria-label="Close">✕</button></div><div class="oswrap">${cur.view === "mail" ? mailHtml(cur) : formHtml(cur)}</div>`;
    }
    function readForm() {
      if (!cur || cur.view !== "form") return;
      const g = (id) => { const el = doc().getElementById(id); return el ? el.value : null; }, fm = cur.form;
      for (const f of F) {
        if (f.t === "range") { const lo = g(`${fid(f.k)}_lo`), hi = g(`${fid(f.k)}_hi`); if (lo != null) fm[f.k] = [lo, hi == null ? "" : hi]; }
        else if (f.t !== "chips") { const v = g(fid(f.k)); if (v != null) fm[f.k] = v; }
      }
    }
    const refocus = (sel) => { const el = doc().querySelector(`#ownspov ${sel}`); if (el) el.focus(); };
    async function onTap(ev) {
      const b = ev.target && ev.target.closest && ev.target.closest("button"); if (!b || !cur || b.disabled) return;
      const k = [...b.attributes].filter((a) => /^data-os/.test(a.name)).map((a) => `${a.name}=${a.value}`).join("|"), now = Date.now();
      if (busy || (last && last.k === k && now - last.at < TAP_MS)) return; // (a double tap is one tap)
      last = { k, at: now };
      const c = cur, dd = b.dataset;
      if (dd.osclose != null) { close(); say(c.edit ? "✅ Closed: Nothing Changed" : "✅ Closed: Not Added"); return; }
      if (dd.oscancel != null) { close(); say(c.edit ? "✅ Cancelled: Nothing Changed" : "✅ Cancelled: Not Added"); return; }
      if (dd.osset != null) {
        readForm(); const f = F.find((x) => x.k === dd.osset); if (!f) return;
        c.form[f.k] = !f.req && String(c.form[f.k]) === dd.osv ? "" : dd.osv; // (an optional choice can be left unset: tap again)
        draw(); refocus(`[data-osset="${f.k}"][data-osv="${String(dd.osv).replace(/["\\]/g, "\\$&")}"]`); return;
      }
      if (dd.osdel != null) { readForm(); c.confirm = true; draw(); refocus("[data-osdelyes]"); return; }
      if (dd.osdelno != null) { c.confirm = false; draw(); refocus("[data-osdel]"); say("✅ Kept: Nothing Deleted"); return; }
      if (dd.osdelyes != null) { busy = true; try { await del(c); } finally { busy = false; } return; }
      if (dd.osmail != null) { readForm(); suggest(c.form); return; }
      if (dd.osmailback != null) { back(); return; }
      if (dd.oscopy != null) { await copy(c.mail); return; }
      if (dd.ossave != null) { readForm(); busy = true; try { await save(c); } finally { busy = false; } }
    }
    async function save(c) {
      const list = all(), old = c.edit ? list.find((x) => x.id === c.edit) : null;
      if (c.edit && !old) { close(true); say("⚠️ Not Saved: That Species Is Gone"); return false; }
      const r = check(c.form, { id: old ? old.id : "", made: old ? old.made : 0, taken: list.filter((x) => !old || x.id !== old.id).map((x) => x.n) });
      if (r.err) { say(r.err); return false; }
      if (!old && list.length >= MAX) { say(`⚠️ Not Saved: Up To ${MAX} Of Your Own Species Fit On This Phone`); return false; }
      const next = old ? list.map((x) => (x.id === old.id ? r.ok : x)) : list.concat(r.ok);
      let ok = false; try { ok = await cfg.save(next, { kind: old ? "edit" : "add", entry: r.ok }); } catch (e) { ok = false; }
      if (!ok) return false;
      close(true);
      if (cfg.done) try { cfg.done(r.ok, c.ctx, !!old); } catch (e) { /* the app's own */ }
      return true;
    }
    async function del(c) {
      const list = all(), at = list.findIndex((x) => x.id === c.edit);
      if (at < 0) { close(true); say("⚠️ Not Deleted: That Species Is Gone"); return false; }
      const e = list[at];
      let ok = false; try { ok = await cfg.save(list.filter((x) => x.id !== e.id), { kind: "del", entry: e, at }); } catch (er) { ok = false; }
      if (!ok) return false;
      close(true);
      if (cfg.gone) try { cfg.gone(e.id, c.ctx); } catch (er) { /* the app's own */ }
      return true;
    }
    // the email in the person's own email app; no email app (or it couldn't open): the same text with Copy
    function suggest(form, ctx) {
      if (!address()) { say("⚠️ Suggestions Aren't Set Up In This Build"); return false; }
      const fm = isObj(form) ? form : {}, m = mailText(fm), url = mailto(m);
      W.__lastMailto = url;
      let opened = true;
      try { (cfg.openUrl || W.__openUrl || ((u) => { W.location.href = u; }))(url); } catch (e) { opened = false; }
      say(opened ? "✉️ Opening Email…" : "⚠️ Couldn't Open An Email App: Copy The Text Instead");
      const showText = () => {
        if (!cur) open({ q: str(fm.n, nameF.max || 80), ctx });
        if (!cur) return;
        Object.assign(cur.form, fm);
        cur.view = "mail"; cur.mail = m; draw(); focusTitle();
      };
      if (!opened) { showText(); return false; }
      // an email app opening puts the app in the background; still showing a moment later: none opened, so the text
      let away = false;
      const vis = () => { if (doc().hidden) away = true; };
      doc().addEventListener("visibilitychange", vis);
      setTimeout(() => { doc().removeEventListener("visibilitychange", vis); if (!away && !doc().hidden) showText(); }, 1500);
      return true;
    }
    async function copy(m) {
      if (!m) return;
      const text = `To: ${address()}\nSubject: ${m.subject}\n\n${m.body}`;
      try {
        const P = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.Clipboard;
        if (cfg.copy) await cfg.copy(text); else if (P && P.write) await P.write({ string: text }); else await W.navigator.clipboard.writeText(text);
        say("📋 Copied: Paste It Into Any Email");
      } catch (e) { say("⚠️ Couldn't Copy: Press And Hold The Text To Select It"); }
    }
    return { fields: cfg.fields, MAX, val, clean, cleanAll, all, get, check, formOf, mailText, mailto, address, open, close, back, isOpen, suggest, keyOf };
  }
  W.OWNSPKIT = { create, esc, keyOf };
})();
