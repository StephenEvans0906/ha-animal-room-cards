// E8: what a screen reader gets, worked out in jsdom from the DOM and ARIA (no browser): role, accessible name, states, and
// reading order (DOM order through shadow roots), with content outside an open aria-modal dialog left out as Chromium and
// WebKit do. Visibility comes from the CSS cascade (cascade.js), not jsdom's getComputedStyle.
const IMPLICIT = (e) => {
  const t = e.tagName; const ty = (e.getAttribute("type") || "text").toLowerCase();
  if (t === "BUTTON") return "button"; if (t === "A") return e.hasAttribute("href") ? "link" : null;
  if (t === "INPUT") return { button: "button", submit: "button", reset: "button", image: "button", checkbox: "checkbox", radio: "radio", range: "slider", number: "spinbutton", search: "searchbox", hidden: null, file: "button" }[ty] !== undefined ? { button: "button", submit: "button", reset: "button", image: "button", checkbox: "checkbox", radio: "radio", range: "slider", number: "spinbutton", search: "searchbox", hidden: null, file: "button" }[ty] : "textbox";
  if (t === "SELECT") return e.multiple || +e.size > 1 ? "listbox" : "combobox"; if (t === "TEXTAREA") return "textbox";
  if (/^H[1-6]$/.test(t)) return "heading"; if (t === "SUMMARY") return "button"; if (t === "IMG") return (e.getAttribute("alt") === "" ? null : "img");
  if (t === "NAV") return "navigation"; if (t === "MAIN") return "main"; if (t === "DIALOG") return "dialog"; if (t === "UL" || t === "OL") return "list"; if (t === "LI") return "listitem";
  if (t === "PROGRESS") return "progressbar"; if (t === "OUTPUT") return "status"; if (t === "TABLE") return "table"; if (t === "FIELDSET") return "group"; if (t === "DETAILS") return "group";
  if (t === "LABEL") return null; return null;
};
const CONTROL = new Set(["button", "link", "checkbox", "radio", "slider", "spinbutton", "searchbox", "textbox", "combobox", "listbox", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "switch", "option"]);
const roleOf = (e) => { const r = (e.getAttribute("role") || "").trim().split(/\s+/)[0]; if (r && r !== "presentation" && r !== "none") return r; if (r === "presentation" || r === "none") return null; return IMPLICIT(e); };
const parentOf = (e) => e.parentElement || (e.getRootNode() && e.getRootNode().host) || null; // (a slotted child's parent is its light-DOM host: the cascade does the same)
// children in the flattened tree (a shadow host's shadow root, slots ignored: the apps don't use them)
function kids(e) {
  if (!e.shadowRoot) return [...e.children].flatMap((c) => (c.tagName === "SLOT" ? slotted(c) : [c]));
  return [...e.shadowRoot.children].flatMap((c) => (c.tagName === "SLOT" ? slotted(c) : [c]));
}
// a <slot> in a shadow root stands for the host's light children with that slot name (or its own fallback children)
function slotted(slot) { const host = slot.getRootNode().host; if (!host) return [...slot.children]; const nm = slot.getAttribute("name") || ""; const a = [...host.children].filter((c) => (c.getAttribute("slot") || "") === nm); return a.length ? a : [...slot.children]; }
function hiddenFromAT(e, cs) {
  for (let x = e; x; x = parentOf(x)) { if (x.nodeType !== 1) continue; if (x.getAttribute("aria-hidden") === "true") return "aria-hidden"; if (x.hasAttribute("inert")) return "inert"; }
  if (!cs.shown(e)) return "not shown";
  return null;
}
// (skip: the control a wrapping label names, left out of its own name; any other box inside reads as its value, as accname's
// embedded-control rule)
function vtext(n, cs, skip) { let t = ""; const wv = (x) => { for (const c of x.childNodes) { if (c.nodeType === 1 && (c === skip || /^(SELECT|INPUT|TEXTAREA)$/.test(c.tagName))) { if (c !== skip && skip) { t += " " + (c.tagName === "SELECT" ? ((c.options[c.selectedIndex] || {}).textContent || "") : c.value || "") + " "; } else if (c !== skip && c.tagName === "SELECT") t += " " + ((c.options[c.selectedIndex] || {}).textContent || "") + " "; continue; } if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && c.tagName !== "STYLE" && c.tagName !== "SCRIPT" && c.getAttribute("aria-hidden") !== "true" && (cs.shown(c) || isVH(c, cs))) { if (c.tagName === "IMG") t += " " + (c.getAttribute("alt") || "") + " "; else if (c.tagName.toLowerCase() === "svg") { const ti = c.querySelector("title"); t += ti ? ti.textContent : c.getAttribute("aria-label") || ""; } else if (c.getAttribute("aria-label") && roleOf(c)) t += " " + c.getAttribute("aria-label") + " "; else { const blk = isBlock(c, x, cs); if (blk) t += " "; wv(c); if (blk) t += " "; } } } }; wv(n); return t.replace(/\s+/g, " ").trim(); }
// Chromium's name from content puts a space between block-level parts (a block, a flex or grid item) and none between inline ones,
// so "<span>Noodle</span><span>Ball Python</span>" is read "NoodleBall Python"
function isBlock(c, par, cs) { if (c.tagName === "BR") return true; const d = cs.display(c) || "inline"; if (!/^inline/.test(d) && d !== "contents") return true; const pd = cs.display(par) || ""; return /flex|grid/.test(pd); }
// visually hidden for screen readers only (clip / 1px boxes): still read
const isVH = (e, cs) => /\b(k-vh|vh|sr-only|visually-hidden|srt)\b/.test(String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || ""));
function nameOf(e, cs) {
  const r = e.getRootNode();
  const lb = e.getAttribute("aria-labelledby");
  if (lb) { const t = lb.split(/\s+/).map((id) => (r.getElementById ? r.getElementById(id) : r.querySelector("#" + id))).filter(Boolean).map((x) => x.getAttribute("aria-label") || vtext(x, cs)).join(" ").trim(); if (t) return { n: t, how: "labelledby" }; }
  const al = (e.getAttribute("aria-label") || "").trim(); if (al) return { n: al, how: "aria-label" };
  const tag = e.tagName;
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) {
    const ty = (e.getAttribute("type") || "").toLowerCase();
    if (/^(button|submit|reset)$/.test(ty)) return { n: e.value || "", how: "value" };
    if (e.id) { const l = r.querySelector(`label[for="${e.id}"]`); if (l && vtext(l, cs)) return { n: vtext(l, cs), how: "label-for" }; }
    const wl = e.closest("label"); if (wl) { const t = vtext(wl, cs, e); if (t) return { n: t, how: "label-wrap" }; }
    if (e.title) return { n: e.title, how: "title" };
    if (e.placeholder) return { n: e.placeholder, how: "placeholder-only" };
    return { n: "", how: "none" };
  }
  const role = roleOf(e);
  if (role && (CONTROL.has(role) || role === "heading" || role === "img" || role === "tab")) { const t = vtext(e, cs); if (t) return { n: t, how: "contents" }; }
  if (role === "img" && tag === "IMG") return { n: e.getAttribute("alt") || "", how: "alt" };
  if (e.title) return { n: e.title, how: "title" };
  return { n: "", how: "none" };
}
function states(e) {
  const s = [];
  for (const a of ["aria-pressed", "aria-checked", "aria-selected", "aria-expanded", "aria-current", "aria-disabled", "aria-invalid", "aria-required", "aria-haspopup"]) { const v = e.getAttribute(a); if (v != null) s.push(`${a.slice(5)}=${v}`); }
  if (e.disabled) s.push("disabled"); if ((e.type === "checkbox" || e.type === "radio") && e.tagName === "INPUT") s.push(e.checked ? "checked" : "unchecked");
  if (e.tagName === "SELECT") { const o = e.options[e.selectedIndex]; if (o) s.push(`value="${o.textContent.trim().slice(0, 30)}"`); }
  else if (/^(INPUT|TEXTAREA)$/.test(e.tagName) && !/checkbox|radio|button|submit|file/.test(e.type) && e.value) s.push(`value="${String(e.value).slice(0, 30)}"`);
  return s;
}
// every element in the flattened tree, in order
function* walk(root) { const st = [...(root.nodeType === 9 ? [root.documentElement] : root.nodeType === 11 ? [...root.children] : [root])].reverse(); while (st.length) { const e = st.pop(); yield e; const k = kids(e); for (let i = k.length - 1; i >= 0; i--) st.push(k[i]); } }
function allRoots(doc) { const out = [doc]; for (const e of walk(doc)) if (e.shadowRoot) out.push(e.shadowRoot); return out; }
function qDeep(doc, sel) { const o = []; for (const r of allRoots(doc)) r.querySelectorAll(sel).forEach((x) => o.push(x)); return o; }
// the modal dialogs a screen reader would be held inside (shown, aria-modal or <dialog open> as modal); the top one is the last in tree order
function modals(doc, cs) { return qDeep(doc, '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"], dialog[open]').filter((d) => !hiddenFromAT(d, cs)); }
const within = (a, b) => { for (let n = a; n; n = n.parentNode || n.host) if (n === b) return true; return false; };
// the accessibility tree a reader walks (swipe order): controls, headings, images, live regions, and text runs
function tree(doc, cs, { scope } = {}) {
  const ms = modals(doc, cs); const top = scope || ms[ms.length - 1] || null;
  const out = []; const owns = top ? (top.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean).map((id) => top.getRootNode().getElementById(id)).filter(Boolean) : [];
  const inScope = (e) => !top || within(e, top) || owns.some((o) => within(e, o));
  for (const e of walk(doc)) {
    if (/^(STYLE|SCRIPT|TEMPLATE|HEAD)$/.test(e.tagName)) continue;
    const role = roleOf(e);
    if (!role || role === "list" || role === "listitem" || role === "generic") continue;
    if (!inScope(e)) continue;
    const hid = hiddenFromAT(e, cs); if (hid) continue;
    if (CONTROL.has(role) && parentOf(e) && [...ancestors(e)].some((a) => CONTROL.has(roleOf(a) || "") && !hiddenFromAT(a, cs))) { out.push({ e, role, name: nameOf(e, cs).n, how: nameOf(e, cs).how, st: states(e), nested: true }); continue; }
    const nm = nameOf(e, cs);
    out.push({ e, role, name: nm.n, how: nm.how, st: states(e) });
  }
  return { top, items: out };
}
function* ancestors(e) { for (let x = parentOf(e); x; x = parentOf(x)) if (x.nodeType === 1) yield x; }
function describe(e) { const c = String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || "").trim().split(/\s+/).filter(Boolean).slice(0, 3).join("."); const at = ["id", "data-act", "data-open", "data-isotool", "data-tab", "data-t"].map((a) => (e.getAttribute(a) ? `[${a}=${e.getAttribute(a).slice(0, 24)}]` : "")).join(""); return `${e.tagName.toLowerCase()}${c ? "." + c : ""}${at}`; }
const EMOJI_ONLY = /^[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D\u2795\u2716\u2715\u2713\u2714\u25A6\u22EE\u2026\u2039\u203A\u25B8\u25BE\u25B4\u25C2\u00D7\s+×✕✓⋮‹›<>←→↩↺⟳·•\-]+$/u;
// what the user hears for one item, as TalkBack would roughly say it
const say = (it) => `${it.name || "(no name)"}, ${it.role}${it.st.length ? " [" + it.st.join(", ") + "]" : ""}`;
module.exports = { roleOf, nameOf, states, tree, walk, allRoots, qDeep, modals, hiddenFromAT, vtext, describe, EMOJI_ONLY, CONTROL, say, within, parentOf };
