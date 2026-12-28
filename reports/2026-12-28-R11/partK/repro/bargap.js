// R11 part K: where Leaflitter's page starts under its fixed bar (the kit: 12px under the bar in every app). REPO=<checkout> node bargap.js
const { BOOT, tick } = require("./boot"); const { Cascade } = require("./cascade");
(async()=>{ for (const tab of [0,1,2,3,4]) { const h=await BOOT.leaflitter(); const w=h.w; w.document.documentElement.style.setProperty("--sat","32px"); const sr=h.card().shadowRoot; sr.querySelectorAll(".k-nav .k-tab")[tab].click(); await tick(250);
 const cs=new Cascade(w,w.APPKIT.css); const bar=sr.querySelector(".iso-bar"); const app=sr.querySelector(".iso-app");
 const bh=Math.max(cs.px(bar,"min-height")||0, (cs.px(bar,"padding-top")||0)+48+(cs.px(bar,"padding-bottom")||0));
 let first=app.firstElementChild; while(first && (!cs.shown(first) || /fixed/.test(cs.value(first,"position")||""))) first=first.nextElementSibling;
 const top=(cs.px(app,"padding-top")||0)+(first? (cs.px(first,"margin-top")||0):0);
 console.log(["colonies","today","log","money","more"][tab], "bar", bar.className, "position", cs.value(bar,"position"), "height", bh, "(min-height from", (cs.cascaded(bar)["min-height"]||{}).sel, ") | page padding-top", cs.px(app,"padding-top"), "| first", first&&first.tagName+"."+String(first.className).slice(0,30), "margin-top", first&&cs.px(first,"margin-top"), "→ content starts", (top-bh).toFixed(0), "px under the bar"); w.close(); } process.exit(0);})();
