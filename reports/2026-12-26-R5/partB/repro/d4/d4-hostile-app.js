// D4: hostile files in the real Siphon app (jsdom, Pro test build): script in tank / column / note names never runs or
// becomes markup (preview, then the Tanks page and the tank popup); built-in names as tanks; a very wide file's Match
// Columns screen.
process.env.TZ = "America/Phoenix";
const { bootApp, tick, P, PRO } = require("./siphon-rig.js");
const fs = require("fs"), path = require("path");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const XSS = `<img src=x onerror="window.__pwned=(window.__pwned||0)+1">`;
const XSS2 = `"><svg onload="window.__pwned=(window.__pwned||0)+1">`;
const injected = (root) => [...root.querySelectorAll("img[src='x'], svg[onload], [onerror], [onload]")].length;
(async () => {
  // ---- 1. script in names ----
  let h = await bootApp({}, PRO);
  const csv = `Date,Tank,pH,${XSS2.replace(/"/g, '""').replace(/^/, '"').replace(/$/, '"')},Notes\n12/01/2026,"${XSS.replace(/"/g, '""')}",8.1,5,"${XSS.replace(/"/g, '""')}"\n12/02/2026,"${XSS.replace(/"/g, '""')}",8.2,6,note ${XSS2.replace(/"/g, '""').replace(/^/, '"').replace(/$/, '"')}\n`;
  await h.open(`${XSS}.csv`, csv);
  say(`1a. Match Columns screen: injected elements ${injected(h.w.document)}; file name shown as text: ${/onerror/.test(h.$("si_body").textContent)}`);
  await h.check();
  say(`1b. preview: ${h.$("si_go") ? "shown" : `not shown (${h.$("si_warn") && h.$("si_warn").textContent})`}; injected ${injected(h.w.document)}`);
  if (h.$("si_go")) await h.go();
  say(`1c. after import: toast "${h.toast().slice(0, 140)}"`);
  const card = h.w.document.querySelector("fish-room-card");
  const sr = card && card.shadowRoot;
  if (sr) {
    say(`1d. Tanks page: injected ${injected(sr)}; the tank's name as text: ${/onerror/.test(sr.textContent)}`);
    const tile = sr.querySelector("[data-tank], .tile, [data-open]");
    if (tile) { tile.click(); await tick(120); say(`1e. tank popup opened: injected ${injected(sr)} ${injected(h.w.document)}`); }
  } else say("1d. (no card found)");
  say(`1f. window.__pwned = ${h.w.__pwned || 0}`);
  // ---- 2. built-in names as tanks ----
  for (const nm of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
    h = await bootApp({}, PRO);
    await h.open("names.csv", `Date,Tank,pH\n12/01/2026,${nm},8.1\n12/02/2026,Reef,8.2\n`);
    await h.check();
    let what;
    if (!h.$("si_go")) what = `stopped at the check: ${h.$("si_warn") && h.$("si_warn").textContent}`;
    else {
      const sum = h.$("si_sum").textContent;
      await h.go();
      what = `preview "${sum}" → ${h.$("si_warn") ? `"${h.$("si_warn").textContent}"` : `toast "${h.toast()}"`}; tanks ${JSON.stringify(h.tanks().map((t) => [t._summary, t.id]))}; tests ${JSON.stringify(h.log().map((e) => [e.tankId, e.p_ph]))}; Object.prototype keys ${JSON.stringify(Object.keys(h.w.Object.prototype))}`;
    }
    say(`2. tank "${nm}": ${what}`);
  }
  // ---- 3. a very wide file: the Match Columns screen ----
  for (const n of [2000, 10000]) {
    h = await bootApp({}, PRO);
    const t0 = Date.now();
    await h.open("wide.csv", ["Date," + Array.from({ length: n }, (_, i) => `P${i}`).join(","), "12/01/2026," + Array.from({ length: n }, (_, i) => i).join(",")].join("\n"));
    const ms = Date.now() - t0;
    say(`3. ${n} columns: Match Columns drawn in ${ms} ms here; ${h.w.document.querySelectorAll("#si_body select").length} selects, ${h.w.document.querySelectorAll("#si_body option").length} options`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-hostile-app.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
