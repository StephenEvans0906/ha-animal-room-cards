// N1R: open a log result from Search at the newest, the 12th, the middle and the oldest entry of a big tank.
// Records time, rows drawn, editor open, Show Newest, and then Back (lecancel / close) twice.
const { boot, rec, lg, tick, J } = require("./harness");
(async () => {
  const res = [];
  for (const N of [100, 3000]) {
    const tanks = [rec("Busy", { id: "tb", name: "Busy", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 10 }] })];
    const log = []; for (let j = 0; j < N; j++) log.push(lg(`e${j}`, "tb", j % 2 ? "feed" : "note", Math.floor((N - j) / 3) + 1, { what: j % 2 ? "pellets" : "", note: `entry x${j}x`, ms: j }));
    const h = await boot({ tanks, log });
    for (const j of [N - 1, N - 12, N - 13, Math.floor(N / 2), 0]) {
      await h.search(`x${j}x`);
      const el = h.$("sres").querySelector("[data-sle]");
      if (!el) { res.push({ N, j, note: "no result" }); continue; }
      const t0 = Date.now(); el.click(); const ms = Date.now() - t0;
      const ov = h.$("ov");
      const rows = ov.querySelectorAll("[data-editlog]").length, editor = !!h.R.querySelector(".logedit");
      const edFor = h.R.querySelector(".logedit") ? h.R.querySelector(".logedit").closest("[data-le],li,div").textContent.slice(0, 0) : "";
      const editorText = editor ? (h.R.querySelector(".logedit").textContent.match(/entry x\d+x/) || [""])[0] : "";
      const editorVal = editor ? [...h.R.querySelectorAll(".logedit input")].map((i) => i.value).find((v) => /x\d+x/.test(v)) : "";
      const r = { N, j, ms, title: h.$("mtitle").textContent, rows, editor, editorNote: editorVal || editorText, showNewest: !!h.$("recentnewest"), kb: Math.round(ov.innerHTML.length / 1024) };
      // Back #1 (the app presses lecancel first)
      h.$("lecancel") ? h.$("lecancel").click() : h.$("close").click(); await tick();
      r.back1 = h.$("ov") ? h.$("mtitle").textContent + (h.$("sq") ? " (search, q=" + h.$("sq").value + ")" : "") + (h.R.querySelector(".logedit") ? " +editor" : "") + " rows=" + h.$("ov").querySelectorAll("[data-editlog]").length + (h.$("recentnewest") ? " +ShowNewest" : "") : "closed";
      if (h.$("recentnewest")) { const a = Date.now(); h.$("recentnewest").click(); r.showNewestMs = Date.now() - a; r.afterShowNewestRows = h.$("ov").querySelectorAll("[data-editlog]").length; }
      // Back #2
      if (h.$("ov") && !h.$("sq")) { h.$("close").click(); await tick(); }
      r.back2 = h.$("ov") ? h.$("mtitle").textContent + (h.$("sq") ? " (search, q=" + h.$("sq").value + ", results " + h.$("sres").querySelectorAll("[data-sopen]").length + ")" : "") : "closed";
      res.push(r);
      if (h.$("close") && h.$("sq")) { h.$("close").click(); await tick(); }
    }
    h.card.remove();
  }
  for (const r of res) console.log(J(r));
  require("fs").writeFileSync(__dirname + "/out/s12_open_focus.json", J(res, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
