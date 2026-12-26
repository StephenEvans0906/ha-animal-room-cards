// D8: 200% text at 360px, estimated. jsdom has no layout, so for each drawn element whose CSS says white-space: nowrap
// (it can't wrap) the text's width is estimated from its characters (Roboto-like widths: 0.56 em a letter, 0.3 em a
// space, 1.25 em an emoji) at twice its font size, and compared with the 360px screen less 32px of side padding
// (328px; a popup's own padding makes it less). Lists what would stick out or be cut.
//   REPO=<checkout> node bigtext.js  → out/bigtext.txt
const L = require("./lib.js"), SEED = require("./seeds.js");
const ROOM = 328, ZOOM = 2;
const emoji = /\p{Extended_Pictographic}/u;
function textW(s, px) { let w = 0; for (const ch of s) { if (emoji.test(ch)) w += 1.25; else if (ch === " ") w += 0.28; else if (/[A-Z0-9]/.test(ch)) w += 0.63; else if (/[il.,:;'|!]/.test(ch)) w += 0.27; else w += 0.53; } return w * px; }
function fontPx(el) {
  let mult = 1;
  for (let e = el; e && e.nodeType === 1; e = L.upC(e)) { const v = L.prop(e, "font-size") || (L.prop(e, "font") || "").match(/(\d+(?:\.\d+)?(?:px|em|rem))/)?.[1] || ""; if (!v) continue; const m = /([\d.]+)(px|em|rem|%)/.exec(v); if (!m) { if (/var\(/.test(v)) return 15 * mult; continue; } const n = +m[1]; if (m[2] === "px") return n * mult; if (m[2] === "rem") return n * 16 * mult; mult *= m[2] === "%" ? n / 100 : n; }
  return 16 * mult;
}
const rows = [];
function scan(app, scene, doc) {
  for (const e of L.allEls(doc)) {
    if (!L.rendered(e)) continue;
    if (L.prop(e, "white-space") !== "nowrap") continue;
    const t = L.txt(e); if (!t) continue;
    const ellip = L.prop(e, "text-overflow") === "ellipsis";
    const px = fontPx(e), w = textW(t, px * ZOOM);
    if (w > ROOM * 0.8) rows.push({ app, scene, w: Math.round(w), px, ellip, t: t.slice(0, 70), who: L.who(e).slice(0, 50) });
  }
}
(async () => {
  const h = await L.bootSiphon({ now: SEED.NOW });
  for (const [svc, data] of SEED.siphonKeeper()) await h.call(svc, data);
  h.w.eval(L.read("scripts/phone-sweep-page.js"));
  for (const n of h.w.__PS.names) { const r = await h.w.__PS.run(n); if (!r.error) scan("siphon", n, h.d); }
  const seen = new Set(), out = [];
  for (const r of rows.sort((a, b) => b.w - a.w)) { const k = r.app + r.t + r.who; if (seen.has(k)) continue; seen.add(k); out.push(`${r.w > ROOM ? (r.ellip ? "CUT  " : "OVER ") : "near "} ~${r.w}px of ${ROOM} (font ${r.px}px ×2)\t${r.app}/${r.scene}\t${r.who}\t"${r.t}"`); }
  L.writeOut("bigtext.txt", "# nowrap text at 200% on a 360px phone (estimate; OVER = sticks out, CUT = cut with …, near = within 80%)\n" + out.join("\n") + "\n");
  console.log(out.slice(0, 40).join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
