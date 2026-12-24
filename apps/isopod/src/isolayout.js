// Isopod app layout: what the Isopod Grove card draws when the app passes `layout: "app"` (the dashboard never does, so
// its page is drawn exactly as before). Bottom tabs (Colonies, Today, Log, Money, More), a top app bar with the page's own
// buttons, a floating Log button on Colonies, and the card's own popups shown as bottom sheets. Every save still goes
// through the card's forms and scripts (cards/isopod-room-card.js and IsopodLogic), so nothing here has rules of its own.
// The app shell (isoapp.js) gives `window.IsoApp` for the More page's phone actions (backup, restore, Pro, feedback).
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOAPP) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I_LOG = "todo.isopod_log";
  const TABS = [["colonies", "Colonies", "🪲"], ["today", "Today", "📅"], ["log", "Log", "📝"], ["money", "Money", "💰"], ["more", "More", "☰"]];
  const SCHED_WORD = { protein: ["🍤", "Protein"], calcium: ["🦴", "Calcium"], topup: ["🍂", "Litter / Substrate Top-Up"] };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;
  const app = () => W.IsoApp || null;

  const css = `
:host { display: block; }
.iso-app { min-height: 100vh; min-height: 100dvh; box-sizing: border-box; padding: calc(var(--it, 0px) + 60px) calc(12px + var(--ir, 0px)) calc(var(--ib, 0px) + 88px) calc(12px + var(--il, 0px)); background: radial-gradient(ellipse at top left, #2f4029 0%, var(--w-bg1) 60%), var(--w-bg1); color: var(--w-ink); }
.iso-wrap { max-width: 760px; margin: 0 auto; padding-top: 10px; }
.iso-bar { position: fixed; top: 0; left: 0; right: 0; z-index: 20; display: flex; align-items: center; gap: 6px; padding: calc(var(--it, 0px) + 6px) calc(10px + var(--ir, 0px)) 6px calc(16px + var(--il, 0px)); background: rgba(20,27,21,.94); border-bottom: 1px solid #36452f; backdrop-filter: blur(6px); }
.iso-bar h1 { flex: 1; min-width: 0; margin: 0; line-height: 48px; font-family: "Cormorant Garamond", Georgia, serif; font-size: 1.45em; font-weight: 600; color: var(--w-gold); letter-spacing: .02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.iso-bar .ib { min-width: 48px; min-height: 48px; padding: 0 12px; border-radius: 24px; border: 1px solid #4b5f40; background: rgba(63,90,58,.28); color: var(--w-parch); font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
.iso-bar .ib:disabled { opacity: .55; }
.iso-sum { font-family: Georgia, serif; font-style: italic; color: var(--w-parch); font-size: 1.08em; margin: 6px 2px 12px; overflow-wrap: anywhere; }
.iso-app .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
@media (min-width: 600px) { .iso-app .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 900px) { .iso-app .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.iso-app .tile { min-height: 120px; min-width: 0; overflow-wrap: anywhere; }
.iso-app .tname { overflow-wrap: anywhere; }
.iso-nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; display: flex; justify-content: center; background: rgba(20,27,21,.97); border-top: 1px solid #36452f; padding: 4px calc(4px + var(--ir, 0px)) calc(var(--ib, 0px) + 4px) calc(4px + var(--il, 0px)); }
.iso-nav .in { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); width: 100%; max-width: 760px; }
.iso-nav button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; min-height: 60px; min-width: 0; padding: 4px 2px; border: 0; border-radius: 14px; background: transparent; color: var(--w-soft); font: inherit; font-size: .78em; cursor: pointer; }
.iso-nav button .ic { font-size: 1.45em; line-height: 1.1; filter: saturate(.8); }
.iso-nav button .tl { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.iso-nav button[aria-current=page] { color: var(--w-gold); background: rgba(201,164,92,.12); font-weight: 700; }
.iso-fab { position: fixed; z-index: 21; right: calc(16px + var(--ir, 0px)); bottom: calc(var(--ib, 0px) + 84px + var(--toastlift, 0px)); min-height: 56px; padding: 0 22px; border-radius: 28px; border: 1px solid var(--w-gold); background: var(--w-moss); color: var(--w-parch); font: inherit; font-weight: 700; font-size: 1.05em; box-shadow: 0 6px 18px rgba(0,0,0,.5); cursor: pointer; }
.iso-card { background: linear-gradient(160deg, #2b3826, #202a1e); border: 1px solid #4b5f40; border-radius: 16px; padding: 12px 14px; margin: 0 0 12px; }
.iso-card h2 { margin: 0 0 6px; font-family: Georgia, serif; color: var(--w-gold); font-size: 1.1em; font-weight: 600; }
.iso-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid #36452f; min-height: 48px; }
.iso-row:first-of-type { border-top: 0; }
.iso-row .nm { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.iso-row .nm small, .iso-row .nmb small { display: block; color: var(--w-soft); font-size: .88em; }
.iso-row .go, .iso-btn { min-height: 48px; padding: 0 14px; border-radius: 12px; border: 1px solid #5c6e4e; background: rgba(63,90,58,.35); color: var(--w-parch); font: inherit; font-weight: 600; cursor: pointer; flex: 0 0 auto; }
.iso-row button.nmb { flex: 1 1 auto; min-width: 0; text-align: left; background: none; border: 0; color: inherit; font: inherit; padding: 0; cursor: pointer; min-height: 44px; }
.iso-btns { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-top: 8px; }
.iso-btn.wide { width: 100%; }
.iso-empty { text-align: center; padding: 28px 14px; }
.iso-empty .big { font-size: 2.6em; font-style: normal; }
.iso-empty h2 { font-family: Georgia, serif; color: var(--w-gold); margin: 8px 0 4px; font-weight: 600; }
.iso-empty p { color: var(--w-soft); margin: 0 auto 14px; max-width: 34ch; }
.iso-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.iso-chips button { min-height: 48px; padding: 0 16px; border-radius: 24px; border: 1px solid #4b5f40; background: #2e3b29; color: var(--w-parch); font: inherit; cursor: pointer; max-width: 100%; overflow-wrap: anywhere; text-align: left; }
.iso-more button.iso-row { width: 100%; background: none; border: 0; border-top: 1px solid #36452f; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.iso-more button.iso-row:first-of-type { border-top: 0; }
.iso-more .chev { color: var(--w-soft); }
.iso-ver { text-align: center; color: var(--w-soft); font-size: .85em; margin: 16px 0 4px; min-height: 44px; display: flex; align-items: center; justify-content: center; user-select: none; }
.iso-pro { border-color: var(--w-gold); }
/* the card's popups are bottom sheets on the phone, clear of the notch and the gesture bar */
.overlay { align-items: flex-end; padding: calc(var(--it, 0px) + 12px) 0 0; bottom: var(--arc-overlay-bottom, 0px); z-index: 30; box-sizing: border-box; }
.modal, .modal.small { max-width: 760px; width: 100%; box-sizing: border-box; border-radius: 22px 22px 0 0; border-bottom: 0; transition: margin-bottom .15s; padding: 10px 16px calc(var(--ib, 0px) + 24px); margin-top: auto; min-width: 0; }
.modal::before { content: ""; display: block; width: 40px; height: 4px; border-radius: 2px; background: #5c6e4e; margin: 0 auto 8px; }
.modal input, .modal select, .modal textarea { min-height: 48px; font-size: 16px; max-width: 100%; box-sizing: border-box; }
.modal button.primary { min-height: 48px; }
.modal .x { min-width: 48px; min-height: 48px; }
.iso-sheet .modal { padding-top: 10px; }
`;

  const st = (card) => card._state;
  const tab = (card) => (TABS.some((t) => t[0] === st(card).tab) ? st(card).tab : "colonies");

  function bar(card, title, btns) {
    return `<div class="iso-bar"><h1 role="heading" aria-level="1">${esc(title)}</h1>${btns}</div>`;
  }
  function nav(card) {
    const t = tab(card);
    return `<nav class="iso-nav" aria-label="Pages"><div class="in">${TABS.map(([k, n, i]) => `<button data-tab="${k}" ${k === t ? 'aria-current="page"' : ""} aria-label="${n}"><span class="ic" aria-hidden="true">${i}</span><span class="tl">${n}</span></button>`).join("")}</div></nav>`;
  }
  const emptyHtml = (icon, title, text, btn = "") => `<div class="iso-card iso-empty"><div class="big" aria-hidden="true">${icon}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${btn}</div>`;

  function colonies(card, c) {
    const s = st(card);
    let body;
    if (!c.live.length) {
      body = emptyHtml("🪲", c.archived.length ? "No Active Colonies" : "Start Your Grove", c.archived.length ? "Every colony is archived. Add a species or open an archived one below." : "Add your first species to keep its count, care schedule, splits and sales in one place. Everything stays on this phone.",
        `<div class="iso-btns"><button class="iso-btn" id="addbtn">🌱 Add Species</button>${c.live.length || c.archived.length || !app() ? "" : `<button class="iso-btn" data-app="samples">🧪 Try Sample Colonies</button>`}</div>`);
    } else body = `<div class="iso-sum">${esc(c.summary)}</div><div class="grid">${c.tiles}</div>`;
    return bar(card, "Colonies", `<button class="ib" id="searchbtn" aria-label="Search">🔍</button>${c.live.length ? `<button class="ib" id="addbtn" aria-label="Add Species">🌱 Add</button>` : ""}`)
      + `<div class="iso-wrap">${body}${card._archivedHtml(c.archived.map((x) => ({ key: x.summary, name: x.summary })))}</div>`
      + (c.live.length && !s.open && !s.modal ? `<button class="iso-fab" id="isofab" aria-label="Log Something">📝 Log</button>` : "");
  }

  function today(card, c) {
    const mist = c.live.filter((b) => (card._mistDue ? card._mistDue(b) : b.status !== "completed"));
    const due = c.sched || {};
    const cards = [];
    if (mist.length) cards.push(`<div class="iso-card"><h2>💧 Mist + Feed (${mist.length})</h2>${mist.map((b) => `<div class="iso-row"><button class="nmb" data-open="${esc(b.summary)}">${esc(b.summary)}</button><button class="go" data-tend="${esc(b.summary)}" aria-label="Misted + Fed: ${esc(b.summary)}">💧 Done</button></div>`).join("")}</div>`);
    for (const k of ["protein", "calcium", "topup"]) {
      const names = due[k] || [];
      if (!names.length) continue;
      const [ic, word] = SCHED_WORD[k], ev = k === "topup" ? "Litter / Substrate Top-Up" : word;
      cards.push(`<div class="iso-card"><h2>${ic} ${esc(word)} (${names.length})</h2>${names.map((n) => `<div class="iso-row"><button class="nmb" data-open="${esc(n)}">${esc(n)}</button><button class="go" data-qlog="${esc(ev)}" data-bin="${esc(n)}" aria-label="${esc(word)}: ${esc(n)}">${ic} Done</button></div>`).join("")}</div>`);
    }
    const probs = c.live.filter((b) => String(b._d.problem || "").trim());
    if (probs.length) cards.push(`<div class="iso-card"><h2>⚠️ Problems (${probs.length})</h2>${probs.map((b) => `<div class="iso-row"><button class="nmb" data-open="${esc(b.summary)}">${esc(b.summary)}<small>${esc(b._d.problem)}</small></button><button class="go" data-qlog="Problem Cleared" data-bin="${esc(b.summary)}">✅ Cleared</button></div>`).join("")}</div>`);
    const orders = card._openOrders ? card._openOrders() : [];
    if (orders.length) cards.push(`<div class="iso-card"><h2>📦 On Order (${orders.length})</h2>${orders.map((o) => { const d = (o.item && o.item._d) || o._d || {}; const to = d.species || o.species || ""; return `<div class="iso-row"><span class="nm">${esc(d.what || to || "Order")}<small>${esc([to, d.date ? (ARC.prettyShort ? ARC.prettyShort(d.date) : d.date) : ""].filter(Boolean).join(" · "))}</small></span>${to ? `<button class="go" data-open="${esc(to)}">Open</button>` : ""}</div>`; }).join("")}</div>`);
    const sup = card._supplies ? card._supplies().filter((x) => card._supLow(x) || card._supExp(x)) : [];
    if (sup.length) cards.push(`<div class="iso-card"><h2>🧺 Supplies (${sup.length})</h2>${sup.map((x) => `<div class="iso-row"><span class="nm">${esc(x.summary)}<small>${card._supLow(x) ? "Running Low" : "Expiring Soon"}</small></span><button class="go" data-supedit="${esc(x.uid)}">Edit</button></div>`).join("")}</div>`);
    let next = [];
    try { next = card.dueSchedule(8).slice(1).filter((d) => d.named.length); } catch (e) { next = []; }
    const nextHtml = next.length ? `<div class="iso-card"><h2>🗓️ Coming Up</h2>${next.slice(0, 7).map((d) => `<div class="iso-row"><span class="nm"><b>${esc(ARC.prettyShort ? ARC.prettyShort(d.date) : d.date)}</b><small>${esc(d.named.join(" · "))}</small></span></div>`).join("")}</div>` : "";
    const body = !c.live.length
      ? emptyHtml("📅", "Nothing Due Yet", "Once you add a colony, what needs misting, feeding and topping up shows here each day.", `<div class="iso-btns"><button class="iso-btn" data-tab="colonies">🪲 Go To Colonies</button></div>`)
      : (cards.length ? cards.join("") : emptyHtml("🌿", "All Caught Up", "Every colony is tended. Nice work.")) + nextHtml;
    return bar(card, "Today", c.live.length ? `<button class="ib" id="tendall" ${st(card).tendingAll || !mist.length ? "disabled" : ""}>💧 Tend All</button>` : "")
      + `<div class="iso-wrap">${body}</div>`;
  }

  function logPage(card, c) {
    const s = st(card);
    const all = c.parsed.filter((p) => p.kind !== "week" && p.kind !== "week-legacy")
      .sort((x, y) => (y.sortKey || 0) - (x.sortKey || 0) || y.item._idx - x.item._idx);
    const n = Math.max(30, +s.isoLogN || 30);
    const list = all.slice(0, n).map((p) => p.item);
    const body = all.length
      ? `<div class="iso-card">${card._logList(I_LOG, list, [])}${all.length > n ? `<button class="iso-btn wide" id="isologmore">Show More (${all.length - n} Older)</button>` : ""}</div>`
      : emptyHtml("📝", "Nothing Logged Yet", "Misting, feeding, counts, splits, sales and problems you log show here, newest first.", c.live.length ? `<div class="iso-btns"><button class="iso-btn" id="isofab2">📝 Log Something</button></div>` : "");
    return bar(card, "Log", `<button class="ib" id="searchbtn" aria-label="Search">🔍</button>${c.live.length ? `<button class="ib" id="isofab3" aria-label="Log Something">➕</button>` : ""}`) + `<div class="iso-wrap">${body}</div>`;
  }

  function money(card, c) {
    const m = c.money || { sales: [], spends: [] };
    const has = m.sales.length || m.spends.length;
    const recent = [...m.sales.map((e) => ({ ...e, _in: true })), ...m.spends].sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 8);
    const fm = ARC.fmtMoney || ((v) => `$${(+v || 0).toFixed(2)}`);
    const body = `${card._moneyTileHtml({ sales: m.sales, spends: m.spends, slim: false })}
      <div class="iso-btns" style="margin:12px 0"><button class="iso-btn" id="buyopen">🧾 Purchase</button><button class="iso-btn" id="saleopen">💵 Sale / Trade</button></div>
      ${has ? `<div class="iso-card"><h2>Latest</h2>${recent.map((e) => `<div class="iso-row"><span class="nm">${esc(e.what || (e.noTank ? "General" : e.entity) || "Entry")}<small>${esc([e.date ? (ARC.prettyShort ? ARC.prettyShort(e.date) : e.date) : "", e.what && !e.noTank ? e.entity : "", e.buyer || e.seller || "", e.isTrade ? "Trade" : ""].filter(Boolean).join(" · "))}</small></span><b class="${e._in ? "pos" : "neg"}">${e.isTrade && !(+e.price) ? "" : e._in ? "+" : "−"}${esc(e.isTrade && !(+e.price) ? "Trade" : fm(+e.price || 0))}</b></div>`).join("")}<button class="iso-btn wide" id="moneyopen2">See All Money ›</button></div>`
        : emptyHtml("💰", "No Money Yet", "Log what you buy (cultures, supplies, food) and what you sell or trade, and the totals for the month and year show here.")}`;
    return bar(card, "Money", "") + `<div class="iso-wrap">${body}</div>`;
  }

  function more(card, c) {
    const A = app(), info = (A && A.info && A.info()) || {};
    const row = (attrs, icon, title, sub = "") => `<button class="iso-row" ${attrs}><span aria-hidden="true">${icon}</span><span class="nm">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</span><span class="chev" aria-hidden="true">›</span></button>`;
    const sup = card._supplyState ? card._supplyState() : { n: 0 };
    const pro = info.pro ? "" : `<div class="iso-card iso-more iso-pro">${row('data-app="pro"', "⭐", info.proName || "Pro", info.limitText || "")}</div>`;
    return bar(card, "More", "") + `<div class="iso-wrap">
      ${pro}
      <div class="iso-card"><h2>🧺 Supplies</h2>${sup.n ? card._suppliesHtml() : `<div class="muted">Keep leaf litter, substrate, moss, calcium and food here, with a low mark.</div>`}${sup.n ? "" : `<div class="iso-btns"><button class="iso-btn" id="supadd">➕ Add Supply</button></div>`}</div>
      ${A ? `<div class="iso-card iso-more">${row('data-app="reminders"', "🔔", "Daily Reminder", info.reminders || "")}</div>` : ""}
      <div class="iso-card iso-more"><h2>Your Data</h2>
        ${row('id="exportopen"', "⬇️", "Export", "CSV of colonies, log and money, or a full backup")}
        ${A ? row('data-app="backup"', "💾", "Save A Backup File", "Everything on this phone, in one file") : ""}
        ${A ? row('data-app="restore"', "📂", "Restore From A Backup", "Replaces what's on this phone") : ""}
        ${A ? row('data-app="storage"', "📱", "Phone Data", info.counts || "") : ""}
        ${A && info.restoredAt ? row('data-app="undorestore"', "↩️", "Undo Last Restore", `Puts back what was here before the restore on ${new Date(info.restoredAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`) : ""}
      </div>
      <div class="iso-card iso-more"><h2>Help</h2>
        ${A ? row('data-app="feedback"', "✉️", "Send Feedback", "Ideas, questions or something that went wrong") : ""}
        ${A ? row('data-app="privacy"', "🔒", "Privacy", "No account, no tracking: your data stays on this phone") : ""}
      </div>
      <div class="iso-ver" id="isover">${esc(info.version || "")}</div>
    </div>`;
  }

  function logSheet(card, c) {
    return `<div class="overlay iso-sheet" id="isosheetov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="isosheett"><div class="mhead"><div class="mtitle" id="isosheett" tabindex="-1">What Happened?</div><button class="x" id="isosheetx" aria-label="Close">✕</button></div>
      <div class="muted" style="margin:2px 0 8px">Pick a colony to mist, feed, count, split or note something.</div>
      <div class="iso-chips">${c.live.map((b) => `<button data-open="${esc(b.summary)}">${esc(b.summary)}</button>`).join("")}</div>
      <div class="iso-btns" style="margin-top:14px"><button class="iso-btn" id="isobuy">🧾 Purchase</button><button class="iso-btn" id="isosale">💵 Sale / Trade</button><button class="iso-btn" id="isotend" ${st(card).tendingAll ? "disabled" : ""}>💧 Tend All</button><button class="iso-btn" id="isoadd">🌱 Add Species</button></div>
    </div></div>`;
  }

  function page(card, c) {
    const s = st(card), t = tab(card);
    const fn = { colonies, today, log: logPage, money, more }[t];
    let html;
    try { html = fn(card, c); } catch (e) { html = bar(card, (W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter", "") + `<div class="iso-wrap">${emptyHtml("⚠️", "Can't Show This Page", String((e && e.message) || e))}</div>`; }
    // the Log sheet only when the card has nothing open itself
    const sheet = s.isoSheet && !s.open && !s.modal && c.live.length ? logSheet(card, c) : "";
    return `<div class="iso-app" data-page="${t}">${html}</div>${nav(card)}${sheet}`;
  }

  function go(card, t) {
    const s = st(card);
    const lost = !!s.editLog && editTyped(card);
    if (!s.editLog && card._cancelOk) card._cancelOk(); // (an edit left open says "Discarded Changes", as closing it does)
    Object.assign(s, { tab: t, isoSheet: false, open: null, modal: null, editing: null, editLog: null, confirmDel: null });
    card._render();
    try { W.scrollTo(0, 0); } catch (e) { /* jsdom */ }
    if (app() && app().tabChanged) app().tabChanged(t);
    if (lost) card._toast("Discarded Changes");
  }

  function bind(card) {
    const r = card.shadowRoot, s = st(card);
    // a colony opened from the Log sheet closes the sheet
    if (s.open && s.isoSheet) s.isoSheet = false;
    r.querySelectorAll("[data-tab]").forEach((el) => el.addEventListener("click", () => go(card, el.dataset.tab)));
    const openSheet = () => { s.isoSheet = true; card._render(); setTimeout(() => r.getElementById("isosheett")?.focus(), 30); };
    ["isofab", "isofab2", "isofab3"].forEach((id) => r.getElementById(id)?.addEventListener("click", openSheet));
    const closeSheet = () => { s.isoSheet = false; card._render(); };
    r.getElementById("isosheetx")?.addEventListener("click", closeSheet);
    r.getElementById("isosheetov")?.addEventListener("click", (e) => { if (e.target.id === "isosheetov") closeSheet(); });
    // Purchase / Sale / Tend All / Add from the sheet: the card's own forms (the same state its header buttons set)
    const shut = { isoSheet: false, open: null, editing: null, editLog: null, confirmDel: null };
    r.getElementById("isobuy")?.addEventListener("click", () => { Object.assign(s, shut, { modal: "buy", bcat: null, bfor: card._soleFor(), bwhatSel: null, bsup: false, bsupName: "", bsupTouched: false }); card._render(); });
    r.getElementById("isosale")?.addEventListener("click", () => { Object.assign(s, shut, { modal: "sale", saleType: "Sold", saleFor: card._soleFor(), saleCat: null, saleWhat: null }); card._render(); });
    r.getElementById("isoadd")?.addEventListener("click", () => { Object.assign(s, shut, { modal: "add" }); card._render(); setTimeout(() => r.getElementById("newname")?.focus(), 50); });
    r.getElementById("isotend")?.addEventListener("click", card._once("tendall", () => { s.isoSheet = false; return card._tendAll(); }));
    r.getElementById("isologmore")?.addEventListener("click", () => { s.isoLogN = Math.max(30, +s.isoLogN || 30) + 30; card._render(); });
    r.getElementById("moneyopen2")?.addEventListener("click", () => { Object.assign(s, { modal: "money", open: null, editing: null, editLog: null, confirmDel: null }, card._moneyOpenState ? card._moneyOpenState() : {}); card._render(); });
    r.querySelectorAll("[data-tend]").forEach((el) => el.addEventListener("click", card._once(`q:${el.dataset.tend}:Misted & Fed`, () => card._tendBin(el.dataset.tend, true))));
    r.querySelectorAll("[data-qlog]").forEach((el) => el.addEventListener("click", card._once(`q:${el.dataset.bin}:${el.dataset.qlog}`, () => card._logVia("isopod_log", { species: el.dataset.bin, event: el.dataset.qlog }, el.dataset.bin, I_LOG))));
    r.querySelectorAll("[data-app]").forEach((el) => el.addEventListener("click", () => { const A = app(); if (A && A.action) A.action(el.dataset.app, card); }));
    // the build line: tapped 7 times it tells the app (the owner-only Home Assistant link, when the app has one)
    const ver = r.getElementById("isover");
    if (ver) ver.addEventListener("click", () => { s.isoVerTaps = (s.isoVerTaps || 0) + 1; if (s.isoVerTaps >= 7) { s.isoVerTaps = 0; const A = app(); if (A && A.action) A.action("owner", card); } });
  }

  // an entry edited in the Log tab (not in a popup, so the card's own check doesn't see it): leaving it says so if anything typed is dropped
  function editTyped(card) {
    const box = card.shadowRoot.querySelector(".logedit");
    return !!box && [...box.querySelectorAll("input, textarea, select")].some((el) => (el.type === "checkbox" ? el.checked !== el.defaultChecked : el.tagName === "SELECT" ? [...el.options].some((o) => o.selected !== o.defaultSelected) : el.value !== el.defaultValue));
  }
  function dropEdit(card) { if (editTyped(card)) card._toast("Discarded Changes"); }
  // Android Back: the Log sheet, then any other page back to Colonies. true when it did something.
  function back(card) {
    const s = st(card);
    if (s.isoSheet) { s.isoSheet = false; card._render(); return true; }
    // an entry being edited in a list: Back closes the edit (saying so if something typed is dropped), not the page
    if (s.editLog && !s.open && !s.modal) { dropEdit(card); s.editLog = null; card._render(); return true; }
    if (!s.open && !s.modal && tab(card) !== "colonies") { go(card, "colonies"); return true; }
    return false;
  }

  ARC.ISOAPP = { css, page, bind, back, go, TABS };
})();
