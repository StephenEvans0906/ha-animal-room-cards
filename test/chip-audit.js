// Chip audit (run from test523 at font scale 1.3 and test522 at 2.0): every chip group in the app at 360 wide, with the
// phone's text made bigger (Android's font scale; here text-size-adjust, as the WebView's text zoom). A chip sizes to its
// text: none spills out of its box or is cut short with "…", no two chips of a group overlap, and no chip is cut off by
// its row (a row that can't fit wraps). Only the Tanks filters, the Log sheet's tank picker and a tank page's quick
// buttons scroll sideways on purpose; any other row that scrolls sideways is reported.
// The screens: Tanks, Today, the Log sheet (one tank, the water change percents, Several Tanks), Sort Tanks, a tank page's
// tabs, Edit Tank (every section open: Light For Plants, Fasting Days, water presets, Other Notes), Add A Tank, Money
// (Breakdown and Transactions), Share Tank, Will It Fit?, Calculators, Set Up My First Tank and More.
// CHIP_SHOTS=<folder> keeps a picture of each screen.
const CHIPS = "button, [role=tab], label.day, .chip, .tchip";

// the phone's text k times bigger: text-size-adjust in Chromium (a mobile page) is what the WebView's text zoom does
// (Android's font scale), as test495 / test496 use it; then Money's fitted rows measure again, as they do on a phone
async function scaleText(page, k) {
  await page.evaluate((k) => {
    let st = document.getElementById("chipaudit-zoom");
    if (!st) { st = document.createElement("style"); st.id = "chipaudit-zoom"; document.head.appendChild(st); }
    st.textContent = `html{-webkit-text-size-adjust:${k * 100}%;text-size-adjust:${k * 100}%}`;
    const c = document.querySelector("fish-room-card"); if (c && c._moneyFit) c._moneyFit();
  }, k);
  await page.waitForTimeout(120);
}

// what's wrong with the chips on screen now; `where` names the screen
async function check(page, where, k = 1) {
  return page.evaluate(({ where, CHIPS, k }) => {
    const roots = [document, document.querySelector("fish-room-card")?.shadowRoot].filter(Boolean);
    const vis = (e) => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; const cs = getComputedStyle(e); return cs.visibility !== "hidden" && cs.display !== "none" && !e.closest(".hidden,[hidden]"); };
    // the open sheet or popup is what shows: chips behind it don't count
    const top = (() => { for (const r of roots) { const m = [...r.querySelectorAll(".overlay .modal, .sheet:not(.hidden), #prosheet:not(.hidden)")].filter(vis); if (m.length) return m[m.length - 1]; } return null; })();
    const chips = roots.flatMap((r) => [...r.querySelectorAll(CHIPS)]).filter((e) => vis(e) && (!top || top.contains(e)) && (e.textContent || "").trim());
    const label = (e) => (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    // rows that scroll sideways on purpose: the Tanks filters, a tank page's quick buttons and tabs; any other row wraps
    const SIDE = ".filters, .quick, .tptabs, .hscroll, .lsheet .tanks, .tanks";
    const scrolls = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { if (p.scrollWidth > p.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(p).overflowX)) { if (p.matches(SIDE)) return true; if (globalThis.__sideLog) globalThis.__sideLog.add(p.className); return false; } } return false; };
    globalThis.__sideLog = new Set();
    const out = [];
    for (const e of chips) {
      const cs = getComputedStyle(e);
      // spills: wider content than its box, and the text itself past the box's inner edge (padding included)
      const rg = document.createRange(); rg.selectNodeContents(e); const tr = rg.getBoundingClientRect(), br = e.getBoundingClientRect();
      const inL = br.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) * 0.5, inR = br.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight) * 0.5;
      if (e.scrollWidth > e.clientWidth + 1 && (tr.left < inL - 1 || tr.right > inR + 1) && cs.textOverflow !== "ellipsis" && !/auto|scroll/.test(cs.overflowX)) out.push(`${where}: "${label(e)}" text spills out (${e.scrollWidth} > ${e.clientWidth})`);
      // a chip or tab never cuts its words short with "…"
      if (e.matches("[role=tab], .segb, .mchip, .fc, .day, .chip, .tchip") && [e, ...e.querySelectorAll("*")].some((x) => getComputedStyle(x).textOverflow === "ellipsis" && x.scrollWidth > x.clientWidth + 1)) out.push(`${where}: "${label(e)}" cut short with …`);
      const p = e.parentElement, pr = p.getBoundingClientRect(), r = e.getBoundingClientRect();
      if (!scrolls(e) && r.right > Math.min(pr.right, innerWidth) + 1.5 && getComputedStyle(p).overflowX !== "visible") out.push(`${where}: "${label(e)}" cut off by its row`);
      if (!scrolls(e) && r.right > innerWidth + 1.5) out.push(`${where}: "${label(e)}" runs off the screen`);
    }
    // two chips of a group (same parent) overlapping
    const byParent = new Map(); chips.forEach((e) => { const k = e.parentElement; if (!byParent.has(k)) byParent.set(k, []); byParent.get(k).push(e); });
    for (const list of byParent.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i].getBoundingClientRect(), c = list[j].getBoundingClientRect();
      if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) out.push(`${where}: "${label(list[i])}" overlaps "${label(list[j])}"`);
    }
    // Edit Tank's repeating rows (livestock, equipment, doses, water values): the inputs and selects on one line share their
    // top and bottom (within 1px), nothing (✕ included) sits past the card's edge, and (up to 1.3×) no value or placeholder
    // is cut off in its box
    const cv = document.createElement("canvas").getContext("2d");
    for (const row of [...(top || document).querySelectorAll(".erow:not(.rhead)")].filter(vis)) {
      const ctl = [...row.querySelectorAll("input:not([type=hidden]):not([type=checkbox]), select")].filter(vis), card = row.closest(".esect, .esec, .modal");
      const nm = (e) => e.getAttribute("aria-label") || e.className;
      const lines = [];
      for (const e of ctl.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)) {
        const r = e.getBoundingClientRect(), ln = lines.find((l) => Math.min(l.r.bottom, r.bottom) - Math.max(l.r.top, r.top) > Math.min(l.r.height, r.height) / 2);
        if (ln) ln.items.push(e); else lines.push({ r, items: [e] });
      }
      for (const l of lines) for (const e of l.items.slice(1)) { const a = l.items[0].getBoundingClientRect(), b = e.getBoundingClientRect();
        if (Math.abs(a.top - b.top) > 1 || Math.abs(a.bottom - b.bottom) > 1) out.push(`${where}: "${nm(l.items[0])}" and "${nm(e)}" don't line up (${a.top.toFixed(0)}-${a.bottom.toFixed(0)} vs ${b.top.toFixed(0)}-${b.bottom.toFixed(0)})`); }
      if (card) { const c = card.getBoundingClientRect(); for (const e of [...ctl, ...row.querySelectorAll(".rx")].filter(vis)) { const r = e.getBoundingClientRect(); if (r.right > c.right + 1 || r.left < c.left - 1) out.push(`${where}: "${nm(e)}" sticks out of its card (${row.dataset.row}: ${r.left.toFixed(0)}-${r.right.toFixed(0)} vs ${card.className} ${c.left.toFixed(0)}-${c.right.toFixed(0)})`); } }
      if (k <= 1.3) for (const e of ctl) {
        const cs = getComputedStyle(e), txt = e.tagName === "SELECT" ? (e.options[e.selectedIndex] || {}).text || "" : e.value || e.placeholder || ""; if (!txt || e.type === "date") continue;
        cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const room = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (e.tagName === "SELECT" && cs.appearance !== "none" ? 20 : 0);
        if (cv.measureText(txt).width > room + 1) out.push(`${where}: "${txt}" is cut off in "${nm(e)}" (${cv.measureText(txt).width.toFixed(0)} > ${room.toFixed(0)})`);
      }
    }
    if (globalThis.__sideLog.size) out.push(...[...globalThis.__sideLog].map((c) => `${where}: a row scrolls sideways (${c})`));
    return out;
  }, { where, CHIPS, k });
}

// walks the screens; returns every problem found at font scale k
async function audit(S, browser, url, k) {
  const h = await S.openApp({ newContext: (o) => browser.newContext({ ...o, viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 }) }, url, { photos: false });
  const p = h.page, out = [];
  const C = (sel) => p.evaluate((sel) => { const R = document.querySelector("fish-room-card").shadowRoot, e = R.querySelector(sel) || document.querySelector(sel); if (!e) throw new Error("no " + sel); e.click(); }, sel);
  const has = (sel) => p.evaluate((sel) => !!(document.querySelector("fish-room-card").shadowRoot.querySelector(sel) || document.querySelector(sel)), sel);
  const esc = async () => { for (let i = 0; i < 4; i++) { await p.keyboard.press("Escape"); await h.wait(120); } };
  // checks the screen top to bottom: scrolls the popup (or the page) a screen at a time
  const look = async (where) => {
    await scaleText(p, k);
    const boxes = await p.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; const m = [...R.querySelectorAll(".overlay")].pop(); return m ? 1 : 0; });
    for (let y = 0, n = 0; n < 12; n++) {
      out.push(...await check(p, where, k));
      const more = await p.evaluate((boxes) => {
        const R = document.querySelector("fish-room-card").shadowRoot;
        const box = (boxes && [...R.querySelectorAll(".overlay")].pop()) || document.scrollingElement;
        const t = box.scrollTop; box.scrollTop = t + innerHeight * 0.8; return box.scrollTop > t + 1;
      }, boxes);
      if (!more) break; await h.wait(60); y++;
    }
  };
  const shots = process.env.CHIP_SHOTS; // (a folder: one picture per screen, as it first shows, for a person to look at)
  const step = async (where, fn) => { try { await fn(); await h.wait(350); if (shots) { await scaleText(p, k); await p.screenshot({ path: `${shots}/${k}-${where.replace(/[^\w]+/g, "-")}.png` }); } await look(where); } catch (e) { out.push(`${where}: could not open (${e.message.split("\n")[0]})`); } };
  const openTank = async () => { await C("#nav_tanks"); await h.wait(250); await C("[data-open]"); await h.wait(450); };
  const tab = async (t) => { await C(`#tt-${t}`); await h.wait(300); };
  try {
    await step("Tanks", async () => { await C("#nav_tanks"); });
    await step("Today", async () => { await C("#nav_today"); });
    await step("Log Sheet", async () => { await C("#nav_tanks"); await h.wait(250); await C("#appfab"); });
    await step("Log Sheet: Water Change", async () => { await C("[data-logtank]"); await h.wait(200); await C('[data-logkind="wc"]'); });
    await esc();
    await step("Log Sheet: Several Tanks", async () => { await C("#appfab"); await h.wait(250); await C("#logmulti"); await h.wait(150); await C("#logall"); });
    await esc();
    await step("Sort Tanks", async () => { await C("#appmenu"); await h.wait(200); await C("#sortopen"); });
    await esc();
    for (const t of ["overview", "water", "livestock", "log"]) await step(`Tank Page: ${t}`, async () => { if (!(await has("#tt-" + t))) await openTank(); await tab(t); });
    await step("Edit Tank", async () => { await C("#editbtn"); await h.wait(400); await p.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; R.querySelectorAll("#ov details").forEach((d) => { d.open = true; });
      R.querySelector('[data-addrow="dose"]')?.click(); const row = [...R.querySelectorAll('#rows_dose .erow')].pop(); // (a dose row, as Stephen has: Product / Amount / Unit / Every)
      if (!row) throw new Error("no dose row"); { row.querySelector(".r-name").value = "Easy Green"; row.querySelector(".r-amt").value = "5"; const u = row.querySelector(".r-unit"); if (u && u.options.length > 1) u.selectedIndex = 1; row.querySelector(".r-every").value = "7"; } }); });
    await esc(); await p.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.open = null; c._state.editing = null; c._render(); });
    await step("Add A Tank", async () => { await C("#nav_tanks"); await h.wait(200); await C("#addtankbtn"); await h.wait(400); await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelectorAll("#ov details").forEach((d) => { d.open = true; })); });
    await esc(); await p.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.open = null; c._state.editing = null; c._state.adding = false; c._render(); });
    await step("Money", async () => { await C("#nav_money"); });
    await step("Money: Transactions", async () => { await C(".mviews .mtab:last-child"); });
    await step("Share Tank", async () => { await openTank(); await C("#sharebtn"); await h.wait(800); });
    await esc();
    await step("Will It Fit?", async () => { await openTank(); await tab("livestock"); await C("#fitbtn"); await h.wait(300); await p.evaluate(() => { const q = document.querySelector("fish-room-card").shadowRoot.getElementById("fitq"); q.value = "Neon"; q.dispatchEvent(new Event("input")); }); await h.wait(200); await C("[data-fitsp]"); });
    await esc();
    await step("Calculators", async () => { await p.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.open = null; c._render(); c._calcOpen(null, null); }); });
    await esc();
    // Set Up My First Tank: what lives in it, its size, its water changes (a step at a time)
    await step("First Tank: What Lives In It", async () => { await p.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.modal = null; c._state.open = null; c._render(); c._onbGuideOpen(); }); await h.wait(300); for (let i = 0; i < 3 && !(await has("[data-gdkind]")); i++) { await C("#gdnext"); await h.wait(250); } });
    await step("First Tank: Size And Water Changes", async () => { await C("[data-gdkind]"); await h.wait(200); for (let i = 0; i < 3 && !(await has("[data-gdvol]")); i++) { await C("#gdnext"); await h.wait(250); } });
    await esc();
    await step("More", async () => { await p.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.modal = null; c._state.open = null; c._render(); }); await C("#nav_more"); });
    for (const g of ["backup", "help", "about"]) await step(`More: ${g}`, async () => { await C(`[data-more="${g}"]`); await h.wait(250); }), await p.evaluate(() => document.getElementById("moreback")?.click());
  } finally { await h.ctx.close(); }
  return [...new Set(out)];
}

module.exports = { audit, scaleText, check };
