// Tank Journal in the Fish card (jsdom): 📖 Tank Journal in the tank popup and in Money opens "Tank Journal" (page preview
// with page arrows, Tank, Period with Custom Dates, Kept By, Include); choices kept on this device; ✕ goes back to the tank
// or to Money; the data handed over is facts from the log (moves named, species care linked, no water verdicts); Siphon
// Free gets the Pro sheet event with a blurred-preview SVG of page 1 instead; Share PDF / Save PDF through the app's
// window.ARC.sharePdf, Open Print View / Download PDF in a browser; every way ends in a toast; user text escaped.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

const tanks = [
  rec("The Jungle", { id: "j", name: "The Jungle", group: "Fish", volume: 29, volumeUnit: "gal", started: "2025-11-06", wcDays: 7,
    livestock: [{ name: "Neon Tetra", count: 12, species: "neon-tetra" }, { name: "Kuhli Loach", count: 3 }], waterParams: [{ k: "no3", lo: 0, hi: 20 }, { k: "temp", lo: 74, hi: 80 }] }),
  rec(`<b>Bad</b> & "Co"`, { id: "x", name: `<b>Bad</b> & "Co"`, group: "Shrimp", livestock: [{ name: "<i>Blue</i>", count: 40 }] }),
  rec("Old Tank", { id: "o", name: "Old Tank", group: "Fish", archived: true, livestock: [] }),
];
const log = [
  rec("t1", { id: "t1", tankId: "j", type: "test", p_no3: 40, p_temp: 78, date: "2026-12-20", sortKey: 1 }),
  rec("t2", { id: "t2", tankId: "j", type: "test", p_no3: 10, p_temp: 77, date: "2026-11-20", sortKey: 2 }),
  rec("w", { id: "w1", tankId: "j", type: "wc", pct: 50, date: "2026-12-01", sortKey: 3 }),
  rec("a", { id: "a1", tankId: "j", type: "added", what: "Neon Tetra", count: 12, price: 24, seller: "Fish Barn", date: "2026-02-01", sortKey: 4 }),
  rec("m", { id: "m1", tankId: "j", type: "added", what: "Kuhli Loach", count: 3, move: "in", moveTank: "x", date: "2026-03-01", sortKey: 5 }),
  rec("n", { id: "n1", tankId: "j", type: "note", note: "<script>alert(1)</script> trimmed", date: "2026-04-01", sortKey: 6 }),
  rec("e", { id: "e1", tankId: "j", type: "expense", what: "Plants", price: 15, cat: "Plants", date: "2026-05-01", sortKey: 7 }),
];
const DATA = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_notes": [], "todo.fish_supplies": [], "todo.fish_deleted": [] };

async function boot({ gate = false, pro = null, app = false } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.HTMLCanvasElement.prototype.getContext = () => null;
  const RD = w.Date, fixed = new RD("2026-12-23T12:00:00").getTime(), t0 = RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/share-card.js", "app/www/species-data.js", "app/www/species.js", "cards/journal.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  const h = { w, toasts: [], pro: [], shared: [], opened: [], clicks: [] };
  if (app) w.ARC.sharePdf = async (o) => { h.shared.push(o); if (h.shareFail) throw new Error("No space left on device"); if (h.shareCancel) return "Not Shared"; return o.mode === "save" ? `Saved To Downloads (Siphon/${o.name})` : `Shared ${o.title}`; };
  w.open = (u) => { h.opened.push(u); return h.blockPopup ? null : {}; };
  w.URL.createObjectURL = () => "blob:x"; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () { h.clicks.push(this.download); };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail.message));
  w.document.addEventListener("siphon-pro", (e) => h.pro.push(e.detail));
  const F = w.document.createElement("fish-room-card"); F.setConfig({ ask: false, ...(gate ? { pro_gate: true } : {}) }); w.document.body.appendChild(F);
  F.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
  await tick(60);
  Object.assign(h, { F, R: F.shadowRoot, last: () => h.toasts[h.toasts.length - 1],
    open: async (uid = "u-j") => { F.shadowRoot.querySelector(`[data-open="${uid}"]`).click(); await tick(); F.shadowRoot.getElementById("jnbtn").click(); await tick(); } });
  return h;
}
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

(async () => {
  // 1. the tank popup's button, the popup, its parts; ✕ goes back to the tank
  {
    const h = await boot(), R = h.R;
    R.querySelector('[data-open="u-j"]').click(); await tick();
    const btn = R.getElementById("jnbtn"); assert.ok(btn && sq(btn.textContent) === "📖 Tank Journal", "button beside Share Tank");
    btn.click(); await tick();
    assert.strictEqual(sq(R.getElementById("mtitle").textContent), "Tank Journal");
    assert.ok(/^The Jungle · \d+ Pages · US Letter$/.test(sq(R.querySelector(".msub").textContent)), sq(R.querySelector(".msub").textContent));
    const svg = R.querySelector(".jnprev svg"); assert.ok(svg && svg.getAttribute("viewBox") === "0 0 612 792", "page 1 preview");
    assert.ok(svg.textContent.includes("The Jungle") && svg.textContent.includes("TANK JOURNAL"));
    eq([...R.querySelectorAll("[data-jnper]")].map((b) => sq(b.textContent)), ["This Year", "Last Year", "All Time", "Custom Dates"]);
    eq([...R.querySelectorAll("[data-jnshow]")].map((b) => sq(b.textContent)), ["Cover", "Summary", "Livestock", "Losses", "Water", "Maintenance", "Money", "Photos", "Notes"]);
    assert.ok([...R.querySelectorAll("[data-jnshow]")].every((b) => b.getAttribute("aria-pressed") === "true"));
    eq([...R.querySelectorAll("#jntank option")].map((o) => o.textContent), ["All Tanks", "The Jungle", `<b>Bad</b> & "Co"`], "archived tanks aren't offered");
    assert.ok(R.getElementById("jnprint") && R.getElementById("jndl") && !R.getElementById("jngo"), "a browser: Open Print View and Download PDF");
    // page arrows
    assert.ok(R.getElementById("jnprev").disabled); R.getElementById("jnnext").click(); await tick();
    assert.ok(sq(R.querySelector(".jnpgs").textContent).includes("Page 2 Of"), "next page"); assert.ok(R.querySelector(".jnprev svg").textContent.includes("Livestock"));
    // the data: facts, moves named, species linked, money of the tank
    const d = h.F._jnData("u-j"), t = d.tanks[0];
    assert.strictEqual(d.tanks.length, 1); assert.strictEqual(t.name, "The Jungle"); assert.strictEqual(t.volGal, 29);
    assert.strictEqual(t.livestock[0].care && t.livestock[0].care.n, "Neon Tetra", "species guide info for a linked row");
    assert.strictEqual(t.logs.find((l) => l.move === "in").moveTankName, `<b>Bad</b> & "Co"`, "a move names the other tank");
    eq(t.params.map((p) => `${p.k} ${p.name} ${p.unit}`), ["no3 Nitrate ppm", "temp Temp °F"]);
    assert.ok(d.money.some((m) => m.kind === "spend" && m.tankId === "j" && m.price === 15) && d.money.some((m) => m.price === 24), "purchases (an Added with a price too)");
    const F2 = h.w.ARC.journal.facts(d, { period: "year" }).tanks[0];
    eq(F2.arrivals.map((a) => a.from), ["Fish Barn", `Moved From <b>Bad</b> & "Co"`]);
    // ✕: back to its tank
    R.getElementById("close").click(); await tick();
    assert.ok(!R.querySelector(".jnmodal") && R.getElementById("jnbtn"), "✕ goes back to the tank");
  }
  // 2. choices kept on this device: period, custom dates, Kept By, Include; the pages follow
  {
    const h = await boot(), R = h.R; await h.open();
    const pages = () => +/(\d+) Pages?/.exec(R.querySelector(".msub").textContent)[1];
    const before = pages();
    R.querySelector('[data-jnshow="water"]').click(); await tick();
    assert.strictEqual(R.querySelector('[data-jnshow="water"]').getAttribute("aria-pressed"), "false");
    assert.ok(JSON.parse(h.w.localStorage.getItem("fishroom/pref.journal")).show.water === false, "kept on this device");
    for (const k of ["livestock", "maint", "money", "notes", "photos"]) { R.querySelector(`[data-jnshow="${k}"]`).click(); await tick(); }
    assert.ok(pages() <= before, "fewer sections, no more pages");
    R.querySelector('[data-jnper="custom"]').click(); await tick();
    assert.ok(R.getElementById("jnfrom") && R.getElementById("jnto"), "custom dates");
    R.getElementById("jnfrom").value = "2026-02-01"; R.getElementById("jnfrom").dispatchEvent(new h.w.Event("change"));
    await tick(); R.getElementById("jnto").value = "2026-03-31"; R.getElementById("jnto").dispatchEvent(new h.w.Event("change")); await tick();
    const p = JSON.parse(h.w.localStorage.getItem("fishroom/pref.journal"));
    eq([p.period, p.from, p.to], ["custom", "2026-02-01", "2026-03-31"]);
    assert.ok(R.querySelector(".jnprev svg").textContent.includes("February 1 – March 31, 2026"), "the period on page 1");
    R.getElementById("jnkept").value = `  <b>Sam</b>  `; R.getElementById("jnkept").dispatchEvent(new h.w.Event("change")); await tick();
    assert.strictEqual(JSON.parse(h.w.localStorage.getItem("fishroom/pref.journal")).keptBy, "<b>Sam</b>", "kept as typed, trimmed");
    assert.ok(R.querySelector(".jnprev svg").textContent.includes("Kept By <b>Sam</b>") && !R.querySelector(".jnprev svg b"), "Kept By as text, not HTML");
    // a fresh card remembers
    const h2 = await boot(); h2.w.localStorage.setItem("fishroom/pref.journal", h.w.localStorage.getItem("fishroom/pref.journal")); await h2.open();
    assert.strictEqual(h2.R.querySelector('[data-jnper="custom"]').getAttribute("aria-pressed"), "true");
    // the Tank picker: All Tanks
    h2.R.getElementById("jntank").value = "all"; h2.R.getElementById("jntank").dispatchEvent(new h2.w.Event("change")); await tick();
    assert.ok(/^All Tanks · /.test(sq(h2.R.querySelector(".msub").textContent)));
  }
  // 3. Money's 📖 Tank Journal: every tank; ✕ goes back to Money
  {
    const h = await boot(), R = h.R;
    R.getElementById("moneyopen").click(); await tick();
    const b = R.getElementById("moneyjournal"); assert.ok(b && sq(b.textContent) === "📖 Tank Journal");
    b.click(); await tick();
    assert.ok(/^All Tanks · \d+ Pages/.test(sq(R.querySelector(".msub").textContent)));
    assert.strictEqual(h.F._jnTanks("all").length, 2, "archived left out");
    R.getElementById("close").click(); await tick();
    assert.ok(R.getElementById("moneyjournal"), "✕ goes back to Money");
  }
  // 4. user text escaped in the popup (tank name, livestock, notes)
  {
    const h = await boot(), R = h.R;
    R.querySelector('[data-open="u-x"]').click(); await tick(); R.getElementById("jnbtn").click(); await tick();
    // (an attribute's escaped "<" reads back as "<" in innerHTML, so look for elements the text would have made)
    assert.ok(![...R.querySelectorAll(".jnmodal b, .jnmodal i, .jnmodal script")].some((e) => /Bad|Blue|alert/.test(e.textContent)), "nothing raw");
    assert.ok(R.querySelector(".msub").textContent.startsWith(`<b>Bad</b> & "Co"`));
    for (let i = 0; i < 6 && R.getElementById("jnnext") && !R.getElementById("jnnext").disabled; i++) { R.getElementById("jnnext").click(); await tick(); assert.ok(!R.querySelector(".jnprev svg i, .jnprev svg b, .jnprev svg script")); }
  }
  // 5. a browser: Open Print View (the PDF in a new tab; a blocked pop-up downloads it), Download PDF
  {
    const h = await boot(), R = h.R; await h.open();
    R.getElementById("jnprint").click(); await tick(80);
    assert.strictEqual(h.opened.length, 1); assert.ok(/^✅ Opened Tank Journal: The Jungle \(\d+ Pages\): Print From There$/.test(h.last()), h.last());
    h.blockPopup = true; R.getElementById("jnprint").click(); await tick(80);
    assert.strictEqual(h.last(), "✅ Pop-Up Blocked, So It Downloaded: siphon-journal-the-jungle-2026-so-far.pdf");
    R.getElementById("jndl").click(); await tick(80);
    assert.strictEqual(h.last(), "✅ Downloaded siphon-journal-the-jungle-2026-so-far.pdf"); eq(h.clicks, ["siphon-journal-the-jungle-2026-so-far.pdf", "siphon-journal-the-jungle-2026-so-far.pdf"]);
  }
  // 6. the app: Share PDF / Save PDF through window.ARC.sharePdf (a real PDF in base64); cancel, failure
  {
    const h = await boot({ gate: true, pro: true, app: true }), R = h.R; await h.open();
    assert.ok(R.getElementById("jngo") && R.getElementById("jnsave") && !R.getElementById("jnprint"));
    R.getElementById("jngo").click(); await tick(80);
    assert.strictEqual(h.last(), "✅ Shared Tank Journal: The Jungle");
    const o = h.shared[0]; assert.strictEqual(o.mode, "share"); assert.strictEqual(o.name, "siphon-journal-the-jungle-2026-so-far.pdf");
    const bytes = Buffer.from(o.base64, "base64").toString("latin1"); assert.ok(bytes.startsWith("%PDF-1.4") && bytes.trimEnd().endsWith("%%EOF"), "a real PDF");
    R.getElementById("jnsave").click(); await tick(80);
    assert.strictEqual(h.last(), "✅ Saved To Downloads (Siphon/siphon-journal-the-jungle-2026-so-far.pdf)");
    h.shareCancel = true; R.getElementById("jngo").click(); await tick(80); assert.strictEqual(h.last(), "Not Shared");
    h.shareCancel = false; h.shareFail = true; R.getElementById("jngo").click(); await tick(80); assert.strictEqual(h.last(), "⚠️ Couldn't Share The PDF: No space left on device");
    assert.ok(!R.getElementById("jngo").disabled, "buttons back after a failure");
  }
  // 7. Siphon Free: no popup; the Pro sheet event carries a preview of page 1 (an SVG data: URL) and the title
  {
    const h = await boot({ gate: true, pro: false, app: true }), R = h.R;
    R.querySelector('[data-open="u-j"]').click(); await tick(); R.getElementById("jnbtn").click(); await tick(80);
    assert.ok(!R.querySelector(".jnmodal"), "no popup on Free");
    assert.strictEqual(h.pro.length, 1); assert.strictEqual(h.pro[0].why, "journal"); assert.strictEqual(h.pro[0].title, "Tank Journal: The Jungle");
    assert.ok(/^data:image\/svg\+xml;charset=utf-8,/.test(h.pro[0].preview));
    const svg = decodeURIComponent(h.pro[0].preview.split(",").slice(1).join(","));
    assert.ok(svg.includes("The Jungle") && svg.includes('viewBox="0 0 612 792"'), "page 1");
    assert.strictEqual(h.shared.length, 0, "nothing made to share");
  }
  // 8. the app's Pro sheet shows that preview blurred (app.js / index.html)
  {
    const idx = read("app/www/index.html"), app = read("app/www/app.js");
    assert.ok(/id="proshot" class="hidden"/.test(idx) && /#proshot img \{[^}]*filter: blur\(/.test(idx) && (idx.match(/id="proshot"/g) || []).length === 1 && (idx.match(/id="propreview"/g) || []).length === 1, "a blurred preview box in the Pro sheet");
    assert.ok(/id="jnopen">📖 Make A Tank Journal</.test(idx), "Phone Data's Tank Journal button");
    assert.ok(/d\.why === "journal" && typeof d\.preview === "string" && \/\^data:image\\\/svg\\\+xml;charset=utf-8,\//.test(app), "only an SVG data: URL is shown");
    assert.ok(/window\.ARC\.sharePdf = async/.test(app) && /mime: "application\/pdf"/.test(app));
    assert.ok(/<script src="card\/journal\.js"><\/script>\n(<script src="card\/applayout\.js"><\/script>\n)?(<script src="card\/phototimeline\.js"><\/script>\n)?<script src="card\/animal-room-cards\.js">/.test(idx), "the app loads the engine before the card");
    assert.ok(read("app/scripts/copy-card.js").includes('"journal.js"'));
  }
  console.log("test411 ok");
  process.exit(0); // (the card keeps a blob URL 2 minutes before letting it go)
})().catch((e) => { console.error(e); process.exit(1); });
