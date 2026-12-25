// Screen-reader checks run inside the page (docs/playbook/device-checks.md), after axe-core is loaded into it:
//   await window.__a11y({ popupOpen })  →  [{ kind, msg, el }]
// axe-core's WCAG A/AA rules (through shadow roots), plus what TalkBack / VoiceOver need that axe doesn't check:
// focus inside an open popup, the page behind it hidden from the screen reader, toasts announced, the bottom tabs saying
// which one is selected. Used by scripts/device/a11y.js; contrast and target sizes are the phone sweeps' job.
window.__a11y = async function (opts = {}) {
  const out = [];
  const label = (el) => { if (!el || !el.tagName) return ""; const t = (el.getAttribute("aria-label") || el.textContent || el.value || "").trim().replace(/\s+/g, " ").slice(0, 40); return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (t ? ` "${t}"` : ""); };
  const all = []; (function walk(n) { for (const c of n.children || []) { all.push(c); if (c.shadowRoot) walk(c.shadowRoot); walk(c); } })(document);
  const shown = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const r = await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
    rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false }, region: { enabled: false }, "label-content-name-mismatch": { enabled: false }, "landmark-one-main": { enabled: false }, "page-has-heading-one": { enabled: false }, "meta-viewport": { enabled: false } } });
  for (const v of r.violations) for (const n of v.nodes.slice(0, 6)) out.push({ kind: "axe:" + v.id, impact: v.impact, msg: v.help, el: [].concat(n.target).join(" ").slice(0, 140) });
  // the open popup: focus inside it, the page behind it hidden (aria-modal, inert or aria-hidden)
  const within = (a, b) => { for (let n = a; n; n = n.parentNode || n.host) if (n === b) return true; return false; };
  let act = document.activeElement; while (act && act.shadowRoot && act.shadowRoot.activeElement) act = act.shadowRoot.activeElement;
  const pops = all.filter((e) => shown(e) && e.matches("[role=dialog], [role=alertdialog], .overlay, #sitterov, .modal-bg") && !e.matches(".apptab"));
  const pop = pops.length ? pops[pops.length - 1] : null;
  if (opts.popupOpen && pop) {
    const dlg = pop.matches("[role=dialog],[role=alertdialog]") ? pop : pop.querySelector("[role=dialog],[role=alertdialog]") || (pop.shadowRoot && pop.shadowRoot.querySelector("[role=dialog]"));
    if (!dlg) out.push({ kind: "popup-role", msg: "an open popup without role=dialog", el: label(pop) });
    else {
      if (dlg.getAttribute("aria-modal") !== "true") {
        // without aria-modal, everything outside must be inert or aria-hidden
        const outside = all.filter((e) => shown(e) && e.matches("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])") && !within(e, pop) && !e.closest("[inert], [aria-hidden=true]") && !(e.id === "toastact" || e.closest("#toast")));
        if (outside.length) out.push({ kind: "popup-behind", msg: `popup is not aria-modal and ${outside.length} controls behind it are reachable`, el: label(outside[0]) });
      }
      if (!dlg.getAttribute("aria-label") && !dlg.getAttribute("aria-labelledby")) out.push({ kind: "popup-name", msg: "popup has no name (aria-label / aria-labelledby)", el: label(dlg) });
    }
    if (!act || act === document.body || !within(act, pop)) out.push({ kind: "popup-focus", msg: "focus is not inside the open popup", el: label(act) });
  }
  // toasts are announced
  const toasts = all.filter((e) => e.id === "toast" || e.matches(".toast, .arc-toast"));
  for (const t of toasts) {
    const live = (n) => { for (let x = n; x; x = x.parentNode || x.host) if (x.getAttribute && (/^(status|alert)$/.test(x.getAttribute("role") || "") || x.getAttribute("aria-live"))) return true; return false; };
    const msg = t.querySelector("#toastmsg, .msg, span") || t;
    if (!live(t) && !live(msg)) out.push({ kind: "toast-live", msg: "toast not announced (no role=status/alert or aria-live)", el: label(t) });
  }
  // bottom tabs say which one is selected
  const tabs = all.filter((e) => shown(e) && e.matches("[role=tab]"));
  const groups = new Map(); for (const t of tabs) { const g = t.closest("[role=tablist]") || t.parentNode; groups.set(g, (groups.get(g) || []).concat(t)); }
  for (const [, ts] of groups) {
    const sel = ts.filter((t) => t.getAttribute("aria-selected") === "true");
    if (ts.length > 1 && sel.length !== 1) out.push({ kind: "tabs-selected", msg: `${sel.length} of ${ts.length} tabs marked aria-selected`, el: label(ts[0]) });
  }
  const navBtns = all.filter((e) => shown(e) && e.matches("nav button, .tabbar button, .navbar button, [data-act=tab]") && !e.matches("[role=tab]"));
  if (navBtns.length > 1 && !navBtns.some((b) => b.getAttribute("aria-current") || b.getAttribute("aria-pressed") || b.getAttribute("aria-selected"))) out.push({ kind: "tabs-selected", msg: "bottom tabs: none says it is the current one (aria-current / aria-selected)", el: label(navBtns[0]) });
  // emoji-only buttons read out as emoji names: they need a label
  for (const b of all.filter((e) => shown(e) && e.matches("button, [role=button]"))) {
    const t = (b.textContent || "").trim();
    if (t && !/[\p{L}\p{N}]/u.test(t) && !b.getAttribute("aria-label") && !b.getAttribute("aria-labelledby") && !b.getAttribute("title")) out.push({ kind: "emoji-button", msg: `button reads only "${t}"`, el: label(b) });
  }
  return out;
};
