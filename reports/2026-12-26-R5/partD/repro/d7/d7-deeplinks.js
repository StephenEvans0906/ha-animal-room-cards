// D7: QR / deep links in Corkbark (corkbark://a/<id>) and Leaflitter (leaflitter://colony/<id> and the https page).
// Unknown ids, built-in property names, injected text, bad encoding, very long links, and a link arriving while a form
// has typed text in it. Run: REPO=<checkout> node d7-deeplinks.js
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r5wD";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const R = require(path.join(REPO, "test/reptile-app-rig.js"));
const { seed, animal } = require(path.join(REPO, "test/breed-rig.js"));
const ISO = require(path.join(REPO, "test/iso-boot.js"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LONG = "x".repeat(2 * 1024 * 1024);
const hostile = [
  "unknown-id", "__proto__", "constructor", "toString", "hasOwnProperty", "%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E", "<script>alert(1)</script>",
  "%E0%A4%A", "luna%00", "luna?x=1#y", "LUNA", "", "%2F..%2F..%2Fetc", LONG,
];
(async () => {
  console.log("== Corkbark: openLink(corkbark://a/<id>)");
  const A = await R.boot(seed({ animals: [animal("Luna", { group: "snake" }), animal("Old", { group: "snake", archived: true, archivedWhy: "sold" })], settings: {} }));
  const W = A.w; const errs = []; W.addEventListener("error", (e) => errs.push(String(e.message)));
  const shot = () => ({ toast: A.toast(), animal: A.R && W.__reptile ? (W.document.querySelector(".appbar") || { textContent: "" }).textContent.trim().slice(0, 40) : "" });
  for (const id of hostile.concat(["luna", "old"])) {
    W.document.getElementById("toastmsg").textContent = "";
    const t0 = Date.now(); let r, err = "";
    try { r = W.__reptileOpenLink(`corkbark://a/${id}`); } catch (e) { err = e.message; }
    await sleep(40);
    const injected = !!W.document.querySelector("img[onerror], script:not([src])") && /onerror|alert/.test(W.document.body.innerHTML.replace(/&lt;|&gt;/g, ""));
    console.log(`  ${JSON.stringify(id.length > 60 ? `x × ${id.length}` : id)} → ${r === true ? "handled" : r === false ? "ignored (nothing shown)" : r} · ${Date.now() - t0} ms · toast "${A.toast()}" · screen "${shot().animal}"${err ? ` · THREW ${err}` : ""}${injected ? " · INJECTED" : ""}`);
  }
  for (const u of ["CORKBARK://A/luna", "corkbark://animal/luna", "corkbark://a/luna/extra", "corkbark://b/luna", "https://example.com/a/luna"]) {
    let r; try { r = W.__reptileOpenLink(u); } catch (e) { r = "THREW " + e.message; } await sleep(30);
    console.log(`  ${u} → ${r} · toast "${A.toast()}"`);
  }
  // a link while the Sale sheet has typed text
  await A.click('[data-act="tab"][data-t="animals"]');
  W.__reptileOpenLink("corkbark://a/luna"); await sleep(40);
  const saleBtn = A.$('[data-act="sale"]') || A.$('[data-act="log"]');
  if (saleBtn) { saleBtn.click(); await sleep(60); }
  const f = W.document.getElementById("m_what") || W.document.querySelector("#sheethost input, #sheethost textarea");
  if (f) { f.value = "Typed but not saved"; f.dispatchEvent(new W.Event("input", { bubbles: true })); }
  const before = !!W.document.querySelector("#sheethost input, #sheethost textarea"); const title0 = (W.document.getElementById("shtitle") || { textContent: "" }).textContent; W.document.getElementById("toastmsg").textContent = "";
  W.__reptileOpenLink("corkbark://a/old"); await sleep(60);
  const after = !!W.document.querySelector("#sheethost input, #sheethost textarea");
  console.log(`  a label link while "${title0}" has typed text: form open before ${before}, after ${after}; toast "${A.toast()}" (typed text ${after ? "kept" : "dropped without asking"})`);
  console.log(`  page errors: ${errs.length ? errs.join(" | ") : "none"}`);

  console.log("\n== Leaflitter: ISOLABEL.idFromUrl and openLink");
  const a = await ISO.boot();
  await a.card._script("isopod_add", { species: "Dairy Cow", count: "40" }); await ISO.tick(80);
  const id = a.bins()[0].d.id, L = a.w.ARC.ISOLABEL;
  for (const x of hostile.concat([id])) {
    { const tm = a.w.document.getElementById("toast"); tm.classList.add("hidden"); a.w.document.getElementById("toastmsg").textContent = ""; }
    const t0 = Date.now(); let r, err = "";
    try { r = a.w.IsoApp.openLink(`leaflitter://colony/${x}`); } catch (e) { err = e.message; }
    await ISO.tick(30);
    console.log(`  ${JSON.stringify(x.length > 60 ? `x × ${x.length}` : x)} → idFromUrl ${JSON.stringify(L.idFromUrl(`leaflitter://colony/${x}`)).slice(0, 40)} · openLink ${r} · ${Date.now() - t0} ms · toast "${a.toast()}"${err ? ` · THREW ${err}` : ""}`);
  }
  for (const u of [`https://evil.example/leaflitter/c/#${id}`, `https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/c/#b=${id}`, `leaflitter://colony/${id}?x=<b>`]) console.log(`  ${u} → idFromUrl ${JSON.stringify(L.idFromUrl(u))}`);
  // a link while a form has typed text: the Sale form
  await a.tab("money"); await a.click("#saleopen"); a.type("#sbuyer", "Typed but not saved");
  const b1 = !!a.$("#sbuyer"); a.w.IsoApp.openLink(`leaflitter://colony/${id}`); await ISO.tick(60);
  console.log(`  a label link while the Sale form has typed text: form open before ${b1}, after ${!!a.$("#sbuyer")}; now on "${a.card._state.open}"; toast "${a.toast()}"`);
  // R5 (r5D): show the ask that should now appear ("Open <Colony>?" with Open / Keep Typing), and that the typed text is kept
  { const all = [...a.w.document.querySelectorAll("*")]; let sr = []; for (const e of all) if (e.shadowRoot) sr.push(...e.shadowRoot.querySelectorAll("*"));
    const btns = all.concat(sr).filter((e) => e.tagName === "BUTTON" && /Keep Typing|^Open /i.test(e.textContent.trim())).map((e) => e.textContent.trim());
    const sb = a.$("#sbuyer"); console.log(`  R5: ask buttons shown: ${JSON.stringify(btns)}; typed buyer still there: ${JSON.stringify(sb && sb.value)}`);
    const keep = all.concat(sr).find((e) => e.tagName === "BUTTON" && /Keep Typing/i.test(e.textContent)); if (keep) { keep.click(); await ISO.tick(60); const sb2 = a.$("#sbuyer"); console.log(`  R5: after Keep Typing: form open ${!!sb2}, buyer ${JSON.stringify(sb2 && sb2.value)}`); }
    a.w.IsoApp.openLink(`leaflitter://colony/${id}`); await ISO.tick(60);
    const all2 = [...a.w.document.querySelectorAll("*")]; let sr2 = []; for (const e of all2) if (e.shadowRoot) sr2.push(...e.shadowRoot.querySelectorAll("*"));
    const op = all2.concat(sr2).find((e) => e.tagName === "BUTTON" && /^Open /i.test(e.textContent.trim()) && !/Keep/.test(e.textContent)); if (op) { const t = op.textContent.trim(); op.click(); await ISO.tick(120); console.log(`  R5: after "${t}": now on ${JSON.stringify(a.card._state.open)}, sale form open ${!!a.$("#sbuyer")}`); } }

  console.log("\n== site/leaflitter/c/index.html (the page a label's QR opens)");
  const html = fs.readFileSync(path.join(REPO, "site/leaflitter/c/index.html"), "utf8");
  for (const h of [`#${id}`, "#b=bin-1", "#<img src=x onerror=alert(1)>", "#javascript:alert(1)", "#%E0%A4%A", "#" + "y".repeat(81), "#a%22onmouseover%3D1", ""]) {
    const vc = new (require(path.join(REPO, "node_modules/jsdom")).VirtualConsole)(); const dom = new JSDOM(html, { url: `https://x.example/leaflitter/c/${h}`, runScripts: "dangerously", virtualConsole: vc });
    await sleep(100);
    const aEl = dom.window.document.getElementById("open");
    console.log(`  ${JSON.stringify(h.length > 40 ? h.slice(0, 20) + "…" : h)} → button ${aEl.style.display === "none" ? "hidden" : "shown"} · href ${aEl.getAttribute("href").slice(0, 60)} · msg "${dom.window.document.getElementById("msg").textContent.slice(0, 50)}"`);
    dom.window.close();
  }
  process.exit(0);
})().catch((e) => { console.log("CRASH", e && e.stack); process.exit(1); });
