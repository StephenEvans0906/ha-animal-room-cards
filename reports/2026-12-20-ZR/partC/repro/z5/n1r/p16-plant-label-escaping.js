// N1R: a plant name with HTML in it, on the new plant thumbnails/buttons (history, editor, Tank Map) and the viewer.
const { J, tick, rec, IMG2, boot2 } = require("./h2.js");
(async () => {
  const bad = 'Fern"><img id="pwn" src=x onerror="window.__p=1">';
  const h = await boot2({ tanks: [rec("Scape", { id: "scape", name: "Scape", group: "Fish", plants2: [{ id: "p1", name: bad, cells: ["bl"] }] })] });
  await h.w.ARC.photos.add("plant:scape:p1", IMG2("f"));
  await h.open("Scape"); await tick(80);
  const nm = h.R.querySelector("[data-plhist]"); nm && nm.click(); await tick(100);
  const th = h.R.querySelector('.plhist [data-thumb="plant:scape:p1"]');
  const r1 = { historyThumbLabel: th && th.getAttribute("aria-label"), injected: !!h.R.getElementById("pwn") };
  th && th.click(); await tick(80);
  r1.viewer = !!h.R.getElementById("phv"); r1.injectedAfterViewer = !!h.R.getElementById("pwn");
  h.R.getElementById("phv")?.querySelector('[data-pv="close"]').click(); await tick();
  h.R.getElementById("plhistclose")?.click(); await tick();
  h.R.getElementById("editbtn")?.click(); await tick(80);
  h.R.querySelector("[data-plopen]")?.click(); await tick(80);
  r1.editorButton = h.R.querySelector(".pled .phbtn")?.getAttribute("aria-label"); r1.editorThumb = h.R.querySelector('.pled [data-thumb]')?.getAttribute("aria-label");
  r1.injectedInEditor = !!h.R.getElementById("pwn"); r1.pwned = !!h.w.__p;
  console.log(J(r1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
