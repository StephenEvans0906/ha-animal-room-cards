// R11 part S: names with markup and & in the new look's own parts (the kit's hero, header, strip, Log tab rows, Money's
// Latest and tiles, the ⋮ sheet, + Log's tank chips): never markup, never "&amp;" on screen. REPO=<checkout> node r11s-hostile-kit.js
const B = require("./s-boot");
(async () => {
  const h = await B.boot({});
  const T = `<img src=x id=pwn onerror="window.__p=1">Tom & "Jerry's"`;
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); };
  ok(await h.send("fish_tank_update", { add: true, tank: T, changes: { size: "20 gal", wcDays: 7, feedDays: 1, food: "<b>Flakes</b> & more" } }));
  ok(await h.send("fish_log", { tank: T, type: "expense", what: "<i>Heater</i> & Co", price: 20, date: "2026-12-20" }));
  ok(await h.send("fish_log", { tank: T, type: "sale", what: "Shrimp & <u>Snails</u>", count: 2, price: 4, date: "2026-12-21", extra: { cat: "Shrimp" } }));
  ok(await h.send("fish_log", { tank: T, type: "note", note: "a <script>x</script> & b", date: "2026-12-22" }));
  await h.render(); await h.tick(150);
  const bad = [];
  const scan = (where) => {
    for (const r of [h.w.document, h.root()]) {
      if (r.querySelector("#pwn, b:not([class]):not([id]) , i:not([class]), u, script:not([src])")) { const e = r.querySelector("#pwn, u"); if (e) bad.push(`${where}: element <${e.tagName.toLowerCase()}> from a name`); }
      const t = r === h.w.document ? h.w.document.body.textContent : r.textContent; if (/&amp;|&lt;|&quot;|&#39;/.test(t)) bad.push(`${where}: escaped text on screen "${(t.match(/.{0,30}(&amp;|&lt;|&quot;|&#39;).{0,30}/) || [""])[0]}"`);
    }
  };
  for (const k of ["tanks", "today", "log", "money"]) { await h.tap(h.$(`nav_${k}`), 200); scan(k); }
  await h.tap(h.$("nav_tanks"), 100); for (const v of ["list", "cards"]) { const b = h.R(`[data-kview="${v}"]`); if (b) { await h.tap(b, 150); scan(`tanks ${v}`); } }
  await h.tap(h.R("[data-open]"), 200); scan("tank page"); for (const t of ["water", "livestock", "log"]) { await h.tap(h.R(`[data-ttab="${t}"]`), 120); scan(`tank ${t}`); }
  await h.tap(h.R("#tpmenu"), 150); scan("tank ⋮"); await h.back(); await h.back();
  await h.tap(h.R("#appfab"), 150); scan("+ Log"); await h.back();
  console.log(`hero: ${h.sq((h.R(".k-hero-t") || {}).textContent || "")}`);
  console.log(`window.__p: ${h.w.__p} · errors: ${h.errors.join(";") || "none"}`);
  console.log(bad.length ? [...new Set(bad)].join("\n") : "clean: no markup from a name, no escaped text");
  process.exit(0);
})();
