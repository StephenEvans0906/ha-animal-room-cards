// E8 finding 1: where each app's answer to an action is announced from, relative to the open aria-modal dialog. For each case:
// the message, the live region it comes from, whether an aria-modal dialog is open at that moment with focus inside it, and
// whether the region is inside that dialog. WebKit (VoiceOver) leaves content outside an open aria-modal dialog out of the
// reader's view, so a message from outside it may not be spoken (covered by the build session's VoiceOver check).
//   REPO=<checkout> node toastmodal.js   → ../out/toast-modal.txt
const fs = require("fs"), path = require("path"); const { BOOT, tick } = require("./boot"); const { SR, deepActive } = require("./sr"); const A = require("./a11ylib"); const { cascadeFor } = require("./csfor");
const CASES = [
  ["siphon", "Add A Tank, Save with no name (refused)", [["button", /^Add A Tank$/]], ["button", /^Save\b/]],
  ["siphon", "+ Log → Water Change (opens the tank page's form) → Log with no percent (refused)", [["button", /^Log Something$/], ["button", /^Water Change$/]], ["button", /^Log$/]],
  ["siphon", "a tank page: Test → Nitrate 10 → Log (saved)", [["button", /^Black Rose/], ["button", /^Test$/], ["type", /textbox|spinbutton/, /Nitrate/, "10"]], ["button", /^Log$/]],
  ["corkbark", "Add An Animal, Add with no name (refused)", [["button", /^Add Animal$/]], ["button", /^Add Animal$/]],
  ["corkbark", "an animal: Weigh → 402 → Save (saved)", [["button", /^Sample: Noodle/], ["button", /^Weigh$/], ["type", /textbox|spinbutton/, /Weight/, "402"]], ["button", /^Save$/]],
  ["leaflitter", "Add A Colony, Add with no species (refused)", [["button", /^Add A Colony$/]], ["button", /^Add\b/]],
  ["leaflitter", "a colony page: Misted + Fed → first choice (saved)", [["button", /^Dairy Cow/], ["button", /^Misted \+ Fed$/]], ["menuitem", /./]],
];
(async () => { const out = [];
  for (const [app, nm, setup, act] of CASES) {
    const h = await BOOT[app](); const sr = new SR(h); let ok = true;
    for (const s of setup) { const r = s[0] === "type" ? await sr.type(s[1], s[2], s[3]) : await sr.act(s[0], s[1]); if (!r) { ok = false; out.push(`${app} ${nm}: couldn't reach ${s[1] || s[2]} (${(sr.stuck.pop() || {}).near})`); break; } }
    if (!ok) { h.w.close(); continue; }
    // record the dialog and focus at the moment each live region changes
    const seen = []; const cs0 = () => cascadeFor(h);
    const isLive = (n) => { for (let x = n; x; x = x.parentNode || x.host) if (x.nodeType === 1 && (/^(polite|assertive)$/.test(x.getAttribute("aria-live") || "") || /^(status|alert)$/.test(x.getAttribute("role") || ""))) return x; return null; };
    const mo = new h.w.MutationObserver((ms) => { for (const m of ms) { const r = isLive(m.target); if (!r) continue; const cs = cs0(); if (A.hiddenFromAT(r, cs)) continue; const txt = A.vtext(r, cs); if (!txt || seen.some((x) => x.txt === txt)) continue; const mods = A.modals(h.w.document, cs); const top = mods[mods.length - 1]; const f = deepActive(h.w.document); seen.push({ txt, region: A.describe(r), dialog: top ? (top.getAttribute("aria-label") || A.nameOf(top, cs).n || A.describe(top)) : null, inside: top ? A.within(r, top) : null, focusIn: top ? !!(f && A.within(f, top)) : null }); } });
    for (const r of A.allRoots(h.w.document)) mo.observe(r, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] });
    await sr.act(act[0], act[1]); await tick(600);
    if (!seen.length) out.push(`${app.padEnd(10)} ${nm}: nothing announced`);
    for (const x of seen) out.push(`${app.padEnd(10)} ${nm}: "${x.txt.slice(0, 70)}" from <${x.region}>; ${x.dialog ? `dialog "${x.dialog}" open, focus ${x.focusIn ? "inside it" : "outside it"}; the message is ${x.inside ? "INSIDE the dialog (read)" : "OUTSIDE the dialog (may not be read by VoiceOver)"}` : "no dialog open (read)"}`);
    h.w.close();
  }
  fs.writeFileSync(path.join(__dirname, "../out", process.env.TM_OUT || "toast-modal.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0); })();
