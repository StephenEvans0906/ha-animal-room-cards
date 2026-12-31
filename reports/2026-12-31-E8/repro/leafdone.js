// E8: Leaflitter Today, a bin whose jobs are done: its chips' text composited layer by layer (the bin at opacity .62 over the
// page, isotend.js:661; a done chip at .7 inside it, :676; "Done" in --k-muted, :678), against WCAG's 4.5:1
//   REPO=<checkout> node leafdone.js   → ../out/leaf-today-done-contrast.txt
const fs = require("fs"), path = require("path"); const { BOOT } = require("./boot"); const { SR } = require("./sr"); const A = require("./a11ylib"); const { cascadeFor } = require("./csfor"); const C = require("./color");
(async () => { const h = await BOOT.leaflitter(); const sr = new SR(h); await sr.act("button", /^Today/); await sr.act("button", /^Looks Fine: Dairy Cow/); const cs = cascadeFor(h); const out = [];
 const sm = A.qDeep(h.w.document, ".iso-tj.done small")[0]; const chip = sm.closest(".iso-tj"); const grp = chip.closest(".iso-tbin");
 const col = (e, p) => C.parseColor(cs.value(e, p)); const under = (e) => { for (let x = A.parentOf(e); x; x = A.parentOf(x)) { const c = C.parseColor(cs.value(x, "background-color") || cs.value(x, "background")); if (c && c[3] > 0) return c; } return [0, 0, 0, 1]; };
 const page = under(grp), gbg = C.parseColor(cs.value(grp, "background-color") || cs.value(grp, "background")) || [0, 0, 0, 0], cbg = C.parseColor(cs.value(chip, "background-color") || cs.value(chip, "background")) || [0, 0, 0, 0];
 const go = (oc, og) => { for (const [lbl, t] of [["\"Done\"", sm], ["the job's name", chip.querySelector(".iso-tjl")]]) { const tc = col(t, "color"); const comp = (top) => { const g0 = C.over(gbg, page); const layer = C.over(top, C.over(cbg, g0)); const c1 = C.over([...layer.slice(0, 3), oc], g0); return C.over([...c1.slice(0, 3), og], page); }; const T = comp(tc), B = comp([0, 0, 0, 0]); out.push(`${lbl} (chip opacity ${oc}, bin opacity ${og}): ${C.hex(T)} on ${C.hex(B)} = ${C.ratio(T, B).toFixed(2)}:1 at ${cs.fontSize(t).toFixed(0)}px`); } };
 go(0.7, 0.62); go(1, 1);
 fs.writeFileSync(path.join(__dirname, "../out/leaf-today-done-contrast.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0); })();
