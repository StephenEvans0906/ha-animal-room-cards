// Fish Room app: the real Fish Room card running on the phone's own data (step 4), plus the
// Phone Data screen (counts, import from a Home Assistant backup).
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  const when = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }); };

  // the iPhone build (ios.js; undefined everywhere else): its own names for things, and what an iPhone does its own way
  const IOS = window.SiphonIOS || null, os = IOS ? IOS.text : (t) => t;
  // The phone's own safety files (Undo Last Import, Undo Last Sync). sync.js names them; the iPhone bundle leaves out
  // sync.js and haauth.js (no Home Assistant there), so the same names are kept here too. test835 checks they match.
  const SyncFiles = window.FishSync || { STATE_FILE: "sync-state.json", SNAPSHOT_FILE: "before-last-sync.json", IMPORT_FILE: "before-import.json" };
  if (IOS) IOS.page(document);

  const store = new FishStore.Store(FishStore.defaultBackend(window));
  const APPL = !!(window.ARC && window.ARC.APP); // Redesign B's layout (card/applayout.js): bottom bar, Today, More
  let pending = null;
  let importFromWelcome = false; // (First Five Minutes: an import started on the welcome ends on the tanks it made; cleared once the tanks show)

  // ---- the Fish Room card, on a stand-in for Home Assistant ----
  let local = null, card = null;
  if (window.customElements && !customElements.get("ha-card")) {
    customElements.define("ha-card", class extends HTMLElement {
      constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<style>:host { display: block; }</style><slot></slot>"; }
    });
  }
  // One queue for everything that changes the phone data (the card's saves, sync, import, restore).
  if (window.LocalHass && window.FishLogic) local = LocalHass.createLocalHass(store, FishLogic, { onChange: () => changedOnPhone() });
  let soloQueue = Promise.resolve();
  // A second tap within 0.5 s of the first is a double tap, not a decision (like the card's _armFresh)
  const tapAt = {};
  const tooSoon = (key) => { const n = performance.now(), t = tapAt[key]; if (t && n - t < 500) return true; tapAt[key] = n; return false; };
  const lockRun = (fn) => { if (local) return local.run(fn); const p = soloQueue.then(fn, fn); soloQueue = p.catch(() => {}); return p; };
  // ---- Siphon Pro: unlimited tanks, past years in Money, phone reminders. Test builds (GitHub) and Play builds stamped
  // proForAll (the closed test) are Pro for everyone and never touch Google Play Billing. "Preview Free" (test builds) shows
  // the free limits. Other Play builds: Pro is the one-time purchase `siphon_pro` (billing.js), as Google Play last said.
  // Pro is off until build.json is read: a Play build whose build.json can't be read never unlocks Pro by mistake
  window.SiphonPro = { active: false, reason: "" };
  let proKnown; const proReady = new Promise((res) => { proKnown = res; }); // settles at the first setPro (build.json read or failed)
  const FREE_TANKS = 3; // Siphon Free: active tanks allowed (the card reads it from free_tanks)
  const PREVIEW_FREE = "fishroom/pref.previewFree";
  const previewFree = () => { try { return window.localStorage.getItem(PREVIEW_FREE) === "1"; } catch (e) { return false; } };
  // Pro For Everyone on a Google Play build lasts 60 days from the build's date (build.json "date", stamped at build time):
  // after that the build is a normal store build and the Pro sheet works as usual (Stephen, Jan 1 2027; test7003). A Play
  // build with no readable date fails closed. iPhone (TestFlight) builds are not changed.
  const PRO_ALL_DAYS = 60;
  const proAllLive = (b, now = Date.now()) => { if (!b || b.store !== "play") return true; const d = String(b.date || ""), t = d.length === 10 ? Date.parse(`${d}T00:00:00Z`) : NaN; return Number.isFinite(t) && now < t + PRO_ALL_DAYS * 864e5; };
  function setPro(b) {
    // a test build (GitHub: build.json without store) is Pro; a Play build only when stamped proForAll; unreadable: not Pro
    // fails closed: only a build.json with no store (or "test") is a test build, only a play one stamped exactly `true` is beta
    // ([] or {} is no build stamp: a test build has a build number, as apk.yml writes it)
    const stamped = !!b && typeof b === "object" && !Array.isArray(b) && Number.isFinite(b.number) && b.number > 0;
    const byBuild = !stamped || (IOS && b.store !== "ios") ? "" : b.store === undefined || b.store === "test" ? "test" : b.store === "play" || b.store === "ios" ? (b.proForAll === true && proAllLive(b) ? "beta" : "play") : "";
    if (byBuild === "play") startBilling();
    const was = window.SiphonPro.active;
    window.SiphonPro.active = byBuild === "play" ? !!(billing && billing.owned) : !!byBuild && !(byBuild === "test" && previewFree());
    window.SiphonPro.reason = byBuild;
    proKnown();
    showPro();
    proSheetShow();
    if (window.SiphonPro.active && !was) {
      // just unlocked: the sheet and the card's free-limit box have done their job
      if (!$("prosheet").classList.contains("hidden")) proSheetClose();
      if (card && card._state && card._state.modal === "prolimit") card._state.modal = null;
    }
    if (card && card._render) card._render();
    proFollow();
    try { remShow(); remLater(); } catch (e) {}
    // Pro came or went: the nightly folder backup follows (its folder is kept either way)
    try { if (folder && folder.status && folder.status.uri && folder.status.pro !== window.SiphonPro.active) fbStart().catch(() => {}); else if (folder) fbShow(); } catch (e) {}
  }
  // Siphon Pro ended with more than the free tanks (a store build that had Pro on this phone; a test build's Preview Free):
  // the card asks which 3 stay fully usable and pauses the rest; Pro back: every tank active again. Never on "Pro for everyone".
  const PRO_HAD = "fishroom/pro.had";
  let proFollowing = false;
  function proFollow() {
    const P = window.SiphonPro, r = P.reason;
    if (!r || r === "beta") return;
    let had = false; try { if (r === "play" && P.active) window.localStorage.setItem(PRO_HAD, "1"); had = window.localStorage.getItem(PRO_HAD) === "1"; } catch (e) {}
    if (!card || !card._proEnded || proFollowing) return;
    proFollowing = true;
    setTimeout(async () => {
      try {
        if (P.active) await card._proBack();
        else if ((r === "test" || had) && card._proEnded() && $("cardview").classList.contains("hidden")) show("card"); // (the sheet is the card's: brought to the front)
      } catch (e) { /* tried again at the next check */ } finally { proFollowing = false; }
    }, 0);
  }
  // ---- Google Play Billing (Play builds without proForAll only) ----
  let billing = null;
  function startBilling() {
    if (billing || !window.SiphonBilling) return;
    const C = window.Capacitor, plugin = (C && C.Plugins && C.Plugins.NativePurchases) || null;
    let storage = null; try { storage = window.localStorage; } catch (e) {}
    billing = SiphonBilling.create({ plugin, storage, ios: !!IOS, toast: (m) => toast({ message: m }), onChange: () => setPro(buildInfo) });
    billing.start().catch(() => {});
  }
  // the Siphon Pro sheet: three plans (Yearly, Monthly, Lifetime) with the store's own prices, what Pro includes, a Buy
  // button for the picked plan with the store's subscription terms under it, Manage Subscription and Restore Purchase
  let proFocus = null, proPlan = "yearly";
  const PRO_PKG = "app.siphon.tanks";
  const fmtDay = (iso) => { const d = iso ? new Date(/^\d+$/.test(String(iso)) ? +iso : iso) : null; return d && !isNaN(d) ? d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : ""; };
  // the sheet's words for the picked plan (prices: the store's, never written here)
  function proWords(plan, pr, save) {
    const p = pr[plan] || {};
    if (plan === "lifetime") return { buy: `Buy Lifetime For ${p.price}`, terms: `One payment of ${p.price}. Yours to keep: no renewal.` };
    const per = plan === "yearly" ? "year" : "month", Per = plan === "yearly" ? "Year" : "Month";
    const base = `${p.price} per ${per}. Renews automatically until you cancel. Cancel anytime in Google Play: Subscriptions.`;
    if (plan === "yearly" && p.trial) return { buy: "Start 7-Day Free Trial", terms: `Free for 7 days, then ${p.price} per year unless you cancel before the trial ends. ${base}` };
    return { buy: `Subscribe For ${p.price} / ${Per}`, terms: base };
  }
  function proSheetShow() {
    const sh = $("prosheet");
    if (!sh || sh.classList.contains("hidden")) return;
    const Pr = window.SiphonPro, play = Pr.reason === "play" && !!billing, st = billing ? billing.state : {};
    const say = (id, t) => { $(id).textContent = os(t); $(id).classList.toggle("hidden", !t); };
    const pr = st.prices || {}, save = billing ? billing.savings() : null, sub = st.sub || null, life = !!st.owned;
    // which plans can be bought now: none while Pro is on (except Lifetime over a subscription), only those the store lists
    const can = !play || life ? [] : sub ? ["lifetime"] : ["yearly", "monthly", "lifetime"];
    // a test or beta build shows the three plans as they look, with no prices (only the store has those) and Buy greyed out
    const preview = !play && (Pr.reason === "test" || Pr.reason === "beta");
    const shown = preview ? ["yearly", "monthly", "lifetime"] : can.filter((k) => pr[k] && pr[k].price);
    if (shown.length && !shown.includes(proPlan)) proPlan = shown[0];
    $("proplans").classList.toggle("hidden", !shown.length);
    for (const k of ["yearly", "monthly", "lifetime"]) {
      const b = $(`plan_${k}`); b.classList.toggle("hidden", !shown.includes(k)); b.setAttribute("aria-checked", String(k === proPlan));
      if (pr[k]) $(`plan_${k}_price`).textContent = k === "lifetime" ? pr[k].price : `${pr[k].price} / ${k === "yearly" ? "Year" : "Month"}`;
      else if (preview) $(`plan_${k}_price`).textContent = "—";
    }
    say("plan_yearly_badge", save ? `Best Value · Save ${save}%` : "");
    $("plan_yearly_trial").classList.toggle("hidden", !(pr.yearly && pr.yearly.trial));
    // what this phone has now (Android: Google Play's purchase carries no renewal date, cancel or grace flag, so with no
    // date the line says only what is always true; Play itself emails and notifies about cancels and failed payments)
    const have = !play ? "" : life ? "" : sub ? [`Siphon Pro${sub.plan ? ` · ${sub.plan === "yearly" ? "Yearly" : "Monthly"}` : ""}`, sub.grace ? "Google Play couldn't take the last payment: update it in Google Play to keep Siphon Pro." : sub.willCancel ? (fmtDay(sub.renews) ? `Ends on ${fmtDay(sub.renews)}. It won't renew.` : "It won't renew.") : fmtDay(sub.renews) ? `Renews on ${fmtDay(sub.renews)}.` : IOS ? "Renews automatically until you cancel." : "Cancel anytime in Google Play: Subscriptions."].join("\n") : "";
    say("prohave", have);
    say("proprice", !play ? "" : life ? "⭐ You have Siphon Pro for life. Thank you!" : sub ? "⭐ You have Siphon Pro. Thank you!" : st.pending ? "⏳ Purchase Pending" : shown.length || st.priceErr ? "" : "Getting The Prices From Google Play…");
    say("pronote", play ? (st.pending && !life && !sub ? "Siphon Pro unlocks as soon as Google Play confirms the payment."
        : life && sub ? "You also have a subscription: cancel it in Google Play so it doesn't renew."
        : sub && shown.includes("lifetime") ? "Buying Lifetime doesn't stop your subscription: cancel it in Google Play afterwards."
        : !life && !sub && !shown.length && st.priceErr ? (/available on this phone|Couldn't Reach/.test(st.priceErr) ? `⚠️ ${st.priceErr}` : `⚠️ Siphon Pro isn't listed in Google Play yet. ${/listed/.test(st.priceErr) ? "" : st.priceErr}`.trim()) : "")
      : Pr.reason === "beta" ? "Siphon Pro is unlocked for every beta tester. Thank you for testing!"
      : Pr.reason === "test" ? (Pr.active ? "This test build already has Siphon Pro. Buying works in the Google Play version." : "You're previewing the free version of this test build: tap Show Pro Again in " + (APPL ? "More → Siphon Pro" : "Backup & Phone Data → Siphon Pro") + " to switch back.")
      : "Siphon Pro can be bought in the version of Siphon from Google Play.");
    const canBuy = shown.length > 0, w = canBuy && !preview ? proWords(proPlan, pr, save) : null;
    $("probuy").classList.toggle("hidden", !canBuy);
    $("probuy").disabled = preview || !!st.busy || !!st.pending;
    $("probuy").textContent = st.busy ? os("Opening Google Play…") : w ? w.buy : "Get Siphon Pro";
    say("prodisclose", w ? w.terms : "");
    $("promanage").classList.toggle("hidden", !(play && sub));
    $("prorestore").classList.toggle("hidden", !play || life);
    $("proredeem").classList.toggle("hidden", !(play && !life && !sub && billing && billing.canRedeem)); // (iPhone: an offer code; E9 #8)
    $("propaid").classList.toggle("hidden", !play);
  }
  // while Quick Tips or the Pro sheet is open, the page behind it can't be reached with Tab or a screen reader
  function overlayInert() {
    const rep = !!(probForm && probForm.isOpen());
    const on = !$("prosheet").classList.contains("hidden") || !$("tips").classList.contains("hidden") || rep;
    // Report A Problem sits over everything: what's under it can't be reached either
    for (const id of ["prosheet", "sheetimp"]) { const el = $(id); if (el) { if (rep) el.setAttribute("inert", ""); else el.removeAttribute("inert"); } }
    for (const id of ["cardview", "dataview", "appnav"]) { const el = $(id); if (!el) continue; if (on) el.setAttribute("inert", ""); else el.removeAttribute("inert"); } // (the bottom bar too)
    // the Pro sheet sits on top of Quick Tips (both can be open): the tips behind it can't be reached either
    if (rep || (!$("prosheet").classList.contains("hidden") && !$("tips").classList.contains("hidden"))) $("tips").setAttribute("inert", ""); else $("tips").removeAttribute("inert");
  }
  function proSheetOpen() {
    if (probForm && probForm.isOpen()) probForm.close(); // (never under the report sheet)
    const sh = $("prosheet");
    if (!sh.classList.contains("hidden")) { proSheetShow(); return; }
    proFocus = document.activeElement;
    sh.classList.remove("hidden");
    overlayInert();
    proSheetShow();
    try { $("protitle").focus(); } catch (e) {}
    if (billing && window.SiphonPro.reason === "play") billing.loadPrices().then(proSheetShow, proSheetShow); // (fresh prices, and the trial only if this account can still have it)
  }
  function proSheetClose() {
    $("prosheet").classList.add("hidden");
    overlayInert();
    try { if (proFocus && proFocus.focus) proFocus.focus(); } catch (e) {}
    proFocus = null;
  }
  // while one of the card's popups is open, the app's own buttons outside the card can't be reached with Tab or a screen reader
  let popupOpen = false;
  document.addEventListener("siphon-popup", (e) => {
    const open = !!(e.detail && e.detail.open);
    popupOpen = open;
    if (!open && kitLook && store.lists.tanks.length) kitLook = false; // (onboarding: the sample has been looked at)
    for (const id of ["dataopen", "syncline", "update"]) { const el = $(id); if (el) { if (open) el.setAttribute("inert", ""); else el.removeAttribute("inert"); } }
    if (!open && tipsDue) setTimeout(maybeTips, 400); // Quick Tips waited for the popup to close
  });
  function showPro() {
    const P = window.SiphonPro, test = P.reason === "test";
    $("prostatus").textContent = P.active ? (P.reason === "beta" ? "⭐ Pro: unlocked for beta testers. Thank you for testing!" : "⭐ Pro: unlocked on this test build.") : test ? `Showing the free version (${FREE_TANKS} active tanks, this year in Money, one daily summary reminder) as a preview.` : `Siphon Free: up to ${FREE_TANKS} active tanks (planned ones don't count), this year in Money and one daily summary reminder. Siphon Pro adds a reminder for each task, with Log It and Snooze.`;
    $("propreview").classList.toggle("hidden", !test);
    $("proget").classList.toggle("hidden", P.reason !== "play" || P.active);
    if (P.reason === "play") $("prostatus").textContent = P.active ? "⭐ Siphon Pro: unlocked. Thank you for supporting Siphon!" : billing && billing.pending ? os("⏳ Purchase pending: Siphon Pro unlocks as soon as Google Play confirms the payment.") : `Siphon Free: up to ${FREE_TANKS} active tanks (planned ones don't count), this year in Money and one daily summary reminder. Siphon Pro adds a reminder for each task, with Log It and Snooze.`;
    $("propreview").textContent = previewFree() ? "Show Pro Again" : "Preview Free Version";
    // what was bought (s-fishroom: More → Siphon Pro said only "Thank you", with no plan, no renewal date, no way to Lifetime and
    // no Manage Subscription): the plan, its renewal or end date when the store gives one, Upgrade To Lifetime for a
    // subscriber, and the store's own subscription page
    const st = P.reason === "play" && billing ? billing.state : {}, sub = P.active && st.sub ? st.sub : null, life = P.active && !!st.owned;
    const line = P.reason !== "play" || !P.active ? "" : life ? "Your Plan: Lifetime. Yours to keep, no renewal."
      : sub ? `Your Plan: ${sub.plan === "yearly" ? "Yearly" : sub.plan === "monthly" ? "Monthly" : "Subscription"}${sub.grace ? `. ${IOS ? "The App Store" : "Google Play"} couldn't take the last payment: update it to keep Siphon Pro.` : sub.willCancel ? (fmtDay(sub.renews) ? `. Ends on ${fmtDay(sub.renews)}: it won't renew.` : ". It won't renew.") : fmtDay(sub.renews) ? `. Renews on ${fmtDay(sub.renews)}.` : `. Renews automatically until you cancel in ${IOS ? "the App Store" : "Google Play"}.`}` : "";
    $("proplanline").textContent = line; $("proplanline").classList.toggle("hidden", !line);
    $("proupgrade").classList.toggle("hidden", !(sub && !life));
    $("promanage2").classList.toggle("hidden", !sub);
  }
  function startCard() {
    if (card) return true;
    if (!local || !window.customElements || !customElements.get("fish-room-card")) return false;
    card = document.createElement("fish-room-card");
    card.setConfig({ type: "custom:fish-room-card", ask: false, title: "Siphon", ...(APPL ? { layout: "app" } : {}), pro_gate: true, free_tanks: FREE_TANKS, samples: true, restore: true, units_pref: true, guided: true, widget_tip: true, import: !!$("sheetcard") });
    fitToast();
    if (APPL) card.style.setProperty("--navh", document.body.style.getPropertyValue("--navh") || "80px");
    $("cardhost").appendChild(card);
    if (window.APPKIT && window.APPKIT.watch && card.shadowRoot) window.APPKIT.watch(card.shadowRoot); // (the look audit: anything the card adds later is the kit's too)
    card.hass = local.hass;
    if (window.APPKIT && card.shadowRoot) window.APPKIT.mount(card.shadowRoot); // (the shared app kit: apps/shared/appkit.js)
    setTimeout(proFollow, 600); // (Pro ended while the app was closed: asked once the tanks are drawn)
    return true;
  }
  let keepMsg = false; // a notice the user hasn't seen yet stays when Phone Data opens
  function dropPreview() { pending = null; $("preview").classList.add("hidden"); $("pastebox").classList.add("hidden"); $("pastetext").value = ""; }
  let dataFrom = null; // what opened Phone Data: focus goes back there when it closes (screen readers)
  function show(view, grp) {
    const canCard = view === "card" && startCard();
    if (canCard) importFromWelcome = false;
    const wasData = !$("dataview").classList.contains("hidden");
    if (canCard) dropPreview(); // a backup looked at earlier is not waiting behind the card
    if (!canCard && !wasData) dataFrom = document.activeElement;
    $("cardview").classList.toggle("hidden", !canCard);
    $("dataview").classList.toggle("hidden", canCard);
    if (!canCard && $("procard")) $("procard").classList.toggle("hidden", !(store.lists.tanks || []).length); // (First Five Minutes: no Pro on a phone with no tanks yet)
    $("back").classList.toggle("hidden", !startCard());
    window.scrollTo(0, 0);
    if (!canCard && !wasData) { try { $("datatitle").focus({ preventScroll: true }); } catch (e) {} }
    if (canCard && wasData) {
      const to = dataFrom && dataFrom.isConnected && !dataFrom.closest(".hidden") && $("cardview").contains(dataFrom) ? dataFrom : $("dataopen");
      dataFrom = null;
      try { to.focus({ preventScroll: true }); } catch (e) {}
    }
    if (canCard && tipsDue) setTimeout(maybeTips, 400);
    // (the app layout: the bottom bar follows; Phone Data opens on More's list, or on the screen asked for)
    if (APPL) {
      if (canCard) { if (navTab === "more") navTab = (card && card._state && card._state.appTab) || "tanks"; }
      else { navTab = "more"; if (grp !== undefined || !wasData) moreGo(grp || "", !wasData); }
      navMark();
      document.body.classList.toggle("navcover", false); $("appnav").removeAttribute("inert");
      if (card && card._appTold) card._appTold = null; // (the card says again whether its page covers the bar)
      if (canCard && card && card._appTell) card._appTell();
    }
  }
  // Units: Temperature °F / °C is a per-phone choice (the data stays °F); the card reads the pref on every render
  const TEMP_UNIT = "fishroom/pref.tempUnit";
  // US units only (Stephen, 24 Dec 2026): °F everywhere; an old °C choice is dropped once
  try { window.localStorage.removeItem(TEMP_UNIT); } catch (e) { /* nothing saved */ }
  const tempUnit = () => "F";
  const showTempUnit = () => { $("tempunit").textContent = `Temperature: °${tempUnit()}`; };
  showTempUnit();
  $("tempunit").addEventListener("click", () => {
    return; // (US units only: no °C; the button is hidden and does nothing)
    if (tooSoon("tempunit")) return;
    const next = tempUnit() === "C" ? "F" : "C";
    try { window.localStorage.setItem(TEMP_UNIT, next); } catch (e) { toast({ message: "⚠️ Couldn't Save That Choice On This Phone" }); return; }
    showTempUnit();
    if (card && card._render) card._render();
    try { widgetLater(); } catch (e) {} // the Water widget shows the new unit too
    toast({ message: `✅ Temperature In °${next}` });
  });
  // Money On The Main Page (auto | show | small), per phone; same key and wording as the card's own switch
  const MONEY_TILE = "fishroom/pref.moneyTile";
  const moneyTile = () => { try { const v = window.localStorage.getItem(MONEY_TILE); return ["auto", "show", "small"].includes(v) ? v : "auto"; } catch (e) { return "auto"; } };
  $("moneytile").value = moneyTile();
  $("moneytile").addEventListener("change", (e) => {
    const v = e.target.value;
    if (card && card._setMoneyPref) { card._setMoneyPref(v); e.target.value = moneyTile(); return; }
    try { window.localStorage.setItem(MONEY_TILE, v); } catch (err) { toast({ message: "⚠️ Couldn't Save That Choice On This Phone" }); e.target.value = moneyTile(); return; }
    toast({ message: `✅ Money On The Main Page: ${{ auto: "Auto", show: "Always Big", small: "Always Small" }[v]}` });
  });
  // ---- Quick Tips: the how-to the daily screens leave out, as a short tour shown once on this phone (after the first tank
  // exists), with Skip and Done; Backup & Phone Data → Show Quick Tips opens it again. The dashboard card has none. ----
  const TIPS_SEEN = "fishroom/pref.tipsSeen";
  const TIPS = [
    ["🐟", "Tap A Tank To Log", "Open a tank to log water changes, tests, feeding and more. Most quick buttons at the top save in one tap, with Undo."],
    ["🔢", "Counts Come From Your Log", "Added, Birth, Loss, Sale and Count entries keep each livestock number right. ✏️ Edit sets one by hand; ⓘ by Livestock says it again."],
    ["📊", "Water Tests", "Tap 📊 Test to log one, with the time you took it. In ✏️ Edit, pick a water preset to set targets: values out of range and rising ones are flagged."],
    ["🧽", "Equipment & Reminders", "Add filters, CO2 and other gear in ✏️ Edit with how often they're due. Their ✓ button logs it and starts the count again."],
    ["💰", "Money", "Purchases and sales add up in 💰 Money: tap it for months, years, what sold and who bought, and export it."],
  ];
  // (the app layout: the same tour, for the bottom bar and the Log button; the icon is the screen's own line icon)
  const TIPS_APP = [
    ["tank", "Log From Anywhere", "Tap a tank for its page and quick buttons: most save in one tap, with Undo. Or tap Log, pick a tank, then what you did."],
    ["today", "Today Is Your List", "Everything due today, from every tank, in one list. With Siphon Pro, tap a task's circle twice to log it, with Undo."],
    ["hash", "Counts Come From Your Log", "Added, Birth, Loss, Sale and Count entries keep each livestock number right. Edit Tank sets one by hand."],
    ["flask", "Water Tests", "A tank's Water tab shows the graph and the last test, with the time it was taken. Set targets in Edit Tank and values out of range are flagged. With Siphon Pro, Overlay puts a second value on the graph."],
    ["menu", "Money And More", "Purchases and sales add up in Money. Backup, reminders, units and help are in More."],
  ];
  if (APPL) TIPS.splice(0, TIPS.length, ...TIPS_APP);
  const tipsSeen = () => { try { return window.localStorage.getItem(TIPS_SEEN) === "1"; } catch (e) { return false; } };
  let tipI = 0, tipsFrom = null;
  function drawTip() {
    const [icon, title, text] = TIPS[tipI];
    if (APPL) $("tipicon").innerHTML = window.ARC.APP.ic(icon, 40); else $("tipicon").textContent = icon;
    $("tiptitle").textContent = title; $("tiptext").textContent = text;
    $("tipstep").textContent = `Quick Tips · ${tipI + 1} Of ${TIPS.length}`;
    $("tipdots").innerHTML = TIPS.map((_, k) => `<i class="${k === tipI ? "on" : ""}"></i>`).join("");
    $("tipnext").textContent = tipI === TIPS.length - 1 ? "Done" : "Next";
    $("tipskip").classList.toggle("hidden", tipI === TIPS.length - 1);
  }
  function showTips() {
    tipI = 0; tipsFrom = document.activeElement; drawTip(); tipsDue = false;
    $("tips").classList.remove("hidden");
    overlayInert();
    try { $("tiptitle").focus({ preventScroll: true }); } catch (e) {}
  }
  function closeTips() {
    $("tips").classList.add("hidden");
    overlayInert();
    try { window.localStorage.setItem(TIPS_SEEN, "1"); } catch (e) {}
    if (tipsFrom && tipsFrom.focus) try { tipsFrom.focus({ preventScroll: true }); } catch (e) {}
  }
  // once, when the card is on screen and has a tank (the first one just added, sample tanks, or a restored backup).
  // Never over a card popup or the Pro sheet: then it waits (tipsDue) until that closes, or until the card is shown again
  let tipsDue = false, kitLook = false;
  function maybeTips() {
    if (tipsSeen() || !$("tips").classList.contains("hidden")) { tipsDue = false; return; }
    if (!(store.lists.tanks || []).length) return;
    if (card && card._onbTour) { tipsDue = false; return; } // the guided first tank's own tour comes instead
    if (kitLook) { tipsDue = true; return; } // a new sample tank: looked at first (its popup opened and closed)
    if ($("cardview").classList.contains("hidden") || popupOpen || (card && card._popupOpen) || !$("prosheet").classList.contains("hidden")) { tipsDue = true; return; }
    showTips();
  }
  // a restore or an import (Phone Data): the tour comes when the card is shown again
  const tipsAfterRestore = (c) => { if (!tipsSeen() && c && c.tanks) tipsDue = true; };
  $("tipnext").addEventListener("click", () => { if (tipI < TIPS.length - 1) { tipI++; drawTip(); } else closeTips(); });
  $("tipskip").addEventListener("click", closeTips);
  $("tipsopen").addEventListener("click", () => { show("card"); showTips(); });
  $("tips").addEventListener("click", (e) => { if (e.target === $("tips")) closeTips(); });
  $("tips").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); closeTips(); } else if (e.key === "ArrowRight" && tipI < TIPS.length - 1) { tipI++; drawTip(); } else if (e.key === "ArrowLeft" && tipI > 0) { tipI--; drawTip(); } });
  { // a swipe left / right moves between the tips
    let x0 = null;
    $("tips").addEventListener("touchstart", (e) => { x0 = e.touches && e.touches[0] ? e.touches[0].clientX : null; }, { passive: true });
    $("tips").addEventListener("touchend", (e) => {
      const t = e.changedTouches && e.changedTouches[0]; if (x0 == null || !t) return;
      const dx = t.clientX - x0; x0 = null;
      if (dx < -40 && tipI < TIPS.length - 1) { tipI++; drawTip(); } else if (dx > 40 && tipI > 0) { tipI--; drawTip(); }
    }, { passive: true });
  }
  window.SiphonTips = { show: showTips, maybe: maybeTips };

  // ---- Redesign B: the app layout (cards/applayout.js). A bottom bar with Today / Tanks / Money / More; the card draws
  // Today, Tanks, Money and the full-screen pages (config layout: "app"); More is the Phone Data page split into screens.
  // Without applayout.js (older test rigs) the app stays as it was. ----
  // Tanks first, and Siphon opens on it (Stephen, 2026-12-23: the showcase page); Today keeps its count of tasks due
  // the shared app kit's five tabs, the same in Corkbark and Leaflitter (Log: every entry in the room, applayout.js)
  const navTabs = [["tanks", "Tanks", "tank"], ["today", "Today", "today"], ["log", "Log", "journal"], ["money", "Money", "wallet"], ["more", "More", "menu"]];
  const KIT_IC = { tanks: "tank", today: "today", log: "log", money: "money", more: "more" };
  let navTab = "tanks", moreGrp = "";
  // Fold inner screen / tablet sideways (index.html and applayout.js use the same query): the bottom bar becomes a rail on
  // the left and a tank opens beside the list, so the rail stays usable then (docs/launch/fold-tablet.md)
  const WIDE = "(min-width: 840px) and (min-height: 500px)";
  const wideMq = window.matchMedia ? window.matchMedia(WIDE) : null;
  const isWide = () => !!(wideMq && wideMq.matches);
  const MORE_TITLES = { backup: "Backup & Restore", pro: "Siphon Pro", reminders: "Phone Reminders", units: "Units & Display", import: "Import From A Spreadsheet", journal: "Tank Journal", help: "Help & Feedback", about: "About", sync: "Home Assistant" };
  function navBuild() {
    if (!APPL) return;
    const A = window.ARC.APP;
    document.body.classList.add("app");
    const K = window.APPKIT;
    $("appnav").classList.toggle("k-nav", !!K);
    $("appnav").innerHTML = `<div role="tablist" aria-label="Sections"${K ? ' class="k-nav-in"' : ""}>${navTabs.map(([k, n, ic]) => `<button role="tab" id="nav_${k}" data-nav="${k}"${K ? ' class="k-tab"' : ""} aria-controls="${k === "more" ? "dataview" : "cardview"}" aria-selected="${k === navTab}" tabindex="${k === navTab ? 0 : -1}"><span class="npill${K ? " k-tab-ic" : ""}">${K ? K.icon(KIT_IC[k]) : A.ic(ic)}</span><span${K ? ' class="k-tab-l"' : ""}>${n}</span>${k === "today" ? `<span class="nbadge${K ? " k-badge" : ""} hidden" id="navdue" aria-hidden="true"></span>` : ""}</button>`).join("")}</div>`;
    $("appnav").classList.remove("hidden");
    const btns = [...$("appnav").querySelectorAll("[data-nav]")];
    btns.forEach((b) => {
      b.addEventListener("click", () => navGo(b.dataset.nav, true));
      b.addEventListener("keydown", (e) => {
        if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) return; // (the rail goes up and down)
        e.preventDefault(); const i = btns.indexOf(b), n = btns[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : btns.length - 1)) % btns.length]; n.focus(); navGo(n.dataset.nav, false);
      });
    });
    $("moreback").innerHTML = A.ic("back");
    // the shared app kit's header on More too (as on every other tab, and in Corkbark and Leaflitter): the Siphon mark on the
    // list (a screen of it shows ← instead), the title, a round back button
    if (window.APPKIT && A.MARK) {
      const hd = $("dataview").querySelector(":scope > header"), lg = hd && hd.querySelector(".logo");
      if (hd) { hd.classList.add("k-bar"); $("datatitle").classList.add("k-title"); $("moreback").classList.add("k-hbtn"); }
      if (lg) lg.outerHTML = A.MARK.replace('class="mark"', 'class="mark logo k-bar-logo"');
    }
    $("moreback").addEventListener("click", () => moreGo(""));
    // Backup & Restore: a backup file of everything (the card's Export, Full Backup), Free too
    $("moreexport").classList.remove("hidden");
    $("moreexport").addEventListener("click", () => { navGo("tanks"); if (card) { Object.assign(card._state, { open: null, modal: "export" }); card._render(); moreBack = { grp: "backup", modal: "export" }; } });
    navFit();
    shellIconsWatch();
    $("moneytilecard")?.classList.add("hidden"); // (the app's Tanks has no money tile: this choice did nothing here)
    $("unitcard")?.classList.add("hidden"); // (US units only: no °F / °C choice)
    window.addEventListener("resize", navFit);
    window.addEventListener("orientationchange", navFit); // (and a phone unfolding: no size is kept from before)
    if (window.visualViewport) window.visualViewport.addEventListener("resize", navFit);
    // (and whenever the bar itself changes height: Android's bottom inset can arrive after the first draw, and text size)
    if (window.ResizeObserver) new ResizeObserver(() => navFit()).observe($("appnav"), { box: "border-box" });
    if (wideMq) { const ch = () => { navFit(); navCover(); }; if (wideMq.addEventListener) wideMq.addEventListener("change", ch); else if (wideMq.addListener) wideMq.addListener(ch); }
    keepPlace();
  }
  // unfolding (or folding) with the app open: the same thing stays at the top of the screen, not the same pixel offset
  // (the cards reflow to more or fewer columns, so the old scrollY would land somewhere else)
  function keepPlace() {
    let pin = null, w = window.innerWidth, busy = false;
    const note = () => {
      if (busy || !card || !card.shadowRoot || window.scrollY < 8) { if (!busy) pin = null; return; }
      const R = card.shadowRoot, x = Math.round(window.innerWidth / 2), y = Math.min(window.innerHeight - 1, 96);
      let el = R.elementFromPoint ? R.elementFromPoint(x, y) : null;
      if (el && el.closest) el = el.closest(".tcw, .trw, li, .kv, .mrow") || el;
      if (!el || el === card || !card.shadowRoot.contains(el) || el.closest("#ov, #sheetov")) { pin = null; return; }
      const k = el.querySelector && el.querySelector("[data-open]"); // (a card drawn again on the resize is found by its tank)
      pin = { el, top: el.getBoundingClientRect().top, key: k ? k.dataset.open : null };
    };
    let t = 0;
    window.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(note, 120); }, { passive: true });
    window.addEventListener("resize", () => {
      if (window.innerWidth === w) return; // (height only: the keyboard, the address bar)
      w = window.innerWidth;
      const p = pin; if (!p || (!p.el.isConnected && !p.key)) return;
      busy = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const el = p.el.isConnected ? p.el : p.key && card.shadowRoot ? [...card.shadowRoot.querySelectorAll("[data-open]")].find((x) => x.dataset.open === p.key) : null;
        const box = el && el !== p.el && el.closest ? el.closest(".tcw, .trw") || el : el;
        if (box) window.scrollBy(0, box.getBoundingClientRect().top - p.top);
        setTimeout(() => { busy = false; note(); }, 200);
      }));
    });
  }
  // the bottom bar's real height (it grows with Android's font size): the card's pages and the snackbar end above it
  // the app shell's own screens (More, the Pro and Report sheets, Quick Tips): a leading emoji shows as its line icon,
  // like the card's (the words stay; the picture is hidden from screen readers), also on text the app sets later
  function shellIcons(root) {
    if (!APPL || !window.ARC || !window.ARC.APP || !root) return;
    const A = window.ARC.APP, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const p = n.parentElement; if (!p || p.closest("svg, script, style, input, textarea, select, .ic") || !p.closest("button, h1, h2, h3, summary, label, a")) continue;
      if (p.firstChild !== n && !(p.firstChild && p.firstChild.nodeType === 3 && !p.firstChild.textContent.trim())) continue;
      const ti = A.toastIcon(n.textContent.replace(/^\s+/, "")); if (ti.icon) hits.push([n, ti]);
    }
    hits.forEach(([n, ti]) => { const sp = document.createElement("span"); sp.className = "shic"; sp.setAttribute("aria-hidden", "true"); sp.innerHTML = A.ic(ti.icon, 20); n.parentNode.insertBefore(sp, n); n.textContent = ti.text; });
  }
  function shellIconsWatch() {
    if (!APPL || !window.MutationObserver) return;
    ["dataview", "prosheet", "probsheet", "tips"].forEach((id) => {
      const el = $(id); if (!el) return;
      const kf = () => { if (window.APPKIT && window.APPKIT.kitify) window.APPKIT.kitify(el); }; // (the look audit: More's screens' headings and buttons the kit's)
      shellIcons(el); kf();
      let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { shellIcons(el); kf(); }, 0); }).observe(el, { childList: true, subtree: true, characterData: true });
    });
  }
  function navFit() {
    if (!APPL) return;
    const h = isWide() ? 0 : Math.max(64, Math.ceil($("appnav").getBoundingClientRect().height || 80)); // (a rail takes no height)
    document.body.style.setProperty("--navh", `${h}px`);
    if (card) card.style.setProperty("--navh", `${h}px`);
    if (window.APPKIT && !isWide()) window.APPKIT.fitNav($("appnav")); // (big text: whole tab names)
  }
  function navMark() {
    if (!APPL) return;
    $("appnav").querySelectorAll("[data-nav]").forEach((b) => { const on = b.dataset.nav === navTab; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
  }
  // a tab: Today / Tanks / Money are the card's, More is the Phone Data page (its list, or one of its screens)
  function navGo(tab, focus) {
    if (!APPL) return;
    if (tab === "more") {
      navTab = "more"; navMark();
      if (!keepMsg) $("msg").className = "msg hidden"; keepMsg = false;
      show("data"); moreGo("", focus);
      return;
    }
    if (!startCard()) return;
    show("card");
    if (cardTab(tab) === false) { navTab = (card._state && card._state.appTab) || "tanks"; navMark(); return; } // a typed form asked first
    navTab = tab; navMark();
    // (the screen's own title; Money covers the inert card with its region, so its heading there, as a phone can't focus inside inert)
    if (focus) { try { [card.shadowRoot.querySelector("#apptitle"), card.shadowRoot.querySelector("#mtitle")].find((el) => el && !el.closest("[inert]")).focus({ preventScroll: true }); } catch (e) {} }
  }
  // the card's tab: Log is drawn by applayout.js (the card itself knows Tanks / Today / Money): the card switches as for Today
  // (a typed form asks first, popups close), then shows Log
  function cardTab(tab) {
    if (tab !== "log") return card.appTab(tab);
    if (card._state && card._state.appTab === "log" && !card._state.open && !card._state.modal) { card._render(); return true; }
    if (card.appTab("today") === false) return false;
    card._state.appTab = "log"; card._tabSwitch = true; card._render();
    return true;
  }
  // More's list, or one screen of it ("backup", "reminders", …)
  function moreGo(grp, focus = true) {
    moreGrp = grp || "";
    const dv = $("dataview");
    if (moreGrp) dv.setAttribute("data-grp", moreGrp); else dv.removeAttribute("data-grp");
    $("moreback").classList.toggle("hidden", !moreGrp);
    $("datatitle").textContent = moreGrp ? MORE_TITLES[moreGrp] || "More" : "More";
    $("morehome").classList.toggle("hidden", !!moreGrp);
    // More → Siphon Pro asked for by name: the card shows even before the first tank (it was a blank page)
    if (moreGrp === "pro" && $("procard")) $("procard").classList.remove("hidden");
    if (!moreGrp) moreRows();
    window.scrollTo(0, 0);
    if (focus) try { $("datatitle").focus({ preventScroll: true }); } catch (e) {}
  }
  function moreRows() {
    const A = window.ARC.APP, P = window.SiphonPro || {};
    const txt = (id) => { const el = $(id); return el && !el.closest(".hidden") ? el.textContent.trim() : ""; };
    // (the shared app kit's rows in groups under headings: apps/shared/appkit.js .k-row / .k-group / .k-sect)
    const row = (k, icon, title, sub, extra = "") => `<button class="mrow k-row" data-more="${k}"><span class="c k-row-av">${A.ic(icon)}</span><span class="tx k-row-main"><span class="t k-row-t">${esc(title)}</span>${sub ? `<span class="s k-row-sub">${esc(sub)}</span>` : ""}</span>${extra}<span class="ch k-chev">${A.ic("chev", 22)}</span></button>`;
    const grp = (id, title, rows) => (rows.trim() ? `<h2 class="mgh k-sect" id="${id}">${title}</h2><div class="k-group" role="group" aria-labelledby="${id}">${rows}</div>` : "");
    const rem = (() => { try { const r = JSON.parse(window.localStorage.getItem("fishroom/pref.reminders") || "null"); return r && r.on ? `${window.SiphonPro.active ? "On" : "Daily Summary"} · ${fmtTime(r.time || "09:00")}` : "Off"; } catch (e) { return ""; } })();
    const backupSub = txt("fbk_title") && !/Checking/.test(txt("fbk_title")) ? txt("fbk_title") : txt("auto_info").split("\n")[0];
    $("morehome").innerHTML = `<button class="morepro" data-more="pro"><span class="c">${A.ic("star", 28)}</span><span class="tx"><span class="t">Siphon Pro</span><span class="s">${esc(P.active ? "Unlocked: Thank You!" : IOS ? "Unlimited Tanks, Task Reminders, Widgets" : "Unlimited Tanks, Task Reminders, Cloud Backup")}</span></span><span class="ch">${A.ic("chev", 22)}</span></button>
      ${grp("mghdata", "Your Data", `${row("backup", "cloud", "Backup & Restore", backupSub)}
      ${$("remcard").classList.contains("hidden") ? "" : row("reminders", "bell", "Phone Reminders", rem)}
      ${row("import", "upload", "Import From A Spreadsheet", "Also Controller Logs And ICP Results")}
      ${row("journal", "journal", "Tank Journal", "", P.active ? "" : '<span class="pro">PRO</span>')}`)}
      ${grp("mghtools", "Tools", `${window.ARC && window.ARC.AWAY ? row("away", "today", "Away Dates", awaySub()) : ""}
      ${sitter ? row("sitter", "sitter", "Pet Sitter Sheet", "Feeding Days And Contacts For A Trip") : ""}
      ${row("maint", "today", "Maintenance Days", maintSub())}
      ${row("calc", "calc", "Calculators", "Water Change, Dosing, Volume")}
      ${window.ARC && window.ARC.GUIDE ? row("guide", "leaf", "Species & Plant Guide", "Fish, Shrimp, Snails And Plants: Care And Tankmates") : ""}`)}
      ${grp("mghhelp", "Help", `${row("tips", "sparkle", "Quick Tips", "")}
      ${window.AppUpdate ? row("whatsnew", "sparkle", "What's New", "Notes For Recent Versions") : ""}
      ${row("help", "help", "Help & Feedback", "Report A Problem, Send An Idea")}
      ${row("shareapp", "share", `Share ${APP_NAME}`, "Send It To A Friend")}
      ${row("about", "info", "About", txt("build"))}
      ${owner ? row("sync", "cycle", "Home Assistant", txt("ha_status")) : ""}`)}
      ${studioRows(A)}`;
    $("morehome").querySelectorAll("[data-more]").forEach((b) => b.addEventListener("click", () => moreAct(b.dataset.more)));
  }
  // Share Siphon (More → Help): the app's page on the project site, which links to both stores. The share sheet, else the
  // browser's, else the link is copied; a cancelled share says nothing (test6150)
  const APP_NAME = "Siphon", SHARE_APP_URL = "https://stephenevans0906.github.io/ha-animal-room-cards/";
  async function shareApp() {
    if (tooSoon("shareapp")) return;
    const text = `${APP_NAME}, the aquarium keeping app I use:`, url = SHARE_APP_URL, SH = P.Share;
    const cancelled = (e) => /cancel|abort/i.test(String((e && (e.message || e.name)) || e));
    try {
      if (SH && SH.share) { await SH.share({ title: APP_NAME, text, url, dialogTitle: `Share ${APP_NAME}` }); toast({ message: `📤 Thanks For Sharing ${APP_NAME}!` }); return; }
      if (navigator.share) { await navigator.share({ title: APP_NAME, text, url }); toast({ message: `📤 Thanks For Sharing ${APP_NAME}!` }); return; }
    } catch (e) { if (cancelled(e)) return; }
    try {
      const t = `${text} ${url}`;
      await (window.ARC && window.ARC.copyText ? Promise.resolve(window.ARC.copyText(t)) : navigator.clipboard.writeText(t));
      toast({ message: "🔗 Link Copied" });
    } catch (e) { toast({ message: `⚠️ Couldn't Share ${APP_NAME}: The Link Is ${url}` }); }
  }
  // More From One More Tank Studio: Siphon's sister apps (icons ship in www/studio, so nothing is missing offline)
  const STUDIO_URL = "https://stephenevans0906.github.io/ha-animal-room-cards/studio.html";
  // (on both stores since Dec 30 2026: site/app-versions.json; E3 #9)
  const STUDIO_APPS = [
    { id: "corkbark", name: "Corkbark", sub: "For Reptiles And Amphibians", play: "https://play.google.com/store/apps/details?id=app.onemoretank.reptiles", ios: "https://apps.apple.com/app/id6853262620" },
    { id: "leaflitter", name: "Leaflitter", sub: "For Isopod Colonies", play: "https://play.google.com/store/apps/details?id=app.onemoretank.isopods", ios: "https://apps.apple.com/app/id6853262657" },
  ];
  const storeWord = () => `${IOS ? "The App Store" : "Google Play"}`;
  function studioRows(A) {
    const apps = STUDIO_APPS.map((a) => `<li class="msis-li"><button class="mrow msis k-row" id="studio_${a.id}" data-more="sis_${a.id}"><img class="c k-row-av" src="studio/${a.id}-128.png" width="40" height="40" alt=""><span class="tx k-row-main"><span class="t k-row-t">${esc(a.name)}</span><span class="s k-row-sub">${esc(a.sub)}</span></span><span class="k-vh">, ${IOS ? "In" : "On"} ${storeWord()}</span><span class="ch k-chev">${A.ic("chev", 22)}</span></button></li>`).join("");
    return `<h2 class="mgh k-sect" id="studiohead">More From One More Tank Studio</h2><div class="k-group"><ul class="mstudio" aria-labelledby="studiohead">${apps}</ul>
      <button class="mrow k-row" data-more="studio" id="studioopen"><span class="c k-row-av">${A.ic("leaf")}</span><span class="tx k-row-main"><span class="t k-row-t">Visit One More Tank Studio</span><span class="s k-row-sub">Our Apps On The Web</span></span><span class="ch k-chev">${A.ic("chev", 22)}</span></button></div>`;
  }
  // a sister app's store page (the App Store on an iPhone or iPad, Google Play on Android)
  function sisterOpen(id) {
    const a = STUDIO_APPS.find((x) => x.id === id); if (!a || tooSoon("sis_" + id)) return;
    const url = IOS ? a.ios : a.play, where = storeWord();
    try { (window.__openUrl || ((u) => { window.location.href = u; }))(url); toast({ message: `⭐ Opening ${a.name} ${IOS ? "In" : "On"} ${where}…` }); }
    catch (e) { toast({ message: `⚠️ Couldn't Open ${where}: ${(e && e.message) || e}` }); }
  }
  async function studioOpen() {
    if (tooSoon("studioopen")) return;
    if (navigator.onLine === false) { toast({ message: "📡 You're Offline: The Studio Page Opens Once You're Back Online" }); return; }
    try {
      if (P.Browser && P.Browser.open) await P.Browser.open({ url: STUDIO_URL });
      else (window.__openUrl || ((u) => { window.open(u, "_blank", "noopener"); }))(STUDIO_URL);
    } catch (e) { toast({ message: `⚠️ Couldn't Open The Studio Page: ${(e && e.message) || e}` }); }
  }
  const fmtTime = (hm) => { const [h, m] = String(hm).split(":").map(Number); if (!isFinite(h)) return hm; return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  // ---- Pet Sitter Sheet (free; app/www/sitter.js's screen, Siphon's adapter and host in sitter-siphon.js): More → Pet
  // Sitter Sheet, and a tank page's ⋮ → Pet Sitter Sheet (data-sitter: just that tank picked). Its settings (sitter.json)
  // go into the backups (fishBackupExtra, autoDoc, Cloud Backup's extra) and come back with replaceEverything. ----
  const sitter = window.SiphonSitter && window.SitterSheet ? window.SiphonSitter.create({ backend: store.backend, readSide: FishStore.readSide, writeSide: FishStore.writeSide, card: () => card, toast: (m) => toast({ message: m }), problem: (m) => noteProblem(m) }) : null;
  if (sitter) {
    sitter.load().catch(() => {});
    document.addEventListener("click", (e) => {
      const b = (e.composedPath ? e.composedPath() : []).find((el) => el && el.dataset && el.dataset.sitter != null);
      if (b) sitterOpen(b.dataset.sitter);
    });
  }
  // ---- Maintenance Days (free; More → Maintenance Days opens the card's screen, _mdHtml; the rule is the card's MAINT /
  // maintSnap): the weekdays tank work is done on; due dates move onto them. Kept in the phone's data folder as
  // maintdays.json, goes into every backup as `maint` (backupExtra: Full Backup, the weekly copy, Cloud Backup) and comes
  // back with a restore. Not sent to Home Assistant (sync moves the four lists only), so the dashboard's dates don't move. ----
  const MAINT_FILE = "maintdays.json";
  let maintSaved = null; // what maintdays.json holds ({days, mode}), null when it was never saved
  const maintClean = (x) => {
    const o = x && typeof x === "object" ? x : {};
    const days = Array.isArray(o.days) ? [...new Set(o.days.map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b) : [];
    return { days, mode: ["earlier", "closest", "later"].includes(o.mode) ? o.mode : "closest" };
  };
  const maintPut = (x) => {
    maintSaved = x ? maintClean(x) : null;
    window.ARC = window.ARC || {}; window.ARC.maintDays = maintSaved && maintSaved.days.length ? maintSaved : null;
    try { if (card && card._render) card._render(); } catch (e) {}
    try { remLater(); } catch (e) {} // (the widget and the phone reminders follow the moved dates)
  };
  window.ARC = window.ARC || {};
  // (written .new first, then the file, and read back from the spare when a cut-off write tore it: FishStore.readSide; a
  // loss is said at start, never silent: Duet E13 #8)
  window.ARC.maintSave = async (set) => { const c = maintClean(set); await FishStore.writeSide(store.backend, MAINT_FILE, JSON.stringify(c)); maintPut(c); return c; };
  (async () => {
    try {
      const r = await FishStore.readSide(store.backend, MAINT_FILE);
      if (r.text) maintPut(JSON.parse(r.text));
      if (r.problem) noteProblem(`Maintenance Days: ${r.problem}`);
      if (r.damaged) setTimeout(() => toast({ message: "⚠️ Maintenance Days Couldn't Be Read: Turn Them On Again In More › Maintenance Days", duration: 8000 }), 1500);
    } catch (e) { noteProblem(`Error: Maintenance Days: ${(e && e.message) || e}`); }
  })();
  const maintSub = () => { const m = window.ARC.maintDays, DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]; return m && m.days.length < 7 ? `${m.days.map((d) => DN[d - 1]).join(", ")} · ${m.mode[0].toUpperCase()}${m.mode.slice(1)}` : "Due Dates On The Days You Do Tank Work"; };
  function maintOpen() {
    if (!startCard() || !card._mdOpen) { toast({ message: "⏳ Still Opening: Try Again In A Moment" }); return; }
    navGo("tanks"); card._mdOpen(); moreBack = { grp: "", modal: "maintdays" };
  }
  // what the backups carry besides the lists: the Pet Sitter Sheet's settings, Maintenance Days and Your Own Species
  // (ownspecies.js; a restore merges them by id in store.js importBackup)
  const ownSp = () => { try { const O = window.ARC && window.ARC.OWNSP, a = O ? O.all() : []; return a.length ? { ownSpecies: a } : {}; } catch (e) { return {}; } };
  // Phone Reminders (E1 #2): on, the time and Pro's reminder settings, so a new phone has them as the old one did
  const remindOut = () => {
    try {
      const ls = window.localStorage, r = JSON.parse(ls.getItem("fishroom/pref.reminders") || "null"), o = JSON.parse(ls.getItem("fishroom/pref.remopts") || "null");
      if (!r && !o) return {};
      return { remind: { on: !!(r && r.on), ...(r && /^\d\d:\d\d$/.test(r.time) ? { time: r.time } : {}), ...(o && typeof o === "object" ? { opts: o } : {}) } };
    } catch (e) { return {}; }
  };
  const backupExtra = () => { const o = { ...((sitter && sitter.extra()) || {}), ...(maintSaved ? { maint: maintSaved } : {}), ...ownSp(), ...remindOut() }; return Object.keys(o).length ? o : null; };
  window.ARC.fishBackupExtra = backupExtra;
  function sitterOpen(only) {
    if (!sitter) return;
    if (!startCard()) { toast({ message: "⏳ Still Opening: Try Again In A Moment" }); return; }
    sitter.open(only).catch((e) => toast({ message: `⚠️ Couldn't Open The Pet Sitter Sheet: ${(e && e.message) || e}` }));
  }
  // ---- Away Dates (free; app/www/away.js): More → Away Dates, and Today's trip card. Its Pet Sitter Sheet button opens the
  // sheet, whose dates come from the next trip (sitter-siphon.js). ----
  function awayOpen() {
    const A = window.ARC && window.ARC.AWAY; if (!A) return;
    if (!startCard()) { toast({ message: "⏳ Still Opening: Try Again In A Moment" }); return; }
    A.open(card);
  }
  function awaySub() {
    try { const A = window.ARC && window.ARC.AWAY, all = A && card ? A.tripsOf(card) : [], d = window.ARC.todayStr(), n = A ? A.nextTrip(all, d) : null; return n ? `${A.onDay([n], d) ? "Away Now" : "Next"}: ${window.ARC.prettyShort(n.from)} – ${window.ARC.prettyShort(n.to)}` : "Mark A Trip So Nothing Shows Late"; } catch (e) { return ""; }
  }
  if (window.ARC && window.ARC.AWAY) window.ARC.AWAY._sitter = sitter ? () => sitterOpen() : null;
  // More → What's New: the notes shipped in the app (whatsnew.json), also on a test build
  let auList = null;
  function whatsNewList() {
    if (!auList) auList = AU || (window.AppUpdate && window.AppUpdate.create({ app: "siphon", name: "Siphon", store: () => (IOS ? "ios" : "play"), notes: () => fetch("whatsnew.json").then((r) => r.json()), toast: (m) => toast({ message: m }) }));
    if (!auList) { toast({ message: "⚠️ Couldn't Open What's New" }); return; }
    auList.openList().catch((e) => toast({ message: `⚠️ Couldn't Open What's New: ${(e && e.message) || e}` }));
  }
  let moreBack = null; // a More row that opened one of the card's pages (Calculators, Tank Journal, Export): Back returns to More
  function moreAct(k) {
    if (k === "calc") { navGo("tanks"); if (card && card._calcOpen) card._calcOpen(null, null); moreBack = { grp: "", modal: "calc" }; return; }
    if (k === "tips") { $("tipsopen").click(); return; }
    if (k === "whatsnew") { whatsNewList(); return; }
    if (k === "studio") { studioOpen(); return; }
    if (/^sis_/.test(k)) { sisterOpen(k.slice(4)); return; }
    if (k === "shareapp") { shareApp(); return; }
    if (k === "sitter") { sitterOpen(); return; }
    if (k === "away") { awayOpen(); return; }
    if (k === "maint") { maintOpen(); return; }
    if (k === "journal") { $("jnopen").click(); moreBack = { grp: "", modal: "journal" }; return; }
    // the Species & Plant Guide (E3 #13: a beginner looks in More first; also Tanks › ⋮); Back and ✕ come back to More
    if (k === "guide") {
      if (!startCard() || !(window.ARC && window.ARC.GUIDE)) { toast({ message: "⏳ Still Opening: Try Again In A Moment" }); return; }
      navGo("tanks"); window.ARC.GUIDE.open(card, ""); moreBack = { grp: "", modal: "spguide" }; return;
    }
    moreGo(k);
  }
  // the card tells which tab it shows, how many tasks are due today, and when a full-screen page covers the bottom bar
  let told = {};
  // whether the card's page covers the bar: a tank page doesn't (the approved draft keeps the tab bar and + Log under a
  // detail page in all three apps; on a wide screen it opens beside the list, the rail stays), unless a sheet is open over it
  const sheetOpen = () => { const r = card && card.shadowRoot; return !!(r && [...r.children].some((e) => e.matches(".overlay.bsheet"))); };
  let coverWatch = null;
  function navCover() {
    if (!APPL) return;
    if (!coverWatch && card && card.shadowRoot && window.MutationObserver) { coverWatch = new MutationObserver(() => { if (told.tpage) navCover(); }); coverWatch.observe(card.shadowRoot, { childList: true }); } // (a Log sheet over a tank page sends no new word: the card keys it on cover and tpage only)
    const cover = !!told.cover && !(told.tpage && (isWide() || !sheetOpen()));
    document.body.classList.toggle("navcover", cover && navTab !== "more");
    if (cover) $("appnav").setAttribute("inert", ""); else $("appnav").removeAttribute("inert");
    fitToast(); // (the toast moves down to the bottom while a page covers the bar)
  }
  document.addEventListener("siphon-apptab", (e) => {
    const d = e.detail || {};
    told = d;
    // a page opened from More (Maintenance Days, Calculators, Tank Journal, Export) closed by its own ✕, Cancel or Save goes
    // back to More, as Android's Back does (an iPhone has only the ✕; it used to land on Tanks)
    if (moreBack && !d.cover) { const st = (card && card._state) || {}; if (st.modal !== moreBack.modal && !st.open) { const g = moreBack.grp; moreBack = null; setTimeout(() => { navGo("more"); if (g) moreGo(g); }, 0); } }
    if (navTab !== "more" && d.tab && d.tab !== navTab) { navTab = d.tab; navMark(); }
    navCover();
    const b = $("navdue"); if (b) { b.textContent = d.due > 99 ? "99+" : String(d.due || ""); b.classList.toggle("hidden", !d.due); }
    const t = $("nav_today"); if (t) t.setAttribute("aria-label", d.due ? `Today, ${d.due} Due` : "Today");
  });
  $("dataopen").addEventListener("click", () => { if (!keepMsg) $("msg").className = "msg hidden"; keepMsg = false; show("data", "backup"); });
  $("back").addEventListener("click", () => show("card"));
  // the welcome screen's "Moving From Another Phone?" opens Backup & Phone Data, where a backup is restored
  document.addEventListener("siphon-restore", () => $("dataopen").click());
  // the welcome screen's "Import From A Spreadsheet" (onboarding): Phone Data, at Import From Spreadsheet Or App
  document.addEventListener("siphon-import", () => {
    $("dataopen").click(); importFromWelcome = true;
    if (APPL) moreGo("import");
    const box = $("sheetcard"); if (!box) return;
    try { box.scrollIntoView({ block: "start" }); } catch (e) {}
    try { box.querySelector("label[for=sheetfile]").focus({ preventScroll: true }); } catch (e) {}
  });

  // the card's messages ("hass-notification" events), with its Undo button
  let toastTimer = null;
  // popups end above the toast, however tall it is (a long message with Undo is taller than a short one)
  function fitToast() {
    if (!card) return;
    // the snackbar (the shared kit's .k-toast) sits just above + Log; with a page or sheet over the bottom bar it sits at the
    // very bottom (.k-low) and the page's own button rises over it
    const t = $("toast"), low = !APPL || document.body.classList.contains("navcover");
    t.classList.toggle("k-low", low);
    const h = t.classList.contains("hidden") ? 0 : Math.ceil(window.innerHeight - t.getBoundingClientRect().top) + 8;
    card.style.setProperty("--arc-overlay-bottom", `${Math.max(96, h)}px`);
    const lift = h && low ? Math.ceil(t.getBoundingClientRect().height) + 8 : 0;
    card.style.setProperty("--toastlift", `${lift}px`);
    const clear = h && !low ? h + 4 : 0; // (a page's end clears the toast above + Log while it shows)
    card.style.setProperty("--k-toastclear", `${clear}px`); document.body.style.setProperty("--k-toastclear", `${clear}px`);
  }
  const hideToast = () => { clearTimeout(toastTimer); $("toast").classList.add("hidden"); fitToast(); };
  // the phone's data is about to be replaced (import, Replace Everything, a restore): an Undo offered before can't apply
  // any more (it could remove an entry the restore brings back), so its toast goes and the card ignores it
  function dropUndo() {
    if (card && card._dropUndos) card._dropUndos();
    const b = $("toastact");
    if (!b.classList.contains("hidden")) hideToast();
    b.classList.add("hidden"); b.textContent = ""; b.onclick = null;
  }
  // ---- problems log: problems.js (tests 400-409) keeps the last 200 problems on this phone, scrubbed of the person's
  // data (no tank names, notes, livestock or values); Report A Problem sends them only when the person chooses.
  // Without problems.js (older test rigs) the old 20-entry log below is used. ----
  const ERRS = "fishroom/problems";
  const PR = window.SiphonProblems || null;
  // the words of the phone's lists, worked out again at most every 2 s (a report is made from a fresh copy)
  let probDictAt = 0, probDictV = null;
  const probDict = (fresh) => { if (fresh || !probDictV || Date.now() - probDictAt > 2000) { probDictV = PR.dictFrom(store.lists); probDictAt = Date.now(); } return probDictV; };
  const probLog = PR ? PR.create({ storage: PR.phoneStorage(window), dict: () => probDict(false), freshDict: () => probDict(true) }) : null;
  let probForm = null; // the Report A Problem form (mounted with the Phone Data page below)
  const probLeft = PR ? PR.aliveWasLeft(window.localStorage) : false; // the last session ended while Siphon was showing
  if (probLog) {
    PR.use(probLog); // (SiphonProblems.crashedSince reads it: the Play review prompt asks it)
    PR.watchWindow(window, probLog); PR.watchStore(window.FishStore, probLog); PR.watchLogic(window.FishLogic, probLog);
    if (window.Capacitor && window.Capacitor.Plugins) PR.watchPlugins(window.Capacitor.Plugins, ["SiphonWidget", "SiphonBackup", "SiphonReminders", "SiphonPhotos", "NativePurchases", "LocalNotifications"], probLog);
  }
  function noteProblem(msg) {
    if (probLog) { probLog.note(/^⚠️/.test(String(msg || "")) ? "warn" : "note", String(msg || "").replace(/^Error:\s*/, "")); return; }
    try {
      const list = JSON.parse(window.localStorage.getItem(ERRS) || "[]");
      list.push({ t: new Date().toISOString().slice(0, 16).replace("T", " "), m: String(msg || "").slice(0, 300) });
      window.localStorage.setItem(ERRS, JSON.stringify(list.slice(-20)));
    } catch (e) {}
  }
  const problems = () => {
    if (probLog) { const d = probDict(true); return probLog.entries().map((x) => ({ t: PR.stamp(x.t), m: PR.scrub(x.m, d) })); }
    try { const l = JSON.parse(window.localStorage.getItem(ERRS) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  };
  if (!probLog) {
    window.addEventListener("error", (e) => noteProblem(`Error: ${(e && e.message) || e}${e && e.filename ? ` (${String(e.filename).split("/").pop()}:${e.lineno})` : ""}`));
    window.addEventListener("unhandledrejection", (e) => noteProblem(`Error: ${(e && e.reason && e.reason.message) || (e && e.reason) || "a task failed"}`));
  }
  // Duet E8 #1: while an aria-modal dialog is open (a form, the tank page), iPhone VoiceOver can't hear the #toast outside it,
  // so the same words also go into a hidden role=status inside the topmost open dialog (as Corkbark's #sherr does).
  let sayN = 0;
  function dialogSay(message) {
    const n = ++sayN;
    const open = () => {
      const q = (root) => (root ? [...root.querySelectorAll('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')] : []).filter((d) => !d.closest(".hidden"));
      return [...q(document), ...q(card && card.shadowRoot)];
    };
    const say = (text) => {
      const all = open(), dlg = all[all.length - 1];
      for (const d of all) { const o = d.querySelector(":scope > .dlgsay"); if (o && d !== dlg) o.textContent = ""; }
      // (no dialog open: the #toast speaks; one open: only the dialog's copy does, so TalkBack doesn't read it twice)
      $("toast").setAttribute("aria-live", dlg && text ? "off" : "polite");
      if (!dlg || !text) return null;
      let el = dlg.querySelector(":scope > .dlgsay");
      if (!el) {
        el = document.createElement("div"); el.className = "dlgsay"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
        el.style.cssText = "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0";
        dlg.appendChild(el);
      }
      return el;
    };
    try {
      const el = say(message);
      if (el) el.textContent = "";
      // a region made just now is read only on a change, and the card may redraw the dialog after a log: so the words go in
      // a moment later, into whatever dialog is open then
      const said = message ? String(message) : "", wasOff = !!el;
      setTimeout(() => {
        if (n !== sayN) return; // (a newer toast speaks for itself)
        try {
          const e2 = say(said);
          if (e2) e2.textContent = said;
          // the dialog closed in that moment (a Sale sheet closes as it logs): the #toast speaks after all
          else if (wasOff && said && !$("toast").classList.contains("hidden")) { const t = $("toasttext"), h = t.innerHTML; t.innerHTML = ""; t.innerHTML = h; }
        } catch (e) { /* the #toast still shows it */ }
      }, 80);
    } catch (e) { /* the #toast still says it */ }
  }
  function toast({ message, duration, action }) {
    message = message && os(message);
    if (/^⚠️/.test(String(message || ""))) noteProblem(message);
    $("toasttext").textContent = message || "";
    // (the app layout: a leading emoji shows as its line icon; the words stay the same for a screen reader and tests)
    if (APPL && message) { const ti = window.ARC.APP.toastIcon(message); if (ti.icon) $("toasttext").innerHTML = `${window.ARC.APP.ic(ti.icon, 20, "tico")}<span class="temoji" aria-hidden="true">${esc(String(message).slice(0, String(message).length - ti.text.length))}</span>${esc(ti.text)}`; }
    const b = $("toastact");
    b.classList.toggle("hidden", !action);
    b.textContent = action ? action.text : "";
    b.onclick = action ? () => { hideToast(); action.action(); } : null;
    // a second action: "Arrival Checklist" on the toast of a save that added livestock (app/www/arrival.js)
    const b2 = $("toastact2"), act2 = b2 && window.ARC && window.ARC.ARRIVAL && card ? window.ARC.ARRIVAL.toastAction(message) : null;
    if (b2) { b2.classList.toggle("hidden", !act2); b2.textContent = act2 ? act2.text : ""; b2.onclick = act2 ? () => { hideToast(); act2.action(); } : null; }
    $("toast").classList.remove("hidden");
    dialogSay(message);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, duration || 4500);
    fitToast();
  }
  document.addEventListener("hass-notification", () => setTimeout(maybeTips, 400)); // (a tank was just added: the tour)
  document.addEventListener("hass-notification", (e) => { const d = e.detail || {}; toast(typeof d.message === "string" && /^✅ Not (Shared|Saved)$/.test(d.message) ? { ...d, message: d.message.slice(2) } : d); });
  $("toast").addEventListener("click", (e) => { if (e.target !== $("toastact") && e.target !== $("toastact2")) hideToast(); });

  // Export in the card: a WebView can't download, so save the file and open Android's share sheet.
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Filesystem && cap.Plugins.Share) {
    window.ARC = window.ARC || {};
    window.ARC.saveFile = async ({ name, text }) => {
      const w = await cap.Plugins.Filesystem.writeFile({ path: `exports/${name}`, data: text, directory: "CACHE", encoding: "utf8", recursive: true });
      try { await cap.Plugins.Share.share({ title: name, files: [w.uri], dialogTitle: `Share ${name}` }); }
      // closing the share screen is the person's choice, not a failure: no warning (the card puts a check mark in front, taken off below)
      catch (e) { if (/cancel/i.test(String((e && e.message) || e))) return "Not Shared"; throw e; }
      return `Shared ${name}`;
    };
    // the card's 🛒 Shopping List: its text to Android's share sheet (resolves "Not Shared" when closed)
    window.ARC.shareText = async ({ title, text }) => {
      try { await cap.Plugins.Share.share({ title: title || "Siphon", text: String(text || ""), dialogTitle: `Share ${title || ""}`.trim() }); }
      catch (e) { if (/cancel/i.test(String((e && e.message) || e))) return "Not Shared"; throw e; }
      return `Shared ${title || ""}`.trim();
    };
    // Share Tank (the card's 📸 Share Tank popup): the PNG goes to Android's share sheet, or into Photos (Pictures/Siphon)
    // through the app's SiphonPhotos plugin (SiphonPhotosPlugin.java, Android 10+). Resolves with what to say, or throws.
    window.ARC.sharePng = async ({ name, base64, title, mode }) => {
      if (!base64 || !/^[A-Za-z0-9+/]+=*$/.test(base64)) throw new Error("The Image Came Out Empty");
      const file = /^[\w.-]+\.png$/.test(name || "") ? name : "siphon-tank.png";
      if (mode === "save") {
        const PH = cap.Plugins.SiphonPhotos;
        if (!PH || !PH.save) throw new Error("This version can't save to the phone's photos. Use Share instead");
        await PH.save({ data: base64, name: file });
        return "Saved To Photos (Pictures/Siphon)";
      }
      const w = await cap.Plugins.Filesystem.writeFile({ path: `share/${file}`, data: base64, directory: "CACHE", recursive: true });
      try { await cap.Plugins.Share.share({ title: title || file, files: [w.uri], dialogTitle: "Share Tank" }); }
      catch (e) { if (/cancel/i.test(String((e && e.message) || e))) return "Not Shared"; throw e; }
      return `Shared ${title || file}`;
    };
    // Tank Journal (the card's 📖 Tank Journal popup): the PDF goes to Android's share sheet, or into Downloads/Siphon
    // through the SiphonPhotos plugin's save with a PDF type (SiphonPhotosPlugin.java, Android 10+). Resolves with what to say, or throws.
    window.ARC.sharePdf = async ({ name, base64, title, mode }) => {
      if (!base64 || !/^[A-Za-z0-9+/]+=*$/.test(base64)) throw new Error("The PDF Came Out Empty");
      const file = /^[\w.-]+\.pdf$/.test(name || "") ? name : "siphon-journal.pdf";
      if (mode === "save") {
        const PH = cap.Plugins.SiphonPhotos;
        if (!PH || !PH.save) throw new Error("This version can't save files. Use Share instead");
        // (an iPhone asks where in Files it goes; closing that is no failure)
        try { await PH.save({ data: base64, name: file, mime: "application/pdf" }); } catch (e) { if (IOS && /cancel/i.test(String((e && e.message) || e))) return "Not Saved"; throw e; }
        return IOS ? `Saved To Files (${file})` : `Saved To Downloads (Siphon/${file})`;
      }
      const w = await cap.Plugins.Filesystem.writeFile({ path: `share/${file}`, data: base64, directory: "CACHE", recursive: true });
      try { await cap.Plugins.Share.share({ title: title || file, files: [w.uri], dialogTitle: "Share Tank Journal" }); }
      catch (e) { if (/cancel/i.test(String((e && e.message) || e))) return "Not Shared"; throw e; }
      return `Shared ${title || file}`;
    };
  }

  function say(text, kind = "ok") {
    const m = $("msg");
    m.textContent = text; m.className = `msg ${kind}`;
    // shown next to what was just tapped (a paste box at the bottom of the page would otherwise hide it)
    let near = document.activeElement && document.activeElement.closest && document.activeElement.closest("section");
    if (near && (near.id === "preview" || near.closest(".hidden"))) near = null; // the import preview closes itself after Import / Cancel
    if (near && m.parentNode !== near) near.appendChild(m); else if (!near && m.parentNode !== $("dataview")) $("dataview").insertBefore(m, $("back"));
    m.scrollIntoView({ block: "nearest" });
  }

  let dataDamaged = false;
  function render() {
    const c = store.counts();
    $("back").classList.toggle("hidden", !window.customElements || !customElements.get("fish-room-card"));
    $("c_tanks").textContent = c.tanks; $("c_log").textContent = c.log; $("c_sup").textContent = c.supplies;
    if (store.isEmpty()) $("c_detail").textContent = "Nothing here yet. Open Siphon to add your first tank, or restore a backup below.";
    else {
      const bits = [`${c.activeTanks} Active, ${c.archivedTanks} Archived`];
      if (owner) bits.push(plural(c.deleted, "removed item"));
      if (store.meta.importedAt) bits.push(`imported ${when(store.meta.importedAt)}`);
      if (store.meta.backupExported) bits.push(`backup made ${when(store.meta.backupExported)}`);
      $("c_detail").textContent = bits.join(" · ");
    }
    if (window.ARC && window.ARC.photoTL) window.ARC.photoTL.sizeNote($("bk_phsize")); // (Photo Timeline: how much the photos add to a backup)
    // said once, not on every redraw
    // (the card is usually what's on screen, so it's shown there too and kept on Phone Data until it's been opened)
    let note = null;
    const LN = (names) => (Array.isArray(names) && names.length ? ` (${names.map((n) => ({ tanks: "Tanks", log: "Log Entries", supplies: "Supplies", deleted: "Deleted Items", notes: "Notes" })[n] || n).join(", ")})` : "");
    const parts = []; let kind = "ok";
    // (what was undone, by name, with Redo when the journal kept the change: s-fishroom lost 5 of 11 feeds with no word on which)
    const redo = store.undone && store.undoneRedo ? store.undoneRedo : null;
    if (store.undone) { parts.push(redo ? `↩️ A change that didn't finish saving last time was undone: ${FishStore.undoneWords(redo)}. Tap Redo to save it now.` : `↩️ A change that didn't finish saving last time was undone${LN(store.undone)}. Check your latest entries.`); kind = "warn"; }
    if (store.recovered) parts.push(`✅ A change that was cut off last time was finished${LN(store.recovered)}.`);
    // (the spare copy is named only when one was used: Duet E13 #6 read "A spare copy was used" when none was)
    const spare = Object.keys(store._fromSpare || {}).filter((n) => store._fromSpare[n] && !store.problems.some((p) => p.startsWith(`${n}.json had `)));
    if (store.problems.length) { parts.push(`⚠️ Some saved data was damaged: ${store.problems.join(", ")}.${spare.length ? ` The spare copy was used${LN(spare)}.` : ""}`); kind = "warn"; }
    if (store.full) { parts.push("⚠️ The phone's storage is full. Free some space before adding anything, or new changes won't save."); kind = "warn"; }
    if (parts.length) note = [parts.join(" "), kind];
    if (store.problems.length) dataDamaged = true; // the weekly automatic backup never replaces its good copy with this
    store.undone = null; store.recovered = null; store.problems = []; store.full = false;
    if (note) {
      say(note[0], note[1]);
      if ($("dataview").classList.contains("hidden")) { keepMsg = true; toast({ message: `${note[0]}${note[1] === "warn" && !redo ? (APPL ? " Details are in More → Backup & Restore." : " Details are under Backup & Phone Data.") : ""}`, duration: redo ? 30000 : 12000, ...(redo ? { action: { text: "Redo", action: () => redoUndone() } } : {}) }); }
      else if (redo) toast({ message: "↩️ Tap Redo to save the undone change now.", duration: 30000, action: { text: "Redo", action: () => redoUndone() } });
    }
  }

  // Redo of a change the journal undid at start (store.redoUndone: one save, refused when anything it touches changed since)
  let redoBusy = false;
  async function redoUndone() {
    if (redoBusy) return;
    redoBusy = true;
    try {
      const u = await lockRun(() => store.redoUndone());
      if (local) local.notify();
      render();
      toast({ message: `✅ Saved Again: ${FishStore.undoneWords(u)}` });
    } catch (e) { toast({ message: `⚠️ Not Redone: ${(e && e.message) || e}` }); }
    finally { redoBusy = false; }
  }
  function showPreview(parsed) {
    pending = parsed;
    const c = parsed.counts;
    $("p_tanks").textContent = c.tanks; $("p_log").textContent = c.log; $("p_sup").textContent = c.supplies;
    const bits = [`${c.activeTanks} Active, ${c.archivedTanks} Archived`];
    if (parsed.folderCopy) bits.push(`from the backup ${parsed.folderCopy.file ? "file" : "folder"}${folder && folder.health().where ? ` (${folder.health().where})` : ""}`);
    if (parsed.exported) bits.push(`made ${when(parsed.exported)}`);
    if (parsed.photos && parsed.photos.length) bits.push(`${plural(parsed.photos.length, "photo")} (added to this phone's photos; none are removed)`);
    if (parsed.skipped.length) bits.push(`${plural(parsed.skipped.length, "record")} skipped (damaged or duplicate)`);
    const LIST_WORDS = { tanks: "tanks", log: "log entries", supplies: "supplies" };
    const gone = (parsed.missing || []).filter((l) => LIST_WORDS[l]).map((l) => LIST_WORDS[l]);
    if (gone.length) bits.push(`⚠️ this file has no ${gone.join(" or ")}${store.isEmpty() ? "" : ": those would be emptied on the phone"}`);
    if (!store.isEmpty()) bits.push("this replaces everything on the phone now");
    // (E4 #14, Rule 0: what this phone has that the file doesn't, said before Replace Everything)
    if (!store.isEmpty() && parsed.lists) {
      const recOf = (it) => { try { return JSON.parse(it.description) || null; } catch (e) { return null; } };
      const idOf = (it) => { const d = recOf(it); return d && d.id != null ? String(d.id) : null; };
      // (the sample tanks and their entries are made up: never counted as the keeper's data that would be lost: E15 #4)
      const sampleT = (it) => { const d = recOf(it) || {}; return d.sampleKit === true || (d.sample === true && /^Sample: /.test(String(it.summary || ""))); };
      const sampleIds = new Set((store.lists.tanks || []).filter(sampleT).map(idOf).filter(Boolean));
      const isSample = (n, it) => (n === "tanks" ? sampleT(it) : n === "log" ? (((d) => d.sample === true || (d.tankId != null && sampleIds.has(String(d.tankId))))(recOf(it) || {})) : false);
      const miss = (n) => { const f = new Set((parsed.lists[n] || []).map(idOf).filter(Boolean)); return (store.lists[n] || []).filter((it) => idOf(it) && !f.has(idOf(it)) && !isSample(n, it)).length; };
      // (supplies too: E16 #5)
      const nt = miss("tanks"), nl = miss("log"), ns = miss("supplies"), lost = [nt ? plural(nt, "tank") : "", nl ? plural(nl, "log entry", "log entries") : "", ns ? plural(ns, "supply", "supplies") : ""].filter(Boolean);
      if (lost.length) bits.push(`⚠️ ${lost.length > 2 ? `${lost.slice(0, -1).join(", ")} and ${lost[lost.length - 1]}` : lost.join(" and ")} on this phone ${nt + nl + ns === 1 ? "isn't" : "aren't"} in this file and would be lost`);
    }
    // Siphon Free: say before Import which tanks won't stay active (the most used 3 do)
    const over = overLimitIn(parsed && parsed.lists);
    if (over.length) bits.push(limitWarn(over));
    $("p_detail").textContent = bits.join(" · ");
    $("pgo").textContent = store.isEmpty() ? "Import" : "Replace Everything";
    $("pgo").classList.toggle("danger", !store.isEmpty());
    $("preview").classList.remove("hidden");
    $("preview").scrollIntoView({ behavior: window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); // (Reduce Motion: a jump)
  }

  function check(text) {
    let parsed;
    // a backup no rule expected must still get an answer, not a silent Check
    try { parsed = FishStore.parseBackup(text); } catch (e) { parsed = { ok: false, error: "That backup couldn't be read. Nothing changed." }; }
    if (!parsed.ok) { pending = null; $("preview").classList.add("hidden"); say(`⚠️ ${parsed.error}`, "bad"); return; }
    if (parsed.empty || !(parsed.counts.tanks + parsed.counts.log + parsed.counts.supplies)) { pending = null; $("preview").classList.add("hidden"); say("⚠️ That backup has nothing in it, so there's nothing to restore. Nothing changed.", "bad"); return; }
    $("msg").className = "msg hidden";
    showPreview(parsed);
  }

  $("file").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => check(rd.result);
    rd.onerror = () => say("⚠️ Couldn't read that file.", "bad");
    rd.readAsText(f);
  });
  $("pasteopen").addEventListener("click", () => { $("pastebox").classList.remove("hidden"); $("pastetext").focus(); });
  $("pastecancel").addEventListener("click", () => { $("pastebox").classList.add("hidden"); $("pastetext").value = ""; });
  $("pastego").addEventListener("click", () => {
    const t = $("pastetext").value.trim();
    if (!t) { say("⚠️ Paste the backup first.", "bad"); return; }
    check(t);
  });
  // Siphon Free keeps FREE_TANKS (3) active tanks. A backup, a restore or an undo can bring in more: nothing is deleted, but the tanks
  // past the limit are archived (their history stays; Unarchive brings them back with Siphon Pro). Runs inside lockRun.
  // A phone linked to Home Assistant is never limited (Home Assistant's tanks have no limit; AGENTS.md).
  const haLinked = () => { try { return !!auth; } catch (e) { return false; } };
  const limitOff = () => window.SiphonPro.active || haLinked();
  // A phone whose Siphon Pro ended (it had Pro here, or has tanks paused when it ended): the tanks past the limit are paused
  // as Pro's end pauses them (read-only, Change Active Tanks, back with Pro), never archived, so a restore while lapsed
  // leaves the phone as Pro's end did (Duet E9 #2). A phone that never had Pro archives them, as before.
  const limitPause = () => {
    let had = false; try { had = window.localStorage.getItem(PRO_HAD) === "1"; } catch (e) { had = false; }
    if (had || pausedSeen) return true;
    try { pausedSeen = (store.lists.tanks || []).some((it) => { try { return (JSON.parse(it.description) || {}).paused === true; } catch (e) { return false; } }); } catch (e) { pausedSeen = false; }
    return pausedSeen;
  };
  let pausedSeen = false; // (remembered: a restore replaces the lists that held the paused tanks before the limit is applied)
  async function enforceFreeLimit() {
    if (limitOff()) return 0;
    const over = overLimit(store.lists);
    if (!over.length) return 0;
    const now = Date.now(), pause = limitPause();
    const rec = (it) => { try { return JSON.parse(it.description) || null; } catch (e) { return null; } };
    // archivedWhy: the tank's page says why it was archived (the card clears it on Unarchive)
    await store.applyOps(over.map((it) => ({ op: "update", list: "tanks", uid: it.uid, description: JSON.stringify((({ fat, ...d }) => (pause
      ? { ...d, paused: true, pausedWhy: "pro", fat: { ...(fat && typeof fat === "object" ? fat : {}), paused: now, pausedWhy: now }, updated: now }
      : { ...d, archived: true, archivedWhy: "limit", fat: { ...(fat && typeof fat === "object" ? fat : {}), archived: now, archivedWhy: now }, updated: now }))(rec(it))) })));
    return pause ? -over.length : over.length; // (negative: paused, for the words; limitText)
  }
  // the tank items in these lists that would go past the free limit (the counted tanks: active, readable, not an untouched
  // sample), the least used first out
  function overLimit(lists) {
    if (!lists) return [];
    const rec = (it) => { try { return JSON.parse(it.description) || null; } catch (e) { return null; } };
    const logs = (Array.isArray(lists.log) ? lists.log : []).map((l) => rec(l) || {});
    const counted = (Array.isArray(lists.tanks) ? lists.tanks : []).filter((it) => {
      const d = rec(it);
      if (!d || !d.id || d.archived) return false;
      // paused (Siphon Pro ended: not one of the free tanks) isn't active: a restore on a lapsed phone keeps it paused, never
      // archived, so Pro brings it back (Duet E9 #2)
      if (d.paused === true) return false;
      if (d.planned === true) return false; // (a Planned tank isn't set up: it doesn't count either, as the card's _tanksForLimit)
      if (d.sampleKit && /^Sample: /.test(String(it.summary || ""))) return false; // the sample tank never counts toward the Free limit
      if (d.sample !== true) return true;
      return !/^Sample: /.test(String(it.summary || "")) || logs.some((x) => x.tankId === d.id && x.sample !== true);
    });
    return pastLimit(counted, logs);
  }
  // which of the counted tanks go past the free limit: the FREE_TANKS most used stay active. Most used: the most log entries in the
  // last 90 days, then the newest entry, then the most entries ever, then the file's order; the rest are returned
  function pastLimit(counted, logs, keep = FREE_TANKS) {
    const t = new Date(Date.now() - 90 * 864e5), since = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const use = new Map();
    for (const l of logs) {
      if (!l || !l.tankId) continue;
      const u = use.get(l.tankId) || { n: 0, recent: 0, last: "" };
      const d = typeof l.date === "string" ? l.date : "";
      u.n++; if (d >= since) u.recent++; if (d > u.last) u.last = d;
      use.set(l.tankId, u);
    }
    const id = (it) => { try { return (JSON.parse(it.description) || {}).id; } catch (e) { return null; } };
    const none = { n: 0, recent: 0, last: "" };
    const ranked = counted.map((it, i) => ({ it, i, u: use.get(id(it)) || none }))
      .sort((a, b) => b.u.recent - a.u.recent || (a.u.last < b.u.last ? 1 : a.u.last > b.u.last ? -1 : 0) || b.u.n - a.u.n || a.i - b.i);
    const stay = new Set(ranked.slice(0, keep).map((x) => x.it));
    return counted.filter((it) => !stay.has(it));
  }
  // the tanks a backup, a restore or an undo would archive past the free limit (none when Pro or linked to Home Assistant)
  const overLimitIn = (lists) => (limitOff() ? [] : overLimit(lists));
  const tanksWord = (n) => `${n} Tank${n === 1 ? "" : "s"}`;
  // (n < 0: that many were paused, on a phone whose Pro ended: enforceFreeLimit)
  const limitText = (n) => (n < 0 ? `${tanksWord(-n)} Past The Free Limit Of ${FREE_TANKS} ${n === -1 ? "Was" : "Were"} Paused (Nothing Deleted): ${n === -1 ? "It Comes" : "They Come"} Back With Siphon Pro`
    : `${tanksWord(n)} Past The Free Limit Of ${FREE_TANKS} ${n === 1 ? "Was" : "Were"} Archived (Nothing Deleted): Unarchive ${n === 1 ? "It" : "Them"} With Siphon Pro`);
  // said before it happens (the import preview and the restore confirmations), naming the tanks (short)
  const limitWarn = (over) => {
    const nm = over.map((it) => { const n = String(it.summary == null ? "" : it.summary).trim() || "Unnamed"; return n.length > 30 ? `${n.slice(0, 29)}…` : n; });
    const shown = nm.slice(0, 5).join(", ") + (nm.length > 5 ? ` +${nm.length - 5} More` : "");
    return `⚠️ ${tanksWord(over.length)} Past The Free Limit Of ${FREE_TANKS} Will Be ${limitPause() ? "Paused" : "Archived"} (The ${FREE_TANKS} Most Used Stay Active; Nothing Deleted): ${shown}`;
  };
  const limitNote = (n) => (n ? ` ⚠️ ${limitText(n)}.` : "");
  // a toast too, so the reason is seen outside Phone Data
  const limitToast = (n) => { if (n) toast({ message: `${n < 0 ? "⏸️" : "🗄️"} ${limitText(n)}.`, duration: 10000 }); };
  // Replace everything on the phone with a parsed backup (Replace Everything, and restoring the automatic backup).
  // Runs inside lockRun. Nothing but the phone's lists changes unless the import succeeds: the copy for Undo Last
  // Import is put back as it was if it fails, and the sync memory is only changed once the import has worked.
  async function replaceEverything(parsed) {
    limitPause(); // (looked at before the lists are replaced: are tanks paused because Pro ended?)
    let oldCopy = null, copied = false, saved = false, same = false, prePhone = null, oldPhone = null;
    const files = await sideFiles(); // (Maintenance Days and the Pet Sitter Sheet's settings: a restore changes them too)
    {
      oldCopy = await store.backend.read(SyncFiles.IMPORT_FILE).catch(() => null);
      // keep a copy of what's on the phone first, so the import can be undone (Phone Data → Undo Last Import). But when
      // the phone is exactly what the last import or restore made (nothing logged since), the copy from before that one
      // is kept: restoring twice must not swap the older, real data for the first restore's
      let old = null; try { old = oldCopy ? JSON.parse(oldCopy) : null; } catch (e) { old = null; }
      same = !!(old && old.phone && old.result && old.result === listsPrint(store.lists));
      if (same) { prePhone = {}; for (const n of Object.keys(store.lists)) prePhone[n] = Array.isArray(store.lists[n]) ? store.lists[n].slice() : store.lists[n]; oldPhone = old.phone; } // (a copy: load() refills the lists)
      if (!same) await store.backend.write(SyncFiles.IMPORT_FILE, store.isEmpty() ? "" : JSON.stringify({ at: Date.now(), phone: store.lists, why: "import", files }));
      copied = true; saved = same || !store.isEmpty();
    }
    let counts;
    const pre = listsPrint(store.lists);
    try { counts = await store.importBackup(parsed); }
    catch (e) {
      // the import's lists may already be saved (only reading them back failed): then the copy just made is the only copy of
      // what the phone held, so it stays for Undo Last Import. Only an import that changed nothing puts the old copy back.
      // (Putting it back after a saved import lost the phone's earlier data for good: data safety test782.)
      if (listsPrint(store.lists) !== pre) { if (copied && saved && e instanceof Error) e.message = `${e.message}. What was on the phone before is kept: Undo Last Import puts it back`; throw e; }
      if (copied) await store.backend.write(SyncFiles.IMPORT_FILE, oldCopy || "").catch(() => {});
      throw e;
    }
    // the phone is what's right now: the next sync (which asks first) makes Home Assistant match it
    // (keepHA: a restore never removes from Home Assistant what another device logged after the backup: the next sync
    // copies it to this phone instead, E16 #3; Undo Last Import still makes Home Assistant match the phone)
    await store.backend.write(SyncFiles.STATE_FILE, JSON.stringify({ phoneWins: true, keepHA: true, at: Date.now() })).catch(() => store.backend.write(SyncFiles.STATE_FILE, "").catch(() => {}));
    await store.backend.write("recount-owed.json", "").catch(() => {}); // a recount owed for the old data means nothing for the new
    await store.load();
    // the older copy was kept, but it holds just what this import brought back (Restore → Undo Last Import → Restore the same
    // backup): then the phone as it was is the data only the copy can keep, so it is saved instead (D1 #2, test2501)
    if (same && oldPhone && prePhone && ["tanks", "log", "supplies"].some((n) => Array.isArray(prePhone[n]) && prePhone[n].length) && contentPrint(oldPhone) === contentPrint(store.lists)) {
      await store.backend.write(SyncFiles.IMPORT_FILE, JSON.stringify({ at: Date.now(), phone: prePhone, why: "import", files }));
    }
    const limited = await enforceFreeLimit().catch(() => 0);
    await markResult();
    if (parsed.maint) await window.ARC.maintSave(parsed.maint).catch((e) => noteProblem(`Error: Maintenance Days not restored: ${(e && e.message) || e}`)); // (a backup without them keeps the phone's)
    if (sitter && parsed.sitter) await sitter.restore(parsed.sitter).catch((e) => noteProblem(`Error: Pet Sitter Sheet settings not restored: ${(e && e.message) || e}`)); // (a backup without them keeps the phone's)
    if (parsed.remind) { try { remindIn(parsed.remind); } catch (e) { noteProblem(`Error: Phone Reminders not restored: ${(e && e.message) || e}`); } } // (a backup without them keeps the phone's)
    dataDamaged = false; // the phone now holds a backup that was read whole
    return { counts, saved, limited };
  }
  // The phone's own settings files that a restore replaces besides the lists (R5 finding 7): kept with the copy for Undo
  // Last Import (and Put Back Before Undo) as {name: text, or null when the file was never saved}, and put back with it.
  const SIDE_FILES = [MAINT_FILE, "sitter.json"];
  async function sideFiles() {
    const o = {};
    for (const f of SIDE_FILES) { let t = null; try { t = (await FishStore.readSide(store.backend, f)).text; } catch (e) { t = null; } o[f] = typeof t === "string" && t ? t : null; }
    return o;
  }
  async function putSideFiles(files) {
    if (!files || typeof files !== "object") return; // (a copy from an older build: the settings stay as they are)
    for (const f of SIDE_FILES) {
      if (!(f in files)) continue;
      const t = typeof files[f] === "string" ? files[f] : "";
      await FishStore.writeSide(store.backend, f, t);
      if (f === MAINT_FILE) { let v = null; try { v = t ? JSON.parse(t) : null; } catch (e) { v = null; } maintPut(v); }
      else if (sitter && sitter.reload) await sitter.reload().catch(() => {});
    }
  }
  // fingerprint of the phone's lists, and "what the last import / restore made" kept with the undo copy
  const listsPrint = (l) => FishStore.hashText(JSON.stringify([l.tanks, l.log, l.supplies, l.deleted]));
  // the same without the item uids (a restore gives every item a new one): what the records say
  const contentPrint = (l) => FishStore.hashText(JSON.stringify(["tanks", "log", "supplies", "deleted"].map((n) => (Array.isArray(l && l[n]) ? l[n] : []).map((it) => JSON.stringify([it && it.summary, it && it.status, it && it.description])).sort())));
  async function markResult() {
    try {
      const t = await store.backend.read(SyncFiles.IMPORT_FILE); const d = t ? JSON.parse(t) : null;
      if (d && d.phone) { const { undoOf, ...keep } = d; await store.backend.write(SyncFiles.IMPORT_FILE, JSON.stringify({ ...keep, result: listsPrint(store.lists) })); }
    } catch (e) { /* without it the next import saves a fresh copy, as before */ }
  }
  // Undo Last Import writes its safety copy over Undo Last Import's own file before the restore is saved, so it carries the
  // copy being undone to (`undoOf`) until then: an app stopped part-way would otherwise have lost it for good (test782).
  // At start-up: an Undo Last Import that was stopped part-way (its safety copy written, the restore not saved, so the phone is
  // still what the safety copy holds) gets its copy back, so Undo Last Import can still put the older data back. An undo that
  // was saved but not tidied up drops the extra copy. A phone that matches neither is left alone (both copies stay).
  async function fixUndoCopy() {
    let d = null; try { const t = await store.backend.read(SyncFiles.IMPORT_FILE); d = t ? JSON.parse(t) : null; } catch (e) { return; }
    if (!(d && d.why === "undo" && d.undoOf && d.undoOf.phone && d.phone)) return;
    const now = listsPrint(store.lists);
    if (now === listsPrint(d.phone)) await store.backend.write(SyncFiles.IMPORT_FILE, JSON.stringify(d.undoOf));
    else if (now === listsPrint(d.undoOf.phone)) { const { undoOf, ...keep } = d; await store.backend.write(SyncFiles.IMPORT_FILE, JSON.stringify({ ...keep, result: now })); }
  }
  $("pcancel").addEventListener("click", () => { pending = null; $("preview").classList.add("hidden"); say("Import cancelled. Nothing changed.", "ok"); });
  $("pgo").addEventListener("click", async () => {
    if (!pending) return;
    // data was added since the backup was looked at: say so before replacing it
    if (!store.isEmpty() && $("pgo").textContent === "Import") { showPreview(pending); say("⚠️ There's data on this phone now. Check the summary, then tap Replace Everything.", "warn"); return; }
    $("pgo").disabled = true;
    dropUndo();
    try {
      // waits for any save or sync to finish, and holds them off until it's done
      let saved = false, limited = 0;
      const photoList = pending.photos || [], fromCloud = !!pending.folderCopy;
      const c = await lockRun(async () => { const r = await replaceEverything(pending); saved = r.saved; limited = r.limited; return r.counts; });
      // photos live on the phone only (IndexedDB), so they are put back after the lists, and say so if that fails
      let photoNote = "";
      if (photoList.length) {
        try { if (!(window.ARC && window.ARC.photos && window.ARC.photos.available())) throw new Error("this phone can't keep photos"); const n = await window.ARC.photos.restore(photoList); const big = (window.ARC.photos.lastRestore || {}).tooBig || 0; photoNote = n === 0 && !big ? ` No new photos (all ${photoList.length} already here).` : ` ${plural(n, "photo")} restored.${big ? ` ⚠️ ${big} photo${big === 1 ? "" : "s"} too big to restore.` : ""}`; }
        catch (e) { photoNote = ` ⚠️ Couldn't restore the photos: ${(e && e.message) || e}.`; }
      }
      if (local) local.notify();
      pending = null;
      $("preview").classList.add("hidden"); $("pastebox").classList.add("hidden"); $("pastetext").value = "";
      render();
      show("data", "backup");
      say(`✅ Imported ${plural(c.tanks, "tank")}, ${plural(c.log, "log entry", "log entries")} and ${plural(c.supplies, "supply", "supplies")}.${limitNote(limited)}${photoNote}${saved ? " Changed your mind? Undo Last Import is on this page." : ""}`, "ok");
      limitToast(limited);
      tipsAfterRestore(c);
      showRestore();
      if (fromCloud) fbRestored().catch(() => {});
    } catch (e) {
      // part of it may have been written: read back what's really saved, so the card and the phone agree
      let reread = true;
      try { await lockRun(() => store.load()); if (local) local.notify(); render(); } catch (e2) { reread = false; }
      if (window.FishSync) showRestore().catch(() => {}); // (the copy for Undo Last Import may be there now)
      say(`⚠️ Import didn't finish: ${e.message || e}. ${reread ? "Check the numbers above, then try again." : "Close the app, open it again, then try again."}`, "bad");
    }
    $("pgo").disabled = false;
  });

  $("storage").textContent = store.backend.label;
  let buildRead = false; // build.json read (or failed): until then nobody knows if this is a Play build, so the owner taps wait
  let buildNo = null, playBuild = !!IOS; // a store build (Google Play, or any iPhone build) never looks for test builds on GitHub
  // "2026-12-20" (as apk.yml / play.yml write it) shows as "Dec 20, 2026"; anything else as it is
  const buildDate = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : String(d == null ? "" : d); };
  fetch("build.json").then((r) => r.json()).then((b) => { buildNo = Number(b.number) || null; playBuild = !!IOS || b.store === "play" || b.store === "ios"; buildInfo = b; probEnv(b); setPro(b); $("build").textContent = `Build ${b.number} · ${String(b.commit).slice(0, 7)} · ${buildDate(b.date)}`; checkUpdate(); }).catch(() => { setPro({ store: "unknown" }); }).finally(() => { buildRead = true; });
  // ---- Home Assistant sign-in (step 5) ----
  const P = (cap && cap.Plugins) || {};
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  // Copy in the card: the WebView's clipboard needs focus and permission, Android's own clipboard doesn't
  if (native && P.Clipboard) { window.ARC = window.ARC || {}; window.ARC.copyText = (t) => P.Clipboard.write({ string: String(t) }); }

  // Android and iPhone: every photo also has a file of its own (photokeeper.js), so it outlives the page's storage: the
  // iPhone's backup has it, and moving to a new Android phone brings it (Google's cloud backup leaves photos out: 25 MB limit)
  // Backup & Restore says which backups have the photos (an iPhone's iCloud Backup card says it there: ios.js)
  if (native && !IOS) $("bk_photos")?.classList.remove("hidden");
  const PK = window.SiphonPhotoKeeper;
  if (native && PK && P.Filesystem && window.ARC && window.ARC.photos && window.ARC.photos.available()) {
    const keeper = PK.photoKeeper({ fs: P.Filesystem, photos: window.ARC.photos, firstWait: 8000, onRestored: (n) => { if (card && card._render) card._render(); widgetLater(); toast({ message: `✅ ${plural(n, "Photo")} Put Back From This Phone's Photo Files` }); }, onError: (e) => noteProblem(`Error: Photo files: ${(e && e.message) || e}`) });
    if (IOS) IOS.keeper = keeper;
    window.SiphonPhotoFiles = keeper; // (tests)
    keeper.started = keeper.start().catch((e) => noteProblem(`Error: Photo files: ${(e && e.message) || e}`));
  }
  // deletes made on this phone are noted for the Home Assistant photo sync (card/photosync.js), so they go there too, the
  // phone's last photo included (which otherwise reads as a wiped phone and is copied back)
  if (window.PhotoSync && window.PhotoSync.watchArc && window.ARC && window.ARC.photos) window.PhotoSync.watchArc(window.ARC.photos, "siphon", () => window.PhotoSync.fileState(store.backend), () => { if (auth && !syncing) haSync(); });

  showPro();
  $("propreview").addEventListener("click", () => {
    if (tooSoon("propreview")) return;
    try { window.localStorage.setItem(PREVIEW_FREE, previewFree() ? "0" : "1"); } catch (e) { toast({ message: "⚠️ Couldn't Change That On This Phone" }); return; }
    setPro(buildInfo); toast({ message: previewFree() ? "✅ Showing The Free Version" : "✅ Pro Shown Again" });
  });
  // the card asks for Pro (Add Tank past the limit, past years in Money) and so do Phone Reminders: the Pro sheet opens
  // (Tank Journal on Siphon Free sends a blurred preview of its page 1 to show at the top of the sheet)
  document.addEventListener("siphon-pro", (e) => { proPreview(e && e.detail); proSheetOpen(); });
  // the Pro sheet says why it opened: one short line naming the feature that was tapped (none from Phone Data's own button)
  const PRO_WHY = {
    tanks: `Siphon Free Covers ${FREE_TANKS} Active Tanks`, paused: "Paused Tanks Come Back With Siphon Pro",
    years: "Past Years In Money Are Part Of Siphon Pro", reminders: "Reminders For Each Task, With Log It And Snooze, Are Part Of Siphon Pro",
    widget: "Logging Today's Tasks Is Part Of Siphon Pro", autodose: "Automatic Doses Are Part Of Siphon Pro",
    share: "Hiding The Made With Siphon Mark Is Part Of Siphon Pro", journal: "The Tank Journal Is Part Of Siphon Pro",
    overlay: "Graph Overlays Are Part Of Siphon Pro", losses: "The Loss Rate And Chart Are Part Of Siphon Pro",
    fit: "Will It Fit? Across All Tanks Is Part Of Siphon Pro", breeding: "Colony Growth Is Part Of Siphon Pro",
    plans: "Siphon Free Keeps 1 Stocking Plan", cloud: "Cloud Backup Is Part Of Siphon Pro",
    insights: "Water Insights Are Part Of Siphon Pro",
  };
  function proWhy(d) {
    const el = $("prowhy"); if (!el) return;
    const t = (d && Object.prototype.hasOwnProperty.call(PRO_WHY, d.why) && PRO_WHY[d.why]) || "";
    el.textContent = t; el.classList.toggle("hidden", !t);
  }
  function proAsk(why) { proPreview(why ? { why } : null); proSheetOpen(); }
  function proPreview(d) {
    proWhy(d);
    const box = $("proshot"); if (!box) return;
    const ok = d && d.why === "journal" && typeof d.preview === "string" && /^data:image\/svg\+xml;charset=utf-8,/.test(d.preview);
    box.classList.toggle("hidden", !ok);
    $("proshotimg").src = ok ? d.preview : "";
    $("proshotcap").textContent = ok ? `${String(d.title || "Tank Journal").slice(0, 80)}: Page 1 Preview` : "";
  }
  // Phone Data → Tank Journal: every tank's record as a PDF (the card's popup; Siphon Free sees the Pro sheet)
  if ($("jnopen")) $("jnopen").addEventListener("click", () => {
    if (!startCard() || !card._jnOpen) { say("⚠️ The Tank Journal isn't ready yet. Try again in a moment.", "bad"); return; }
    if (window.SiphonPro.active) show("card");
    card._jnOpen("all", null);
  });
  $("proget").addEventListener("click", () => proAsk(null));
  $("proclose").addEventListener("click", () => proSheetClose());
  $("prosheet").addEventListener("click", (e) => { if (e.target === $("prosheet")) proSheetClose(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && !$("prosheet").classList.contains("hidden")) { e.preventDefault(); proSheetClose(); } });
  ["yearly", "monthly", "lifetime"].forEach((k) => $(`plan_${k}`).addEventListener("click", () => { proPlan = k; proSheetShow(); }));
  $("proplans").addEventListener("keydown", (e) => { // (a radio group: arrow keys move the pick)
    if (!["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(e.key)) return;
    const vis = ["yearly", "monthly", "lifetime"].filter((k) => !$(`plan_${k}`).classList.contains("hidden")), i = vis.indexOf(proPlan);
    if (i < 0) return; e.preventDefault(); proPlan = vis[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : vis.length - 1)) % vis.length]; proSheetShow(); $(`plan_${proPlan}`).focus();
  });
  const openOut = async (url, what) => {
    try { if (P.Browser && P.Browser.open) await P.Browser.open({ url }); else (window.__openUrl || ((u) => { window.open(u, "_blank", "noopener"); }))(url); }
    catch (e) { toast({ message: `⚠️ Couldn't Open ${what}: ${(e && e.message) || e}` }); }
  };
  $("promanage").addEventListener("click", () => manageSubs("promanage"));
  $("promanage2").addEventListener("click", () => manageSubs("promanage2"));
  // More → Siphon Pro → Upgrade To Lifetime: the Pro sheet on Lifetime (for a subscriber it lists only Lifetime)
  $("proupgrade").addEventListener("click", () => { if (tooSoon("proupgrade")) return; proPlan = "lifetime"; proAsk(null); });
  function manageSubs(id) {
    if (tooSoon(id)) return;
    // iPhone: Apple's own Manage Subscription screen, over the app; what changed there is asked for once it closes
    if (IOS && P.NativePurchases && P.NativePurchases.manageSubscriptions) {
      P.NativePurchases.manageSubscriptions().then(() => { if (billing) billing.check("manage"); }, (e) => toast({ message: `⚠️ Couldn't Open Subscriptions: ${(e && e.message) || e}. Open Settings, tap your name, then Subscriptions.` }));
      return;
    }
    // (an iPhone without the plugin's screen: Apple's subscriptions page)
    const url = IOS ? "https://apps.apple.com/account/subscriptions" : SiphonBilling.MANAGE(PRO_PKG); // the store's own subscription page for Siphon
    try { (window.__openUrl || ((u) => { window.location.href = u; }))(url); toast({ message: os(IOS ? "Opening The App Store: Subscriptions…" : "Opening Google Play: Subscriptions…") }); } catch (e) { toast({ message: `⚠️ Couldn't Open ${IOS ? "The App Store" : "Google Play"}: ${(e && e.message) || e}` }); }
  }
  $("proterms").addEventListener("click", () => { if (!tooSoon("proterms")) openOut(TERMS_URL, "The Terms Of Use"); });
  $("proprivacy").addEventListener("click", () => { if (!tooSoon("proprivacy")) openOut(PRIVACY_URL, "The Privacy Policy"); });
  $("probuy").addEventListener("click", async () => {
    if (tooSoon("probuy") || !billing) return;
    await billing.buy(proPlan); proSheetShow();
  });
  $("proredeem").addEventListener("click", async () => {
    if (tooSoon("proredeem") || !billing) return;
    $("proredeem").disabled = true;
    try { await billing.redeem(); } finally { $("proredeem").disabled = false; proSheetShow(); }
  });
  $("prorestore").addEventListener("click", async () => {
    if (tooSoon("prorestore") || !billing) return;
    $("prorestore").disabled = true;
    try { await billing.restore(); } finally { $("prorestore").disabled = false; proSheetShow(); }
  });
  // back online: check with Google Play again (a refund, or a pending payment that went through)
  window.addEventListener("online", () => { if (billing) billing.check("online"); });

  // ---- the species guide data (species-data.js): not loaded at start; the first page that reads the guide fetches it
  // (SpeciesData.need, species.js) and the card is drawn again once it's in. A few seconds after start, with the app
  // idle, it is fetched anyway, so tank pages' species links and tips are ready by the time someone looks (test5200).
  window.addEventListener("speciesready", () => { try { if (card && card._render) card._render(); } catch (e) {} });
  setTimeout(() => {
    const go = () => { try { const S = window.SpeciesData; if (S && S.need && !S.loaded) S.need(); } catch (e) {} };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(go, { timeout: 4000 }); else go();
  }, 3000);

  // ---- Phone Reminders: one local notification a day for the next 14 days, at the chosen time, from the card's dueSchedule().
  // Siphon Free: one daily summary of what's due ("3 Jobs Due Today: …", remFreePlan), no per-task reminders, no Log It or
  // Snooze. Siphon Pro: the per-task reminders below. When Pro ends, the free summary carries on (said once: freeSaid). ----
  const LN = P.LocalNotifications, REM = "fishroom/pref.reminders", REM_IDS = Array.from({ length: 14 }, (_, i) => ({ id: 7000 + i })), REM_NUDGE_ID = 7014; // (7014: the last one, remNudge)
  const remPref = () => {
    try { const v = JSON.parse(window.localStorage.getItem(REM) || "null") || {}; return { on: !!v.on, time: /^\d\d:\d\d$/.test(v.time) ? v.time : "09:00", wasPro: v.wasPro !== false, ...(v.freeSaid === true ? { freeSaid: true } : {}) }; } catch (e) { return { on: false, time: "09:00" }; }
  };
  // (wasPro: the reminders on now were set up or kept with Siphon Pro (missing: an older build, where only Pro had them);
  // false once Siphon Free turned them on or Pro has ended. freeSaid: Pro ended while they were on, and it was said that they
  // are now the free daily summary; cleared once Pro is back. An older build's proOff is dropped: Free has reminders now.)
  const remSave = (p) => { try { const { proOff, freeSaid, wasPro, ...rest } = p; window.localStorage.setItem(REM, JSON.stringify({ ...rest, ...(wasPro === false ? { wasPro: false } : {}), ...(freeSaid === true ? { freeSaid: true } : {}) })); return true; } catch (e) { return false; } };
  const remClock = (t) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const REM_PRO_FREE = "⭐ Pro Has Ended: Phone Reminders are now one daily summary. Log It and Snooze come back with Pro.";
  const remMsg = (e) => String((e && e.message) || e || "unknown error");
  let remChain = Promise.resolve(), remTimer = null, remBlocked = false, remWarned = false, remQueued = false;
  // Reminders are worked out only once the phone's data is read (remData) and Pro is known (remPro): before that a plan
  // would be empty or Free, and the reminders already set are left as they are
  let remData = false, remPro = false; proReady.then(() => { remPro = true; });
  // ---- Reminders you can act on (Siphon Pro, the native SiphonReminders plugin in the app): one notification per task,
  // bundled under the day's summary, with Log It (onto the widget's queue: widgetTake logs it, one code path, one Undo
  // toast) and Snooze (In 2 Hours / Tomorrow); a water test's button is Open. Settings (fishroom/pref.remopts): which
  // kinds remind, quiet days, one per task or one summary. Without the plugin (older shells) the daily summary below. ----
  const RN = P.SiphonReminders && P.SiphonReminders.set ? P.SiphonReminders : null, REM_OPTS = "fishroom/pref.remopts";
  const REM_KINDS = [["wc", "💧", "Water Changes"], ["topoff", "🚰", "Top Offs"], ["feed", "🍤", "Feeding"], ["gear", "🧽", "Gear"], ["dose", "💊", "Doses"], ["test", "🧪", "Tests"], ["treat", "🩹", "Treatments"], ["habit", "🔁", "Usual Rhythm"]];
  const REM_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], REM_DAYS_LONG = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
  const remOpts = () => {
    let v = {}; try { v = JSON.parse(window.localStorage.getItem(REM_OPTS) || "null") || {}; } catch (e) { v = {}; }
    const kinds = {}; REM_KINDS.forEach(([k]) => { kinds[k] = !(v.kinds && v.kinds[k] === false); });
    const quiet = Array.isArray(v.quiet) ? [...new Set(v.quiet.filter((n) => Number.isInteger(n) && n >= 0 && n < 7))].sort() : [];
    return { kinds, quiet, single: v.single === true };
  };
  const remOptsSave = (o) => { try { window.localStorage.setItem(REM_OPTS, JSON.stringify(o)); return true; } catch (e) { return false; } };
  // a backup's Phone Reminders (remindOut) put back on this phone: the plan is made again (and Android or iPhone asks, or
  // Phone Reminders says, when notifications are off here)
  function remindIn(r) {
    if (!r || typeof r !== "object") return;
    const p = remPref();
    remSave({ ...p, on: !!r.on, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) ? r.time : p.time, wasPro: !!(window.SiphonPro && window.SiphonPro.active) });
    if (r.opts && typeof r.opts === "object") {
      const kinds = {}; if (r.opts.kinds && typeof r.opts.kinds === "object") REM_KINDS.forEach(([k]) => { if (r.opts.kinds[k] === false) kinds[k] = false; });
      const quiet = Array.isArray(r.opts.quiet) ? [...new Set(r.opts.quiet.filter((n) => Number.isInteger(n) && n >= 0 && n < 7))].sort() : [];
      remOptsSave({ kinds, quiet, ...(r.opts.single === true ? { single: true } : {}) });
    }
    // (a restore with Phone Reminders on, on a phone never asked (a new phone, a reinstall): it asks for notifications
    // first, as Corkbark and Leaflitter do, so the reminders come back working, or Phone Reminders says Android blocks
    // them once the keeper said no: Duet E15 #3)
    if (r.on && LN && LN.checkPermissions && LN.requestPermissions) { remAskRestored(); return; }
    try { if (LN) { remShow(); remLater(); } } catch (e) {}
  }
  async function remAskRestored() {
    try { const p = await LN.checkPermissions(); if (p && /^prompt/.test(String(p.display))) await LN.requestPermissions(); } catch (e) { /* Phone Reminders says what the phone allows */ }
    try { remShow(); remLater(); } catch (e) {}
  }
  // which setting a summary line or a task belongs to ("" = always: supplies, rising levels, quarantine done)
  const remLineKind = (l) => (/^Water Changes? Due/.test(l) ? "wc" : /^Top Offs? Due/.test(l) ? "topoff" : /^Feeding Due/.test(l) ? "feed" : /^Gear Due|^Room Equipment Due| · Room Equipment$/.test(l) ? "gear" : /^Doses? Due/.test(l) ? "dose" : /^Tests? Due/.test(l) ? "test" : /^Treatments? Due/.test(l) ? "treat" : "");
  const remRowKind = (r) => { const k0 = String((r && r.key) || "").split("|")[0], k = k0 === "room" ? "gear" : k0; return ["wc", "topoff", "feed", "gear", "dose", "test", "treat"].includes(k) ? k : ""; };
  let remNext = 0, remDenied = false;
  // The plan the native side posts from: each of the next 14 days with something due, its reminder time (remind: false
  // on a quiet day: its tasks are still there for a snooze to check), the summary lines
  // and one task per thing due (card.widgetRows(date): today exactly the widget's rows, with the same log objects).
  const REM_GROUP_MAX = Number(window.SIPHON_REM_GROUP_MAX) > 0 ? Number(window.SIPHON_REM_GROUP_MAX) : 5; // (tests may raise it)
  function remPlan(p, now) {
    const o = remOpts(), [hh, mm] = p.time.split(":").map(Number);
    const atOf = (date) => { const [y, mo, da] = date.split("-").map(Number); return new Date(y, mo - 1, da, hh, mm, 0, 0); };
    const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const on = (k) => !k || o.kinds[k] !== false;
    const mkDay = (date, named) => {
      const at = atOf(date), lines = named.filter((l) => on(remLineKind(l)));
      let tasks = [];
      // (a task of a tank away that day says Sitter on the widget and Today: never a phone reminder, Away Dates)
      try { tasks = card.widgetRows ? card.widgetRows(date).filter((r) => !r.sitter && on(remRowKind(r))) : []; } catch (e) { tasks = []; }
      // the day each task became due: a Log It from an earlier day's reminder (queued, the app not opened yet) covers it
      tasks = tasks.map((r) => { const late = +r.late > 0 ? +r.late : 0; if (!late) return { ...r, due: date }; const d0 = atOf(date); d0.setDate(d0.getDate() - late); return { ...r, due: ymd(d0) }; });
      // more than REM_GROUP_MAX tasks due at once: the REM_GROUP_MAX most overdue get their own notification and the rest
      // are one "+N More Due Today" notification (more: N; Stephen, Jan 1 2027), never a pile of them (Log It for the rest
      // is on Today and the widget)
      let more = 0;
      if (tasks.length <= REM_GROUP_MAX) tasks = tasks.slice(0, 20);
      else { more = tasks.length - REM_GROUP_MAX; tasks = tasks.map((r, i) => [r, i]).sort((a, b) => (+b[0].late || 0) - (+a[0].late || 0) || a[1] - b[1]).slice(0, REM_GROUP_MAX).map(([r]) => r); }
      // remind: today too when its time has passed: the native side posts it only if an alarm was set for it (late, or
      // the phone was off), never at once just because reminders were turned on after the time
      return { date, at: at.getTime(), remind: !o.quiet.includes(at.getDay()) && lines.length > 0, title: "Siphon", lines, tasks, ...(more ? { more } : {}) };
    };
    const days = card.dueSchedule(14).slice(0, 14).map((d) => mkDay(d.date, Array.isArray(d.named) && d.named.length ? d.named.slice() : [d.text]));
    // Smart Reminders: the tasks with no schedule that are past their usual rhythm that day (card.habitSchedule) go on the
    // same day's reminder, never a notification of their own: up to 3 lines, then "+N More Past Their Usual". Each needs
    // Usual Rhythm on and its own kind on (a water change nudge follows Water Changes too).
    let habs = []; try { habs = card.habitSchedule ? card.habitSchedule(14) : []; } catch (e) { habs = []; }
    if (o.kinds.habit !== false) for (const hd of habs) {
      const items = (hd.items || []).filter((x) => on(x.kind) && x.text); if (!items.length) continue;
      const lines = items.slice(0, 3).map((x) => x.text).concat(items.length > 3 ? [`+${items.length - 3} More Past Their Usual`] : []);
      const e = days.find((d) => d.date === hd.date);
      if (e) { e.lines.push(...lines); e.remind = e.remind || !o.quiet.includes(new Date(e.at).getDay()); }
      else { const at = atOf(hd.date); days.push({ date: hd.date, at: at.getTime(), remind: !o.quiet.includes(at.getDay()), title: "Siphon", lines, tasks: [] }); }
    }
    // Supplies Low is only on today's entry: when today's reminder won't come (time passed, a quiet day), it goes on the
    // next reminder still to come (a day is made for it if nothing else is due), so a low supply always reaches one
    const todayStr = ymd(new Date(now)), t0 = days.find((d) => d.date === todayStr), supLine = t0 && t0.lines.find((x) => /^Suppl(y|ies) Low: /.test(x));
    if (supLine && !(t0.remind && t0.at > now)) {
      // the first day after today that isn't quiet (tomorrow, usually) or on a Whole Room trip (Away Dates), made into a
      // reminder day if nothing else is due
      const A = window.ARC && window.ARC.AWAY;
      for (let i = 1; i < 14; i++) {
        const t = new Date(now); t.setDate(t.getDate() + i); const date = ymd(t);
        if (o.quiet.includes(t.getDay())) continue;
        try { if (A && A.roomAwayOn && A.roomAwayOn(card, date)) continue; } catch (e) { /* no trips */ }
        const e = days.find((d) => d.date === date);
        if (e) { if (!e.lines.includes(supLine)) e.lines.push(supLine); e.remind = true; } else days.push({ date, at: atOf(date).getTime(), remind: true, title: "Siphon", lines: [supLine], tasks: [] });
        break;
      }
    }
    // zone: the time zone these "at"s were worked out in; on a phone that has since moved to another one (a trip), the
    // native side reads each date at this time in its new zone until the app sends a new plan (ReminderClock.dayAt)
    let zone = ""; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { zone = ""; }
    // a subscription that won't renew (cancelled, a trial turned off): no per-task reminder after the day it ends, even if
    // Siphon isn't opened again before then (the plan is only replaced when it is); from then on each day is the free daily
    // summary (no tasks: no Log It or Snooze), as Siphon Free gets
    let endAt = 0;
    try { const sub = billing && !billing.lifetime ? billing.sub : null; endAt = sub && sub.willCancel ? Date.parse(sub.renews) || 0 : 0; } catch (e) { endAt = 0; }
    const kept = days.filter((d) => (d.lines.length || d.tasks.length) && !(endAt && d.at >= endAt));
    const after = endAt ? remFreePlan(p, now).days.filter((d) => d.at >= endAt) : [];
    return { v: 1, pro: true, single: o.single, time: p.time, zone, made: now, ...(endAt ? { ends: endAt } : {}), days: kept.concat(after).sort((a, b) => (a.date < b.date ? -1 : 1)) };
  }
  // The plan covers 14 days from when Siphon was last opened (each open plans again). If it stays closed that long, the day
  // after the plan ends brings one last notification asking to open it, so reminders don't just stop without a word (E3 #1).
  const REM_NUDGE = "Open Siphon To Keep Reminders Coming: They're Planned 2 Weeks At A Time";
  // (its own notification, id 7014, beside the plan: the plan the native side posts from stays as it is)
  async function remNudgeSet(p) {
    try {
      await LN.cancel({ notifications: [{ id: REM_NUDGE_ID }] });
      if (!p || !LN.schedule) return;
      const [hh, mm] = p.time.split(":").map(Number), t = new Date(); t.setDate(t.getDate() + 14);
      await LN.schedule({ notifications: [{ id: REM_NUDGE_ID, title: "Siphon", body: REM_NUDGE, schedule: { at: new Date(t.getFullYear(), t.getMonth(), t.getDate(), hh, mm, 0, 0), allowWhileIdle: true }, isExactNotification: false }] });
    } catch (e) { /* the reminders themselves are set; this last one is a courtesy */ }
  }
  // Siphon Free: one summary a day at the chosen time, on each of the next 14 days with a task due (the same tasks as Today
  // and the widget, card.widgetRows(date); a tank away with the sitter is left out): "3 Jobs Due Today: 30% Water Change ·
  // Reef, Feed · Nano, Dose Easy Green · Reef". No tasks in the plan, so the native side posts the summary only, with no
  // Log It or Snooze (Android SiphonReminders.postDay: single; iOS ReminderSchedule.items: single, no category), and the
  // plan shape is the one both already take: pro (posting on), single, one entry per day.
  const REM_FREE_MAX = 4;
  function remFreeLine(rows) {
    const n = rows.length, names = rows.slice(0, REM_FREE_MAX).map((r) => `${r.title}${r.sub ? ` · ${r.sub}` : ""}`);
    return `${n} Job${n === 1 ? "" : "s"} Due Today: ${names.join(", ")}${n > REM_FREE_MAX ? `, +${n - REM_FREE_MAX} More` : ""}`;
  }
  function remFreePlan(p, now) {
    const [hh, mm] = p.time.split(":").map(Number), days = [];
    const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    // the choices made with Pro (fishroom/pref.remopts: kinds left out, quiet days) still apply when Pro has ended; Phone
    // Reminders says so and offers to clear them (remKeptShow; Duet E12 #5)
    const o = remOpts(), on = (k) => !k || o.kinds[k] !== false;
    // the day's lines that aren't tasks (Supplies Low / Expiring / Running Out, a level rising, a quarantine done): on the
    // summary too, as the card promises ("…or a supply runs low"; Duet E12 #4)
    const other = {};
    try { for (const d of card.dueSchedule ? card.dueSchedule(14) : []) { const named = Array.isArray(d.named) && d.named.length ? d.named : []; other[d.date] = named.filter((l) => remLineKind(l) === ""); } } catch (e) { /* tasks only */ }
    for (let i = 0; i < 14; i++) {
      const t = new Date(now); t.setDate(t.getDate() + i); const date = ymd(t), at = new Date(t.getFullYear(), t.getMonth(), t.getDate(), hh, mm, 0, 0);
      let rows = []; try { rows = card.widgetRows ? card.widgetRows(date).filter((r) => !r.sitter && on(remRowKind(r))) : []; } catch (e) { rows = []; }
      const extra = other[date] || [];
      if (rows.length || extra.length) days.push({ date, at: at.getTime(), remind: !o.quiet.includes(at.getDay()), title: "Siphon", lines: [...(rows.length ? [remFreeLine(rows)] : []), ...extra], tasks: [] });
    }
    // Supplies Low is only on today's entry: when today's summary won't come (time passed, a quiet day), it goes on the next
    // summary still to come (a day is made for it if nothing else is due), as Pro's plan does
    const todayS = ymd(new Date(now)), t0 = days.find((d) => d.date === todayS), supLine = t0 && t0.lines.find((x) => /^Suppl(y|ies) Low: /.test(x));
    if (supLine && !(t0.remind && t0.at > now)) {
      const A = window.ARC && window.ARC.AWAY;
      for (let i = 1; i < 14; i++) {
        const t = new Date(now); t.setDate(t.getDate() + i); const date = ymd(t);
        if (o.quiet.includes(t.getDay())) continue;
        try { if (A && A.roomAwayOn && A.roomAwayOn(card, date)) continue; } catch (e) { /* no trips */ }
        const e = days.find((d) => d.date === date), at = new Date(t.getFullYear(), t.getMonth(), t.getDate(), hh, mm, 0, 0);
        if (e) { if (!e.lines.includes(supLine)) e.lines.push(supLine); e.remind = true; } else days.push({ date, at: at.getTime(), remind: true, title: "Siphon", lines: [supLine], tasks: [] });
        break;
      }
      days.sort((x, y) => (x.date < y.date ? -1 : 1));
    }
    let zone = ""; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { zone = ""; }
    return { v: 1, pro: true, free: true, single: true, time: p.time, zone, made: now, days };
  }
  window.SiphonRemFreePlan = (p, now) => remFreePlan(p || remPref(), now || Date.now()); // (tests)
  function remOptsShow() {
    if (!RN) return;
    const o = remOpts(), p = remPref(), pro = window.SiphonPro.active;
    $("remopts").classList.toggle("hidden", !(pro && p.on && !remBlocked));
    // Siphon Free after Pro: the kinds left out and quiet days chosen with Pro still apply to the daily summary; said here,
    // with a way to clear them (the switches themselves are Pro's; Duet E12 #5)
    const kept = $("remkept");
    if (kept) {
      const offK = REM_KINDS.filter(([k]) => o.kinds[k] === false).map(([, , label]) => `No ${label}`), offD = o.quiet.length ? [`No Reminders On ${o.quiet.map((i) => REM_DAYS_LONG[i]).join(", ")}`] : [];
      const show = !pro && p.on && !remBlocked && (offK.length + offD.length) > 0;
      kept.classList.toggle("hidden", !show);
      if (show) $("remkepttext").textContent = `Your Choices From Siphon Pro Still Apply: ${[...offK, ...offD].join(" · ")}.`;
    }
    $("remkinds").innerHTML = REM_KINDS.map(([k, ic, label]) => `<button type="button" data-k="${k}" aria-pressed="${o.kinds[k] ? "true" : "false"}">${ic} ${label}</button>`).join("");
    $("remquiet").innerHTML = REM_DAYS.map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${o.quiet.includes(i) ? "true" : "false"}" aria-label="${REM_DAYS_LONG[i]}">${d}</button>`).join("");
    $("remquiethint").textContent = o.quiet.length ? `No Reminders On ${o.quiet.map((i) => REM_DAYS[i]).join(" · ")}: What's due waits for the next reminder.` : "Reminders come every day something is due.";
    for (const b of $("remstyle").querySelectorAll("button")) b.setAttribute("aria-pressed", String((b.dataset.v === "single") === o.single));
    $("remstylehint").textContent = o.single ? "One notification with the day's list." : `One notification per task with Log It And Snooze, bundled under the day's list. A day with more than ${REM_GROUP_MAX} due gets the ${REM_GROUP_MAX} most overdue and one +N More Due Today (Log It for the rest is on Today and the widget).`;
  }
  function remShow() {
    if (!LN) return;
    const p = remPref(), pro = window.SiphonPro.active;
    $("remcard").classList.remove("hidden");
    $("remtime").value = p.time;
    $("remtoggle").textContent = p.on && remBlocked ? "Allow Notifications" : p.on ? "Turn Off Phone Reminders" : "Turn On Phone Reminders";
    $("remtest").classList.toggle("hidden", !(p.on && !remBlocked));
    $("remoff").classList.toggle("hidden", !(p.on && remBlocked));
    // Siphon Free: what it gets (one daily summary) and what Pro adds, with a way to the Pro sheet
    $("remfree").textContent = p.freeSaid && p.on ? REM_PRO_FREE : "Siphon Free sends one summary a day of what's due. Siphon Pro sends a reminder for each task, with Log It and Snooze.";
    $("remfree").classList.toggle("hidden", pro);
    $("remgopro").classList.toggle("hidden", pro || window.SiphonPro.reason !== "play");
    if (RN) { $("remsettings").classList.toggle("hidden", !((p.on && remBlocked) || (!p.on && remDenied))); remOptsShow(); }
  }
  const remDay = (d) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  // Is Android letting Siphon show them, and when is the next one? Shown under the button; warns once per app start when
  // reminders are on but notifications are off (Android can turn them off, or the permission was never given).
  async function remStatus() {
    if (!LN) return;
    const p = remPref(), el = $("remstatus"), on = p.on;
    const say = (t) => { el.textContent = os(t); el.classList.toggle("hidden", !t); };
    if (!on) {
      remBlocked = false;
      // turned on, refused by Android, and allowed in Android settings since: they wanted them, so they're turned on now
      if (remDenied && RN) {
        try {
          const perm = await LN.checkPermissions();
          if (perm && perm.display === "granted") {
            remDenied = false;
            if (remSave({ ...p, on: true, wasPro: !!window.SiphonPro.active })) { remShow(); remApply(true); return; } // (not awaited: this may run inside remApply)
          }
        } catch (e) {}
      }
      remShow();
      say(remDenied ? "⚠️ Android blocked notifications for Siphon, so reminders can't show. Open Notification Settings, turn them on, and come back." : "");
      return;
    }
    try {
      const perm = await LN.checkPermissions();
      let st = null; if (RN && RN.status) { try { st = await RN.status(); } catch (e) { st = null; } }
      remBlocked = !perm || perm.display !== "granted" || !!(st && st.enabled === false);
      remShow();
      if (remBlocked) {
        say(RN ? "⚠️ Notifications are off for Siphon, so no reminders can show. Tap Allow Notifications or Open Notification Settings." : "⚠️ Notifications are off for Siphon, so no reminders can show. Tap Allow Notifications, or turn them on in Android Settings › Apps › Siphon › Notifications.");
        if (!remWarned) { remWarned = true; toast({ message: "⚠️ Phone Reminders Are On But Android Blocks Siphon's Notifications: See Phone Reminders In Siphon's Settings" }); }
        return;
      }
      let next;
      if (RN) next = st && +st.next > 0 ? new Date(+st.next) : remNext > 0 ? new Date(remNext) : undefined;
      else {
        const pend = ((await LN.getPending()) || {}).notifications || [];
        next = pend.filter((n) => n.id >= 7000 && n.id < 7014 && n.schedule && n.schedule.at).map((n) => new Date(n.schedule.at)).sort((a, b) => a - b)[0];
      }
      say(next ? `Next Reminder: ${remDay(next)} At ${remClock(`${String(next.getHours()).padStart(2, "0")}:${String(next.getMinutes()).padStart(2, "0")}`)}.` : "Nothing is due in the next 14 days, so no reminder is set yet.");
    } catch (e) { say(`⚠️ Couldn't Check Phone Reminders: ${remMsg(e)}`); }
  }
  // cancel ours, then schedule from the card. Quiet unless asked; any plugin error becomes one toast.
  function remApply(loud) {
    remChain = remChain.then(async () => {
      if (!LN) return;
      try {
        const p = remPref();
        const want = p.on, pro = !!window.SiphonPro.active;
        // nothing is cancelled until the new ones can be worked out (the card may still be starting, the data not read yet)
        if (p.on && (!remData || !remPro)) return;
        if (want && (!startCard() || !card.dueSchedule)) { if (loud) toast({ message: "⚠️ Couldn't Set Phone Reminders: Siphon is still starting. Try again." }); return; }
        // Siphon Pro ended (expired, refunded, cancelled) with reminders on: the per-task reminders stop (the plan below is
        // the free one: every one already set is cancelled) and the daily summary carries on; said once (freeSaid, until Pro
        // is back). A store build or Preview Free only: a build.json that couldn't be read (reason "") says nothing.
        if (p.on && !pro && window.SiphonPro.reason && p.wasPro) {
          remSave({ ...p, wasPro: false, freeSaid: true });
          // (after the store's own "Siphon Pro Has Ended" toast, when one is showing, so neither hides the other)
          const say = () => toast({ message: REM_PRO_FREE });
          if ($("toast").classList.contains("hidden")) say(); else setTimeout(say, 5000);
          try { remShow(); } catch (e) {}
          try { moreRows(); } catch (e) {} // (More: Daily Summary)
        } else if (pro && p.on && (p.freeSaid || !p.wasPro)) remSave({ ...p, wasPro: true, freeSaid: false });
        else if (!pro && !p.on && p.wasPro && window.SiphonPro.reason) remSave({ ...p, wasPro: false });
        await LN.cancel({ notifications: REM_IDS }); // (with the native reminders: the old daily ones from before, once)
        if (RN) await remNudgeSet(want ? p : null); // (builds with the native reminders: every store build since 1.0.4)
        if (RN) {
          const r = await RN.set({ plan: JSON.stringify(!want ? { v: 1, pro: false, days: [] } : pro ? remPlan(p, Date.now()) : remFreePlan(p, Date.now())) });
          remNext = want && r && +r.next > 0 ? +r.next : 0;
          if (want && loud) toast({ message: pro ? `✅ Phone Reminders On: ${remClock(p.time)} On Days Something Is Due` : `✅ Daily Summary On: ${remClock(p.time)} On Days Something Is Due` });
          return true;
        }
        if (!want) return true;
        const [hh, mm] = p.time.split(":").map(Number), now = Date.now(), list = [];
        const atOf = (date) => { const [y, mo, da] = date.split("-").map(Number); return new Date(y, mo - 1, da, hh, mm, 0, 0); };
        const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
        // (Siphon Free: the daily summary, "3 Jobs Due Today: …", one line a day)
        const sched = !pro ? remFreePlan(p, now).days.map((d) => ({ date: d.date, named: d.lines.slice() })) : card.dueSchedule(14).slice(0, 14).map((d) => ({ date: d.date, named: Array.isArray(d.named) && d.named.length ? d.named.slice() : [d.text] }));
        // Supplies Low is only on today's entry: when today's reminder time has passed (or nothing else is due today),
        // it goes on tomorrow's reminder instead, so a low supply always reaches a notification still to come
        const todayStr = ymd(new Date(now)), t0 = sched.find((d) => d.date === todayStr);
        const supLine = t0 && t0.named.find((x) => /^Suppl(y|ies) Low: /.test(x));
        if (supLine && atOf(todayStr).getTime() <= now) {
          const tm = new Date(now); tm.setDate(tm.getDate() + 1); const tom = ymd(tm);
          const e = sched.find((d) => d.date === tom);
          if (e) { if (!e.named.includes(supLine)) e.named.push(supLine); } else sched.splice(sched.indexOf(t0) + 1, 0, { date: tom, named: [supLine] });
        }
        sched.slice(0, 14).forEach((d) => {
          const at = atOf(d.date), day = Math.round((new Date(at.getFullYear(), at.getMonth(), at.getDate()) - new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate())) / 864e5);
          // names up to 3 tanks per kind; largeBody shows it all when Android folds a long line. Daily reminders are not
          // exact alarms (isExactNotification: false): no "Alarms & reminders" permission is asked for or needed
          const named = d.named;
          if (at.getTime() > now && day >= 0 && day < 14) list.push({ id: 7000 + day, title: "Siphon", body: named.join(" · "), largeBody: named.join("\n"), schedule: { at, allowWhileIdle: true }, isExactNotification: false });
        });
        if (list.length) await LN.schedule({ notifications: list });
        if (loud) toast({ message: pro ? `✅ Phone Reminders On: ${remClock(p.time)} On Days Something Is Due` : `✅ Daily Summary On: ${remClock(p.time)} On Days Something Is Due` });
        return true;
      } catch (e) { toast({ message: `⚠️ Couldn't Set Phone Reminders: ${remMsg(e)}` }); return false; }
      finally { await remStatus(); }
    });
    return remChain;
  }
  // ---- Home screen widget: widget/widget.json is what SiphonWidget.java shows (the same 14 days as the phone reminders,
  // so it stays right across midnight with the app closed); Siphon Free shows every task read-only, Pro ticks them off.
  // Written a moment after each change, a Pro change and each resume; the native side is then asked to redraw. ----
  let widgetTimer = null;
  async function widgetWrite() {
    if (!native || !P.Filesystem || !startCard() || !card.dueSchedule) return false;
    const days = card.dueSchedule(14).map((d) => ({ date: d.date, named: Array.isArray(d.named) && d.named.length ? d.named.slice() : [d.text] }));
    const ymdOf = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const t = new Date(); t.setDate(t.getDate() + 13);
    const until = ymdOf(t), pro = !!window.SiphonPro.active;
    // one row per thing due today (Pro: tap-twice check-off; Free: the first one, read-only) (rowsFor: the day they're for; a new day shows the list
    // without check-off until Siphon writes new rows)
    let rows = [];
    try { if (card.widgetRows) rows = card.widgetRows().slice(0, 300); } catch (e) { rows = []; } // all of them: the Tank widget looks up its own tank's
    // v2 (test150): the Tank and Water widgets' tanks (name, water change dates, last tests with targets, warnings; insights
    // Pro only). Old fields stay as they were, so an older widget still reads the file.
    let tanks = [];
    try { if (card.widgetTanks) tanks = card.widgetTanks().slice(0, 300); } catch (e) { tanks = []; }
    try { await widgetPhotos(tanks); } catch (e) {} // a photo that can't be copied just leaves that tank without one
    try {
      await P.Filesystem.writeFile({ path: "widget/widget.json", directory: "DATA", encoding: "utf8", recursive: true, data: JSON.stringify({ v: 2, made: Date.now(), pro, until, days, rowsFor: ymdOf(new Date()), rows, tanks }) });
      if (P.SiphonWidget && P.SiphonWidget.refresh) await P.SiphonWidget.refresh();
      return true;
    } catch (e) { return false; } // the widget keeps its last list; nothing the person did failed
  }
  // The Tank widget shows the tank's own photo (test153): the newest one of each live tank (photos stay on this phone,
  // in IndexedDB) is copied, made smaller (640 px on its long side), to widget/photo_<id>.jpg, and the tank's entry
  // gets photo (that path) and photoAt. A copy is written again only when the newest photo changes.
  const widgetPhotoAt = {};
  async function widgetShrink(data) {
    // an image the WebView can decode is made smaller; anything else is copied as it is (when it isn't huge)
    try {
      if (typeof window.createImageBitmap === "function") {
        const blob = await (await fetch(data)).blob(), bmp = await window.createImageBitmap(blob);
        const k = Math.min(1, 640 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
        const g = cv.getContext("2d"); if (g) { g.drawImage(bmp, 0, 0, cv.width, cv.height); return cv.toDataURL("image/jpeg", 0.82); }
      }
    } catch (e) { /* the original below */ }
    return data.length < 1500000 ? data : null;
  }
  async function widgetPhotos(tanks) {
    const PH = window.ARC && window.ARC.photos;
    if (!PH || !PH.available || !PH.available()) return;
    for (const t of tanks.slice(0, 24)) {
      let list = null; try { list = await PH.list(PH.tankKey(t.id)); } catch (e) { list = null; }
      const top = Array.isArray(list) ? list.slice().sort((a, b) => (+b.at || 0) - (+a.at || 0))[0] : null;
      if (!top || typeof top.data !== "string" || !/^data:image\/(jpeg|png|webp|gif);base64,/.test(top.data)) continue;
      const file = `widget/photo_${String(t.id).replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 60)}.jpg`;
      if (widgetPhotoAt[file] !== top.at) {
        const small = await widgetShrink(top.data); if (!small) continue;
        await P.Filesystem.writeFile({ path: file, directory: "DATA", recursive: true, data: small.slice(small.indexOf(",") + 1) });
        widgetPhotoAt[file] = top.at;
      }
      t.photo = file; t.photoAt = +top.at || 0;
    }
  }
  // Rows ticked on the widget (Pro) are logged here when Siphon opens or comes back, with the date they were ticked,
  // the same entries the tank's buttons make, and one toast with Undo. A water test row opens that tank's test form.
  let widgetTaking = null;
  function widgetTake() {
    if (widgetTaking) return widgetTaking;
    widgetTaking = (async () => {
      if (!native || !P.SiphonWidget || !P.SiphonWidget.takeQueue || !startCard() || !card.widgetLog) return;
      // Pro isn't known until build.json is read: wait for it (at most 8 s) before taking the queue, so no tick is refused by mistake
      if (!(await Promise.race([proReady.then(() => true), new Promise((res) => setTimeout(() => res(false), 8000))]))) return;
      let got; try { got = await P.SiphonWidget.takeQueue(); } catch (e) { return; }
      let q = [], open = null;
      try { q = JSON.parse((got && got.queue) || "[]"); } catch (e) { q = []; }
      try { open = got && got.open ? JSON.parse(got.open) : null; } catch (e) { open = null; }
      if (!Array.isArray(q)) q = [];
      // Siphon Free: a Log It from a reminder or the widget can only have been made while the phone still showed Siphon Pro's
      // Log It (Free's summary and widget have none): Pro ended before Siphon was opened (a cancelled plan's last day, a
      // refund), and the phone said "Logged ✓", so it is logged (Duet E12 #2). Siri's Mark Done stays Pro.
      const siriQ = q.filter((it) => it && it.from === "siri");
      if (q.length && !window.SiphonPro.active && siriQ.length) { q = q.filter((it) => !(it && it.from === "siri")); toast({ message: "⚠️ Not Logged: Mark Done With Siri Comes With Siphon Pro" }); }
      if (q.length) {
        const ids = [], done = [], bad = [], retry = [], nothing = [];
        for (const it of q) {
          const row = (it && it.row) || {}, what = String(row.title ? `${row.sub ? `${row.sub} · ` : ""}${row.title}` : row.text || "Widget Task");
          let r; try { r = await card.widgetLog(row, it && it.date, it && it.at); } catch (e) { r = { ok: false, error: (e && e.message) || String(e) }; }
          if (r && r.ok) { if (r.id) ids.push(r.id); done.push(what); }
          else if (r && r.nothing) nothing.push(what); // (logged meanwhile: Duet E12 #3)
          else { bad.push(`${what} (${(r && r.error) || "Not Saved"})`); if (!r || !r.refused) retry.push(it); }
        }
        // not saved (storage full, a failed write): back on the widget's list, ticked, to log on the next open
        let kept = false;
        if (retry.length && P.SiphonWidget.putBack) { try { await P.SiphonWidget.putBack({ queue: JSON.stringify(retry) }); kept = true; } catch (e) {} }
        const siri = q.every((it) => it && it.from === "siri"); // (a Siphon Pro "Mark Done" said to Siri on iPhone)
        const rem = q.every((it) => it && it.from === "reminder"); // (Log It on a phone reminder: test4520)
        const okMsg0 = !done.length ? "" : siri ? `✅ Logged From Siri: ${done.join(" · ")}` : rem ? `✅ Logged From Reminder: ${done.join(" · ")}` : `✅ Logged From Widget: ${done.join(" · ")}`;
        const noneMsg = nothing.length ? `${okMsg0 ? "" : "✅ "}Nothing To Log: ${nothing.join(" · ")} ${nothing.length === 1 ? "Isn't" : "Aren't"} Due Now (Already Logged)` : "";
        const okMsg = [okMsg0, noneMsg].filter(Boolean).join(" · ");
        if (bad.length) {
          toast({ message: `${okMsg ? `${okMsg} · ` : ""}⚠️ Not Logged: ${bad.join(" · ")}${kept ? " · Still Waiting On The Widget: Siphon Tries Again Next Time It Opens" : ""}` });
          if (ids.length && card._toastUndo) setTimeout(() => card._toastUndo(okMsg, "todo.fish_log", ids), 6000); // Undo for the ones that did log
        }
        else if (ids.length && card._toastUndo) card._toastUndo(okMsg, "todo.fish_log", ids);
        else if (okMsg) toast({ message: okMsg });
        if (card._render) card._render();
      }
      if (open && typeof open.shortcut === "string") shortcutGo(open); // a home screen shortcut, quick action or Siri
      else if (open && open.today === true && APPL) navGo("today"); // the Today widget's header, Next Up or a reminder: Today
      if (open && typeof open.shortcut === "string") { /* (a shortcut opens only its own place) */ }
      else if (open && open.pro === true && !window.SiphonPro.active) { try { show("card"); } catch (e) {} proAsk("widget"); } // the Free widget's footer
      else if (open && open.tank && card.widgetOpen) { try { show("card"); } catch (e) {} card.widgetOpen(open.tank, open.open); }
      widgetLater();
    })().finally(() => { widgetTaking = null; });
    return widgetTaking;
  }
  window.SiphonWidgetTake = widgetTake; // (tests)
  // Shortcuts (tests 880-889): Android's long-press shortcuts, iPhone quick actions and Siri leave the widget's open note
  // as {shortcut: "wc" | "feed" | "test" | "today", tank?}; anything else is dropped with a toast, never guessed at.
  function shortcutGo(o) {
    const kind = String(o.shortcut || "").slice(0, 12), tank = typeof o.tank === "string" && /^[\w.:-]{1,80}$/.test(o.tank) ? o.tank : "";
    try { show("card"); } catch (e) {}
    if (kind === "today") { if (APPL) navGo("today"); return { ok: true, how: "today" }; }
    if (!startCard() || !card.shortcutOpen) return { ok: false, error: "Not Ready" };
    try { return card.shortcutOpen(kind, tank); } catch (e) { toast({ message: `⚠️ Couldn't Open That Shortcut: ${(e && e.message) || e}` }); return { ok: false, error: String((e && e.message) || e) }; }
  }
  window.SiphonShortcutGo = shortcutGo; // (tests)
  // iPhone: a tap on a widget or a notification can arrive just after the app is back in front (once the take running now is done)
  if (IOS && P.SiphonWidget && P.SiphonWidget.addListener) P.SiphonWidget.addListener("widgetOpen", () => { Promise.resolve(widgetTaking).then(widgetTake, widgetTake); });
  function widgetLater() { if (!native) return; clearTimeout(widgetTimer); widgetTimer = setTimeout(() => { widgetTimer = null; widgetWrite(); }, 1500); }
  window.SiphonWidgetWrite = widgetWrite; // (tests)
  // Every change (a log, Undo, an edit, a delete, a restore), Pro coming or going, open and resume: the reminders are worked
  // out again at once (no timer: a phone that locks or kills Siphon a second after a log still gets the new plan). Several
  // changes in a row make one new plan: one is queued at a time, and it reads the data when its turn comes.
  function remLater() {
    try { widgetLater(); } catch (e) {}
    if (!LN || remQueued) return;
    remQueued = true; clearTimeout(remTimer); remTimer = null;
    remChain.then(() => { remQueued = false; return remApply(false); });
  }
  // Siphon going to the background (or swiped away) with a change not handed over yet: hand it over now, so a water
  // change logged just before closing doesn't still ring tonight (and the widget shows it ticked)
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    if (widgetTimer) { clearTimeout(widgetTimer); widgetTimer = null; Promise.resolve().then(widgetWrite).catch(() => {}); }
    if (remTimer) { clearTimeout(remTimer); remTimer = null; remApply(false); }
  });
  if (native && P.App && P.App.addListener) P.App.addListener("pause", () => { if (widgetTimer) { clearTimeout(widgetTimer); widgetTimer = null; Promise.resolve().then(widgetWrite).catch(() => {}); } });
  if (LN) {
    remShow();
    $("remtoggle").addEventListener("click", async () => {
      if (tooSoon("remtoggle")) return;
      const p = remPref();
      if (p.on && remBlocked) { // on, but Android blocks them: ask again (Android may only point to its settings now)
        let ok = false;
        try { const r = await LN.requestPermissions(); ok = !!r && r.display === "granted"; } catch (e) { toast({ message: `⚠️ Couldn't Ask For Notifications: ${remMsg(e)}` }); return; }
        if (!ok) { toast({ message: "⚠️ Android Still Blocks Them: Open Android Settings › Apps › Siphon › Notifications And Turn Them On" }); await remStatus(); return; }
        await remApply(true); return;
      }
      if (p.on) {
        if (!remSave({ ...p, on: false })) { toast({ message: "⚠️ Couldn't Change That On This Phone" }); return; }
        remShow(); if (await remApply(false)) toast({ message: "✅ Phone Reminders Off" }); return;
      }
      let granted = false;
      try { const r = await LN.requestPermissions(); granted = !!r && r.display === "granted"; } catch (e) { toast({ message: `⚠️ Couldn't Set Phone Reminders: ${remMsg(e)}` }); return; }
      if (!granted) {
        if (RN) { remDenied = true; if (/^\d\d:\d\d$/.test($("remtime").value)) remSave({ ...p, time: $("remtime").value }); await remStatus(); toast({ message: "⚠️ Android Blocked Notifications For Siphon: Tap Open Notification Settings, Turn Them On, And Come Back" }); return; }
        toast({ message: "⚠️ Notifications Are Off For Siphon: Open Android Settings › Apps › Siphon › Notifications And Turn Them On, Then Tap Again" }); return;
      }
      remDenied = false;
      if (!remSave({ ...p, on: true, wasPro: !!window.SiphonPro.active, freeSaid: false, time: $("remtime").value || p.time })) { toast({ message: "⚠️ Couldn't Change That On This Phone" }); return; }
      remShow(); await remApply(true);
    });
    $("remtime").addEventListener("change", async () => {
      const p = remPref(), t = /^\d\d:\d\d$/.test($("remtime").value) ? $("remtime").value : p.time;
      if (!remSave({ ...p, time: t })) { toast({ message: "⚠️ Couldn't Change That On This Phone" }); return; }
      if (p.on) await remApply(true); else toast({ message: `✅ Reminder Time Saved: ${remClock(t)}` });
    });
    // Siphon Free: Log It and Snooze on each task come with Pro
    $("remgopro").addEventListener("click", () => { if (tooSoon("remgopro")) return; document.dispatchEvent(new CustomEvent("siphon-pro", { detail: { why: "reminders" } })); });
    // blocked by Android: reminders can still be turned off here (then nothing warns any more)
    $("remoff").addEventListener("click", async () => {
      if (tooSoon("remoff")) return;
      if (!remSave({ ...remPref(), on: false })) { toast({ message: "⚠️ Couldn't Change That On This Phone" }); return; }
      if (await remApply(false)) toast({ message: "✅ Phone Reminders Off" });
    });
    // notifications can be switched off from the notification shade without the app pausing: check again when it's shown
    document.addEventListener("visibilitychange", () => { if (!document.hidden) remStatus(); });
    window.addEventListener("focus", () => remStatus());
    // a test notification a few seconds from now: proves Android shows Siphon's notifications on this phone
    $("remtest").addEventListener("click", async () => {
      try {
        const perm = await LN.checkPermissions();
        if (!perm || perm.display !== "granted") { await remStatus(); toast({ message: "⚠️ Notifications Are Off For Siphon: Tap Allow Notifications" }); return; }
        if (RN && RN.test) await RN.test();
        else await LN.schedule({ notifications: [{ id: 7099, title: "Siphon", body: "Test Reminder: Phone Reminders work on this phone.", schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true }, isExactNotification: false }] });
        toast({ message: "✅ Test Reminder Coming In 5 Seconds" });
      } catch (e) { toast({ message: `⚠️ Couldn't Send A Test Reminder: ${remMsg(e)}` }); }
    });
    if (RN) {
      // Android's notification settings for Siphon (refused, or turned off there)
      $("remsettings").addEventListener("click", async () => {
        if (tooSoon("remsettings")) return;
        try { await RN.openSettings(); toast({ message: "✅ Opening Android's Notification Settings For Siphon" }); } catch (e) { toast({ message: `⚠️ Couldn't Open Android Settings: ${remMsg(e)}. Open Settings › Apps › Siphon › Notifications.` }); }
      });
      if ($("remkeptclear")) $("remkeptclear").addEventListener("click", () => { if (!remOptsSave({ kinds: {}, quiet: [], ...(remOpts().single ? { single: true } : {}) })) { toast({ message: "⚠️ Couldn't Change That On This Phone" }); return; } remOptsShow(); toast({ message: "✅ The Daily Summary Covers Everything, Every Day" }); remApply(false); });
      const optSave = (o, msg) => { if (!remOptsSave(o)) { toast({ message: "⚠️ Couldn't Change That On This Phone" }); return; } remOptsShow(); toast({ message: msg }); remApply(false); };
      $("remkinds").addEventListener("click", (e) => {
        const b = e.target.closest("button[data-k]"); if (!b || tooSoon(`remk${b.dataset.k}`)) return;
        const o = remOpts(), k = b.dataset.k, label = (REM_KINDS.find((x) => x[0] === k) || [])[2] || "These";
        o.kinds[k] = !o.kinds[k];
        optSave(o, o.kinds[k] ? `✅ ${label}: Reminders On` : `✅ ${label}: No Reminders`);
      });
      $("remquiet").addEventListener("click", (e) => {
        const b = e.target.closest("button[data-d]"); if (!b || tooSoon(`remd${b.dataset.d}`)) return;
        const o = remOpts(), d = +b.dataset.d, was = o.quiet.includes(d);
        if (!was && o.quiet.length >= 6) { toast({ message: "⚠️ Leave At Least One Day For Reminders, Or Turn Them Off" }); return; }
        o.quiet = was ? o.quiet.filter((x) => x !== d) : [...o.quiet, d].sort();
        optSave(o, was ? `✅ Reminders On ${REM_DAYS_LONG[d]} Again` : `✅ No Reminders On ${REM_DAYS_LONG[d]}`);
      });
      $("remstyle").addEventListener("click", (e) => {
        const b = e.target.closest("button[data-v]"); if (!b || tooSoon("remstyle")) return;
        const o = remOpts(), single = b.dataset.v === "single";
        if (o.single === single) { toast({ message: single ? "✅ Already One Summary Notification A Day" : "✅ Already One Notification Per Task" }); return; }
        o.single = single;
        optSave(o, single ? "✅ One Summary Notification A Day" : "✅ One Notification Per Task, With Log It And Snooze");
      });
      // Log It tapped while Siphon is open: logged here once the notification's Undo time is over (one Undo toast)
      // (one timer, restarted by each tap: a later tap's "Tap To Undo" is never taken from under it)
      let remTakeTimer = null;
      if (RN.addListener) { try { RN.addListener("reminderQueued", (ev) => { clearTimeout(remTakeTimer); remTakeTimer = setTimeout(() => { try { widgetTake(); } catch (e) {} }, ((ev && +ev.undoMs) || 6000) + 1000); }); } catch (e) {} }
    } else if (LN.addListener) {
      // an older shell without SiphonReminders: its one daily summary (several tanks, no buttons) opens Today when tapped
      try { LN.addListener("localNotificationActionPerformed", (ev) => { const id = +(ev && ev.notification && ev.notification.id); if (id >= 7000 && id < 7014 && APPL) navGo("today"); }); } catch (e) {}
    }
    setTimeout(() => remLater(), 2500); // app start: again a moment later (the card has drawn its data by then)
  }

  // ---- Send Feedback: an email to the developer with the build and phone filled in (hidden until an address is set) ----
  const FEEDBACK_EMAIL = String(window.SIPHON_FEEDBACK_EMAIL || "").trim();
  let buildInfo = null;
  $("fbcard").classList.toggle("hidden", !FEEDBACK_EMAIL);
  $("fbaddr").textContent = FEEDBACK_EMAIL ? `No email app? Write to ${FEEDBACK_EMAIL}` : "";
  let fbAt = -Infinity;
  $("feedback").addEventListener("click", () => {
    if (performance.now() - fbAt < 3000) return; // a double tap opens the email app once
    fbAt = performance.now();
    const ua = navigator.userAgent || "", android = (/Android ([\d.]+)/.exec(ua) || [])[1] || "?", model = (/Android [\d.]+; ([^;)]+)/.exec(ua) || [])[1] || "?";
    const b = buildInfo ? `Build ${buildInfo.number} (${String(buildInfo.commit).slice(0, 7)}${buildInfo.store === "play" ? ", Google Play" : IOS ? ", iPhone" : ", test build"})` : "Build: unknown";
    const pr = problems().slice(-10);
    const body = `What happened, or what would you like?\n\n\n---\nSiphon ${b}\n${IOS ? IOS.phone(ua, navigator.maxTouchPoints) : `Android ${android} · ${model}`}\n${plural(store.counts().tanks, "tank")} · ${plural(store.counts().log, "log entry", "log entries")}${pr.length ? `\n\nRecent problems on this phone (delete these lines if you'd rather not send them):\n${pr.map((x) => `${x.t} · ${x.m}`).join("\n")}` : ""}`;
    const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(`Siphon Feedback (${buildInfo ? `Build ${buildInfo.number}` : "Build ?"})`)}&body=${encodeURIComponent(body)}`;
    window.__lastMailto = url;
    try { (window.__openUrl || ((u) => { window.location.href = u; }))(url); toast({ message: "✉️ Opening Your Email App…" }); }
    catch (e) { toast({ message: `⚠️ Couldn't Open An Email App: Write To ${FEEDBACK_EMAIL}` }); }
  });

  // ---- Report A Problem (problems.js, tests 400-409): the form, exactly what will be sent, then the person's own email
  // app or Android's share sheet (nothing is ever sent by the app itself); the one-time "closed unexpectedly" toast ----
  function probEnv(b) {
    if (!probLog || !b || typeof b !== "object") return;
    probLog.env({ build: Number.isFinite(+b.number) && +b.number > 0 ? String(+b.number) : "", commit: String(b.commit || ""), store: b.store === "play" ? "play" : IOS || b.store === "ios" ? "ios" : "test" });
  }
  if (probLog) {
    probForm = PR.mountForm({
      doc: document, log: probLog, email: FEEDBACK_EMAIL, toast,
      onOpen: () => { hideToast(); overlayInert(); }, onClose: () => { overlayInert(); }, // (the toast would cover the buttons)
      async emailApp(text, name, subject) {
        const PS = P.SiphonProblems;
        if (native && PS && PS.email && P.Filesystem) {
          const w = await P.Filesystem.writeFile({ path: `reports/${name}`, data: text, directory: "CACHE", encoding: "utf8", recursive: true });
          const body = text.length > 4000 ? `${text.slice(0, 4000)}\n…\n(The whole report is in the attached file.)` : text;
          await PS.email({ to: FEEDBACK_EMAIL, subject, body, path: w.uri });
          return;
        }
        const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.length > 6000 ? `${text.slice(0, 6000)}\n…\n(Shortened: use Copy Details for the whole report.)` : text)}`;
        window.__lastMailto = url;
        (window.__openUrl || ((u) => { window.location.href = u; }))(url);
      },
      async share(text, name, subject) {
        if (native && P.Share && P.Filesystem) {
          const w = await P.Filesystem.writeFile({ path: `reports/${name}`, data: text, directory: "CACHE", encoding: "utf8", recursive: true });
          try { await P.Share.share({ title: subject, files: [w.uri], dialogTitle: "Send The Report With" }); }
          catch (e) { if (/cancel/i.test(String((e && e.message) || e))) return "cancelled"; throw e; }
          return "shared";
        }
        if (navigator.share) {
          try { await navigator.share({ title: subject, text }); } catch (e) { if (e && e.name === "AbortError") return "cancelled"; throw e; }
          return "shared";
        }
        throw new Error("No sharing on this phone");
      },
      copy: (text) => (window.ARC && window.ARC.copyText ? Promise.resolve(window.ARC.copyText(text)) : navigator.clipboard.writeText(text)),
    });
  }
  // Siphon is showing: if the app dies now (not closed or put away), the next start knows
  const probAlive = () => { if (PR) PR.setAlive(window.localStorage, !document.hidden); };
  const probAway = () => { if (PR) PR.setAlive(window.localStorage, false); if (probLog) probLog.save(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) probAway(); else probAlive(); });
  window.addEventListener("pagehide", probAway);
  // (Android pausing the app, e.g. the Activity going away for a fold or a restart, is put away, not a crash; resume shows again)
  if (native && P.App && P.App.addListener) { P.App.addListener("pause", probAway); P.App.addListener("resume", probAlive); }
  // iPhone: swiping Siphon away in the app switcher ends it before it is ever in the background, so out of focus already counts as put away
  if (IOS && P.App && P.App.addListener) P.App.addListener("appStateChange", (s) => { if (s && s.isActive === false) probAway(); else probAlive(); });
  let probStarted = false;
  async function probStart() {
    if (!probLog || probStarted) return;
    probStarted = true;
    try { await probLog.load(); } catch (e) {}
    probLog.migrate(window.localStorage);
    const PS = P.SiphonProblems;
    try {
      if (PS && PS.info) { const i = await PS.info(); probLog.env({ os: String((i && i.os) || ""), android: String((i && i.android) || ""), sdk: String((i && i.sdk) || ""), model: String((i && i.model) || "") }); }
      else { const ua = navigator.userAgent || ""; probLog.env({ android: (/Android ([\d.]+)/.exec(ua) || [])[1] || "", model: (/Android [\d.]+; ([^;)]+)/.exec(ua) || [])[1] || "" }); }
    } catch (e) {}
    let crash = null;
    try {
      if (PS && PS.takeCrash) { const r = await PS.takeCrash(); crash = r && r.crash ? JSON.parse(r.crash) : null; }
      else crash = await PR.phoneStorage(window).takeCrash();
    } catch (e) { crash = null; }
    const c = PR.crashEntry(crash);
    if (c) probLog.note("native", c.msg, c.stack, { t: c.t, v: c.version });
    else if (probLeft) probLog.note("stopped", os("Siphon Stopped While It Was Open (No Details From Android)"));
    probAlive();
    if (c || probLeft) setTimeout(() => probOffer(0), 2500); // after the start-up messages and Quick Tips had their turn
  }
  // one calm toast, once the start-up messages are done and nothing sits on top
  function probOffer(tries) {
    const busy = !$("toast").classList.contains("hidden") || !$("tips").classList.contains("hidden") || !$("prosheet").classList.contains("hidden") || (window.SiphonSheetImport && window.SiphonSheetImport.isOpen()) || document.hidden;
    if (busy && tries < 20) { setTimeout(() => probOffer(tries + 1), 1500); return; }
    toast({ message: "Siphon closed unexpectedly last time · Report it?", duration: 12000, action: { text: "Report", action: () => probForm && probForm.open() } });
  }

  // ---- Privacy Policy (Phone Data footer): the same page the Play listing links to, in the in-app browser ----
  const PRIVACY_URL = "https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html";
  const TERMS_URL = "https://stephenevans0906.github.io/ha-animal-room-cards/terms.html";
  $("privacy").addEventListener("click", async () => {
    if (tooSoon("privacy")) return;
    try {
      if (P.Browser && P.Browser.open) await P.Browser.open({ url: PRIVACY_URL });
      else (window.__openUrl || ((u) => { window.open(u, "_blank", "noopener"); }))(PRIVACY_URL);
      toast({ message: "🔒 Opening The Privacy Policy…" });
    } catch (e) { toast({ message: `⚠️ Couldn't Open The Privacy Policy: ${(e && e.message) || e}` }); }
  });

  // ---- update check: is there a newer test build on GitHub? ----
  const RELEASE_API = "https://api.github.com/repos/StephenEvans0906/ha-animal-room-cards/releases/tags/app-latest";
  const APK_URL = "https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/app-latest/fish-room.apk";
  let lastUpdateCheck = 0;
  const HTTP_TIMEOUT = 15000; // ms: native HTTP connect / read timeout
  async function checkUpdate() {
    if (playBuild || !native || !P.CapacitorHttp || !buildNo || Date.now() - lastUpdateCheck < 6 * 3600000) return;
    lastUpdateCheck = Date.now();
    try {
      const r = await P.CapacitorHttp.request({ url: RELEASE_API, method: "GET", headers: { Accept: "application/vnd.github+json" }, connectTimeout: HTTP_TIMEOUT, readTimeout: HTTP_TIMEOUT });
      const rel = typeof r.data === "string" ? JSON.parse(r.data) : r.data;
      const m = r.status === 200 && rel && /Test build (\d+)/.exec(rel.body || "");
      const hasApk = rel && Array.isArray(rel.assets) && rel.assets.some((a) => a.name === "fish-room.apk");
      if (m && hasApk && Number(m[1]) > buildNo) {
        $("update").textContent = `⬆️ Update Available: Build ${m[1]} (Tap To Install)`;
        $("update").classList.remove("hidden");
      }
    } catch (e) { lastUpdateCheck = 0; /* offline: try again next time */ }
  }
  $("update").addEventListener("click", () => {
    if (P.Browser) P.Browser.open({ url: APK_URL }).catch((e) => toast({ message: `⚠️ Couldn't open the download: ${(e && e.message) || e}` }));
    toast({ message: "Downloading the update. Open it from the notification to install." });
  });
  // ---- store updates and What's New (app/www/appupdate.js; tests 3130-3149): store builds only, never a test build ----
  let appInfo = null;
  const AU = window.AppUpdate && native ? window.AppUpdate.create({
    app: "siphon", name: "Siphon",
    store: () => (IOS ? "ios" : buildInfo && buildInfo.store === "play" ? "play" : null),
    version: async () => { if (!appInfo && P.App && P.App.getInfo) appInfo = await P.App.getInfo(); return appInfo && appInfo.version; },
    ids: () => ({ package: (appInfo && appInfo.id) || "app.siphon.tanks", iosId: "6851736963" }),
    http: P.CapacitorHttp ? (url, ms) => P.CapacitorHttp.request({ url, method: "GET", headers: { Accept: "application/json" }, connectTimeout: ms, readTimeout: ms }) : null,
    notes: () => fetch("whatsnew.json").then((r) => r.json()),
    toast: (m) => toast({ message: m }),
    open: async (url) => { if (P.Browser && P.Browser.open) await P.Browser.open({ url }); else (window.__openUrl || ((u) => { window.open(u, "_blank", "noopener"); }))(url); },
    busy: () => store.isEmpty() || kitLook || !!document.querySelector("#prosheet:not(.hidden),#tips:not(.hidden),#probsheet:not(.hidden),#sheetimp:not(.hidden)") || !!(card && card._state && (card._state.modal || card._state.celebrate || card._state.coach != null)) || !!(sitter && sitter.isOpen()),
    hasData: () => !store.isEmpty(),
    backup: async () => { await autoBackup(true).catch(() => {}); if (folder && folder.health && (folder.health() || {}).where) await folder.run("app", true).catch(() => {}); },
    exportData: async () => {
      const save = window.ARC && window.ARC.saveFile; if (!save) throw new Error("sharing works in the phone app");
      const d = new Date(), name = `siphon-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
      const msg = await save({ name, text: autoDoc(), mime: "application/json" });
      return msg === "Not Shared" ? msg : `Exported ${name}`;
    },
    colors: { bg: "#0b1a26", card: "#13293a", fg: "#e8f2f8", muted: "#9fb6c6", accent: "#3fb6e0", onAccent: "#05131c" },
  }) : null;
  window.SiphonUpdate = AU; // (tests)
  let auWait = 2; // starts once build.json is read and the phone's data is loaded
  const auGo = () => { if (--auWait === 0 && AU) AU.start().catch(() => {}); };
  proReady.then(() => setTimeout(auGo, 0)); // (build.json read or failed)
  const canSignIn = !!(native && !IOS && window.HAAuth && P.Browser && P.App && P.CapacitorHttp);
  // Native requests have a timeout of their own (connect and read), and this one backs it up: a request that never
  // answers ends with a clear message, so a sync can't stay "busy" until the app is restarted.
  const http = async ({ url, method, form }) => {
    let timer;
    const late = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("It took too long to answer (timed out)")), HTTP_TIMEOUT + 5000); });
    try {
      const r = await Promise.race([P.CapacitorHttp.request({ url, method, headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, data: form, connectTimeout: HTTP_TIMEOUT, readTimeout: HTTP_TIMEOUT }), late]);
      return { status: r.status, data: r.data };
    } finally { clearTimeout(timer); }
  };
  let auth = null, haBusy = false, confirmOut = false, signoutArmed = -Infinity, owner = false;
  const readJson = async (f) => { try { const t = await store.backend.read(f); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
  // The sign-in is kept encrypted (Android Keystore) when that plugin is there; the plain file is only a fallback.
  const SS = native ? P.SecureStoragePlugin : null, SS_KEY = "ha-auth";
  const saveAuth = async (a) => {
    auth = a ? { ...a, savedAt: Date.now() } : null;
    const text = auth ? JSON.stringify(auth) : "";
    if (SS) {
      try {
        if (auth) await SS.set({ key: SS_KEY, value: text });
        else {
          try { await SS.remove({ key: SS_KEY }); }
          catch (e) { let still = false; try { still = !!(await SS.get({ key: SS_KEY })).value; } catch (e2) { still = false; } if (still) await SS.set({ key: SS_KEY, value: "" }); }
        }
        await store.backend.write(HAAuth.AUTH_FILE, "");
        return;
      } catch (e) { SS.remove({ key: SS_KEY }).catch(() => {}); /* keystore trouble: use the file, and don't leave an older copy behind */ }
    }
    await store.backend.write(HAAuth.AUTH_FILE, text);
  };
  async function loadAuth() {
    const file = await readJson(HAAuth.AUTH_FILE);
    if (SS) {
      let v = null;
      try { v = JSON.parse((await SS.get({ key: SS_KEY })).value); } catch (e) { v = null; }
      if (v && !v.refresh) v = null;
      // both there (a save fell back to the file once): the later one is the real one
      if (v && file && file.refresh && (file.savedAt || 0) > (v.savedAt || 0)) v = null;
      if (v) { if (file) await store.backend.write(HAAuth.AUTH_FILE, "").catch(() => {}); return v; }
      if (file && file.refresh) { await saveAuth(file); return auth; } // move a plain sign-in into encrypted storage
    }
    return file && file.refresh ? file : null;
  }
  const hostOf = (base) => { try { return new URL(base).host; } catch (e) { return base; } };
  function haView(v) {
    $("ha_out").classList.toggle("hidden", v !== "out");
    $("ha_wait").classList.toggle("hidden", v !== "wait");
    $("ha_in").classList.toggle("hidden", v !== "in");
    if (v !== "in") { confirmOut = false; $("ha_signout").textContent = "Sign Out"; }
  }
  if (!canSignIn) { $("ha_signin").disabled = true; $("ha_hint").textContent = "Sign-in works in the phone app (not in this browser preview)."; }

  // ---- two-way sync (step 6) ----
  let syncing = false, syncTimer = null, lastOk = null, shownSig = null;
  const clock = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  function syncLine(text) { $("syncline").textContent = text; $("syncline").classList.toggle("hidden", !text); }
  // A change made in the card: sync it a few seconds later (several quick taps make one sync).
  function changedOnPhone() {
    render();
    try { if (folder) folder.changed(); } catch (e) {}
    try { remLater(); } catch (e) {}
    if (syncing || !auth) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => haSync(), 4000);
  }
  function planText(r) {
    const c = r.counts, toHA = FishSync.describeLists(c.byList.toHA), toPh = FishSync.describeLists(c.byList.toPhone);
    const lines = [r.phoneWins && r.counts.kept != null ? `Home Assistant will be changed to match this restored phone, but nothing is removed from it${c.kept ? `: ${plural(c.kept, "record")} Home Assistant has that the backup doesn't (logged on another device since) ${c.kept === 1 ? "is" : "are"} copied to this phone` : ""}. This is what it will do:` : r.phoneWins ? "Home Assistant will be changed to match this phone. This is what it will do:" : r.first ? "First sync. This is what it will do:" : "This sync would remove more than usual. Check it's what you expect:"];
    lines.push(`• Home Assistant: ${toHA || "no changes"}`);
    lines.push(`• This phone: ${toPh || "no changes"}`);
    if (c.markers) lines.push(`• ${plural(c.markers, "removed item")} copied across`);
    if (c.conflicts) lines.push(`• ${plural(c.conflicts, "record")} changed on both sides: the newer edit wins`);
    if (r.plan.notes.length) lines.push(`• Left alone: ${r.plan.notes.join("; ")}`);
    if (r.plan.cleaned && r.plan.cleaned.length) lines.push(`• Cleaned: ${r.plan.cleaned.join("; ")}`);
    if (r.lost) lines.unshift("⚠️ Some data that was on this phone is missing. This sync would copy it back from Home Assistant.");
    lines.push("If it changes or removes anything on this phone, a copy of the phone is saved first." + (r.phoneWins ? " Home Assistant's old copy is saved on this phone before anything is removed from it." : ""));
    return lines.join("\n");
  }
  // A sync that changed records on either side can leave a livestock number that no longer matches its log (both sides logged on one row).
  // The scripts recount every row from the log; the corrected tanks go out with the next sync. Quiet unless it fails.
  // the phone's livestock rows before a sync: the recount gives back a row (or its starting number) the sync lost
  let recountResync = 0; // when the follow-up sync was asked for (it counts for a minute, even if that sync fails early)
  // (and the rows removed on the phone, gone, so a removal the sync lost stays removed)
  function rowsNow() {
    const rows = [], gone = {}, goneAt = {};
    for (const it of store.lists.tanks) {
      try {
        const t = JSON.parse(it.description);
        for (const row of t.livestock || []) if (row && typeof row === "object" && row.base) rows.push({ tank: t.id, row });
        if (Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone;
        if (t.goneAt && typeof t.goneAt === "object") goneAt[t.id] = t.goneAt;
      } catch (e) {}
    }
    return { rows, gone, goneAt };
  }
  // "Recount owed": written before a sync applies its changes, cleared only after fish_recount worked. A sync that is cut
  // off (the network drops, the app is killed) or a recount that fails leaves it there, and the next sync or app start
  // recounts even when nothing changed. It keeps the phone's rows as they were before that sync.
  const OWED_FILE = "recount-owed.json";
  const owedWrite = async (before) => {
    if (await readJson(OWED_FILE)) return; // an older one is still owed: it keeps the older rows
    await store.backend.write(OWED_FILE, JSON.stringify({ at: Date.now(), rows: (before && before.rows) || [], gone: (before && before.gone) || {}, goneAt: (before && before.goneAt) || {} }));
  };
  async function recountAfterSync(r, before) {
    const again = Date.now() - recountResync < 60000; recountResync = 0; // a recount right after a follow-up sync doesn't start another
    try {
      if (!r || r.status !== "done" || !local) return;
      const byList = (r.counts && r.counts.byList) || {}, n = (o) => Object.values(o || {}).some((v) => v && (typeof v === "object" ? Object.values(v).some(Boolean) : v));
      const owed = await readJson(OWED_FILE);
      if (!owed && !r.changedPhone && !n(byList.toHA) && !n(byList.toPhone)) return;
      if (owed) before = owed;
      const res = await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_recount", service_data: { rows: (before && before.rows) || [], gone: (before && before.gone) || {}, goneAt: (before && before.goneAt) || {} }, return_response: true }); // goes through the same queue as every other write
      const out = res && res.response;
      if (!out || !out.ok) throw new Error((out && out.error) || "no answer");
      await store.backend.write(OWED_FILE, "").catch(() => {}); // done: nothing is owed any more
      // the recount changed numbers here: send them to Home Assistant soon, so the dashboard shows them too
      if (out.changed && out.changed.length && !again) { recountResync = Date.now(); clearTimeout(syncTimer); syncTimer = setTimeout(() => haSync(), 4000); }
      // rows the recount brought back, kept, removed or renamed: said, never silent
      if (out.notes && out.notes.length) toast({ message: `↩️ After Sync: ${out.notes.join(" · ")}`, duration: 8000 });
    } catch (e) {
      noteProblem(`Recount after sync failed: ${(e && e.message) || e}`);
      toast({ message: "⚠️ Counts Not Rechecked After Sync: Tap Sync Now To Try Again" });
    }
  }
  // app start with nothing to sync (not signed in): a recount still owed from an earlier sync is done now
  async function owedRecount() {
    if (!local || !(await readJson(OWED_FILE))) return;
    await recountAfterSync({ status: "done", counts: {}, changedPhone: false }, null);
  }
  // the phone's photos and Home Assistant's media folder (its siphon folder, card/photosync.js): what went, in one line, or ""
  async function photoSync(conn) {
    const PS = window.PhotoSync, PH = window.ARC && window.ARC.photos;
    if (!PS || !PH || !PH.available() || !P.CapacitorHttp || !auth) return "";
    const r = await PS.run({ app: "siphon", call: (m) => conn.call(m), http: PS.capHttp(P.CapacitorHttp, () => auth), store: PS.arcStore(PH, "siphon"), state: PS.fileState(store.backend), haId: hostOf(auth.base) });
    if ((r.got || r.removedPhone) && card) { card._phNewest = Object.create(null); if (card._render) card._render(); widgetLater(); }
    return PS.summary(r);
  }
  async function haSync({ manual = false, approve = false } = {}) {
    if (!auth || haBusy) return;
    // an automatic sync (resume, a change in the card, a timer) never replaces a plan that is waiting for the person's OK
    if (!manual && !approve && !$("sync_plan").classList.contains("hidden")) return;
    // sample tanks must never reach Home Assistant
    if (store.lists.tanks.some((x) => { try { return JSON.parse(x.description).sample === true; } catch (e) { return false; } })) {
      const why = kitTanks().length ? "Remove The Sample Tank First" : "Clear The Sample Tanks First";
      if (manual) toast({ message: `⚠️ Not Synced: ${why}` });
      $("ha_status").textContent = `Not Synced: ${why}`; return;
    }
    const a0 = auth; let signedOut = () => auth === null || auth.refresh !== a0.refresh;
    haBusy = true; $("ha_check").disabled = true; $("sp_go").disabled = true;
    clearTimeout(syncTimer);
    haView("in");
    $("ha_status").textContent = `Syncing with ${hostOf(auth.base)}…`;
    syncLine("⏳ Syncing With Home Assistant…");
    try {
      // signing out while a renewal is on its way must not bring the sign-in back
      const renew = async () => { const n = await HAAuth.refresh(http, a0); if (signedOut()) throw new Error("Signed out."); await saveAuth(n); };
      if (!HAAuth.fresh(auth)) await renew();
      let conn;
      try { conn = await HAAuth.connect(window.WebSocket, auth.base, auth.access); }
      catch (e) {
        // the access token can be refused early (the phone's clock moved): renew it once before giving up
        if (!e || e.code !== "rejected") throw e;
        await renew();
        conn = await HAAuth.connect(window.WebSocket, auth.base, auth.access);
      }
      try {
        const user = await conn.call({ type: "auth/current_user" });
        syncing = true;
        let r; const rowsBefore = rowsNow();
        try {
          r = await FishSync.runSync({ conn, store, lock: lockRun, review: !approve, approved: approve ? shownSig : null, stop: signedOut, beforeWrite: () => owedWrite(rowsBefore) });
          if (r.status === "stopped") return;
          if (r.changedPhone && local) local.notify();
          // an order marked Arrived on two phones: the extra arrival was removed (said, never silent)
          if (r.deduped && r.deduped.length) {
            const n = r.deduped.filter((x) => x.type === "added").length || r.deduped.length;
            noteProblem(`Sync removed ${r.deduped.length} doubled order ${r.deduped.length === 1 ? "entry" : "entries"}: ${r.deduped.map((x) => `${x.type} ${x.what} ${x.count}`).join("; ")}`);
            toast({ message: `↩️ After Sync: ${n === 1 ? "An Order Was" : `${n} Orders Were`} Marked Arrived On Two Phones: The Extra ${n === 1 ? "Arrival Was" : "Arrivals Were"} Removed`, duration: 8000 });
          }
          showRestore();
        } finally { syncing = false; }
        await recountAfterSync(r, rowsBefore);
        render();
        $("ha_status").innerHTML = `<span class="good">✅ Connected</span> to ${esc(hostOf(auth.base))} as ${esc((user && user.name) || "you")}${conn.ha_version ? ` · Home Assistant ${esc(conn.ha_version)}` : ""}`;
        const h = FishStore.countsOf(r.ha);
        $("h_tanks").textContent = h.tanks; $("h_log").textContent = h.log; $("h_sup").textContent = h.supplies;
        if (signedOut()) return;
        if (r.status === "review") {
          shownSig = r.sig;
          $("sp_text").textContent = (approve ? "Things changed since you looked. Here's the new plan:\n" : "") + planText(r);
          $("sync_plan").classList.remove("hidden");
          $("ha_detail").textContent = `In Home Assistant: ${h.activeTanks} Active, ${h.archivedTanks} Archived · ${plural(h.deleted, "removed item")}. Nothing has changed yet.`;
          syncLine("⚠️ Sync Is Waiting For Your OK (Tap Here)");
          if (manual) say("Sync is waiting for your OK below. Nothing has changed yet.", "warn");
          return;
        }
        $("sync_plan").classList.add("hidden");
        // photos, on the same connection (card/photosync.js, docs/launch/roomapps-photosync.md): never fails the sync, says
        // what didn't go ("📷 3 Photos Not Sent: …") and tries it again next time
        const pics = await photoSync(conn).catch(() => "");
        const toHA = FishSync.describeLists(r.counts.byList.toHA), toPh = FishSync.describeLists(r.counts.byList.toPhone);
        // records Home Assistant sent that Siphon left alone or cleaned are said here too, not only in a review
        const odd = (r.plan && Array.isArray(r.plan.notes) ? r.plan.notes : []), oddTxt = odd.length ? ` ⚠️ Left alone: ${odd.join("; ")}.` : "";
        const fixed = (r.plan && Array.isArray(r.plan.cleaned) ? r.plan.cleaned : []), fixedTxt = fixed.length ? ` Cleaned: ${fixed.join("; ")}.` : "";
        const did = (toHA || toPh || r.counts.markers ? `Last sync: Home Assistant ${toHA || "no changes"}; this phone ${toPh || "no changes"}.` : "Last sync: nothing to change.") + oddTxt + fixedTxt + (pics ? ` ${pics}.` : "");
        if (r.left.length) {
          $("ha_detail").textContent = `${did} ⚠️ Still different after syncing: ${r.left.join(", ")}. Tap Sync Now to try again.`;
          syncLine("⚠️ Sync Didn't Finish (Tap Here)");
          if (manual) say(`⚠️ Sync didn't finish: ${r.left.join(", ")} still differ. Tap Sync Now to try again.`, "bad");
        } else {
          lastOk = Date.now();
          $("ha_detail").textContent = `${did} Synced ${clock(lastOk)}. In Home Assistant: ${h.activeTanks} Active, ${h.archivedTanks} Archived · ${plural(h.deleted, "removed item")}.`;
          syncLine(`✅ Synced With Home Assistant ${clock(lastOk)}`);
          if (manual) say(`✅ Synced. ${did.replace("Last sync: ", "")}`, "ok");
        }
      } finally { conn.close(); }
    } catch (e) {
      if (signedOut()) { /* signed out while this was running: nothing to report */ }
      else if (e && e.code === "rejected") {
        await saveAuth(null).catch(() => {});
        // the next sign-in may be a different or rebuilt Home Assistant: it must show its plan first
        if (window.FishSync) await lockRun(() => store.backend.write(SyncFiles.STATE_FILE, "")).catch(() => {});
        haView("out"); syncLine("⚠️ Signed Out Of Home Assistant (Tap Here)");
        say(`⚠️ ${e.message}`, "bad");
      } else if (e && e.code === "unreadable") {
        // Home Assistant answered, but with lists that aren't lists of records: nothing was changed on either side
        $("ha_status").textContent = "⚠️ Home Assistant Sent Lists Siphon Can't Read: Nothing Changed";
        syncLine("⚠️ Not Synced: Home Assistant Sent Lists Siphon Can't Read (Tap Here)");
        if (manual) say("⚠️ Home Assistant Sent Lists Siphon Can't Read: Nothing Changed", "bad");
      } else {
        const msg = (e && e.message) || String(e);
        $("ha_status").textContent = `⚠️ ${msg.replace(/[.!?\s]+$/, "")}. Your phone data still works, and syncs when Home Assistant is back.`;
        syncLine(`⚠️ Not Synced${lastOk ? ` Since ${clock(lastOk)}` : ""}: Can't Reach Home Assistant (Tap Here)`);
        if (manual) say(`⚠️ Couldn't sync: ${msg}`, "bad");
      }
    } finally { haBusy = false; $("ha_check").disabled = false; $("sp_go").disabled = false; }
  }
  $("sp_go").addEventListener("click", () => haSync({ manual: true, approve: true }));
  $("sp_no").addEventListener("click", () => { $("sync_plan").classList.add("hidden"); syncLine("⚠️ Not Synced: Waiting For Your OK (Tap Here)"); say("Sync skipped. Nothing changed.", "ok"); });
  $("syncline").addEventListener("click", () => { if (!keepMsg) $("msg").className = "msg hidden"; keepMsg = false; show("data", "sync"); });
  setInterval(() => { if (auth && !document.hidden && $("sync_plan").classList.contains("hidden")) haSync(); }, 120000);

  $("ha_signin").addEventListener("click", async () => {
    if (!canSignIn) return;
    let base;
    try { base = HAAuth.normalizeBase($("ha_url").value); } catch (e) { say(`⚠️ ${e.message}`, "bad"); return; }
    $("ha_url").value = base;
    const state = HAAuth.randomState();
    try {
      $("ha_signin").disabled = true;
      const clientId = HAAuth.pickClientId ? await HAAuth.pickClientId(http) : HAAuth.CLIENT_ID;
      await store.backend.write(HAAuth.PENDING_FILE, JSON.stringify({ state, base, clientId, at: Date.now() }));
      haView("wait");
      $("msg").className = "msg hidden";
      $("ha_signin").disabled = false;
      await P.Browser.open({ url: HAAuth.authorizeUrl(base, state, clientId) });
    } catch (e) { $("ha_signin").disabled = false; haView("out"); say(`⚠️ Couldn't open the sign-in page: ${(e && e.message) || e}`, "bad"); }
  });
  $("ha_cancel").addEventListener("click", async () => {
    await store.backend.write(HAAuth.PENDING_FILE, "");
    haView("out"); say("Sign-in cancelled. Nothing changed.", "ok");
  });
  $("ha_check").addEventListener("click", () => haSync({ manual: true }));
  // 📷 Photo Sync: On / Off (this phone only; tanks and the log keep syncing either way)
  async function photoButton() {
    const PS = window.PhotoSync, b = $("ha_photos"); if (!b) return;
    if (!PS || !(window.ARC && window.ARC.photos)) { b.classList.add("hidden"); return; }
    const off = await PS.isOff(PS.fileState(store.backend));
    b.textContent = PS.offLabel(off); b.setAttribute("aria-pressed", off ? "false" : "true"); b.classList.remove("hidden");
  }
  if ($("ha_photos")) {
    photoButton().catch(() => {});
    $("ha_photos").addEventListener("click", async () => {
      const PS = window.PhotoSync; if (!PS) return;
      try { const off = await lockRun(() => PS.setOff(PS.fileState(store.backend), $("ha_photos").getAttribute("aria-pressed") === "true")); await photoButton(); toast({ message: PS.offToast(off) }); }
      catch (e) { toast({ message: `⚠️ Couldn't Change Photo Sync: ${(e && e.message) || "Try Again"}` }); }
    });
  }
  $("ha_signout").addEventListener("click", async () => {
    if (!confirmOut) { confirmOut = true; signoutArmed = performance.now(); $("ha_signout").textContent = "Tap Again To Sign Out"; return; }
    if (performance.now() - signoutArmed < 500) return; // a double tap is not the confirmation
    const was = auth;
    $("ha_signout").disabled = true;
    try {
      auth = null; // a sync that's running sees this and stops reporting
      clearTimeout(syncTimer);
      let revoked = true;
      try { await HAAuth.revoke(http, was); } catch (e) { revoked = false; }
      // after any sync or save that's in the middle of writing
      await lockRun(async () => {
        await saveAuth(null);
        if (window.FishSync) await store.backend.write(SyncFiles.STATE_FILE, "");
      });
      syncLine(""); $("sync_plan").classList.add("hidden");
      haView("out");
      say(revoked ? "Signed out of Home Assistant. Phone data is unchanged." : "Signed out on this phone, but Home Assistant couldn't be reached to cancel the sign-in. Remove the Siphon (github.io) sign-in under your profile → Refresh Tokens in Home Assistant.", revoked ? "ok" : "warn");
    } catch (e) {
      auth = was;
      say(`⚠️ Couldn't sign out: ${(e && e.message) || e}. Try again.`, "bad");
    } finally { $("ha_signout").disabled = false; confirmOut = false; if (auth) $("ha_signout").textContent = "Sign Out"; }
  });

  // Home Assistant sends the browser back to the app with a one-time code.
  // remembered across a reload of the page too, so an already-used link isn't reported as a failed sign-in
  let started = null; const HANDLED_KEY = "fishroom-links";
  const handled = { has: (u) => { try { return (JSON.parse(sessionStorage.getItem(HANDLED_KEY)) || []).includes(u); } catch (e) { return false; } },
    add: (u) => { try { const l = JSON.parse(sessionStorage.getItem(HANDLED_KEY)) || []; l.push(u); sessionStorage.setItem(HANDLED_KEY, JSON.stringify(l.slice(-5))); } catch (e) { /* no session storage: in-memory below */ } mem.add(u); } };
  const mem = new Set();
  async function haCallback(url) {
    if (started) await started.catch(() => {}); // not before the saved sign-in has been read
    if (!owner) return; // the Home Assistant link is hidden: a link from outside does nothing
    if (!url || mem.has(url) || handled.has(url)) return; // Android can hand over the same link twice (and again after a reload)
    handled.add(url);
    let cb;
    try { cb = HAAuth.parseCallback(url); } catch (e) {
      // only a link for the sign-in in progress (same state) can end it: any other app's link is ignored
      const p0 = await readJson(HAAuth.PENDING_FILE), st = new URLSearchParams(url.slice(url.indexOf("?") + 1 || url.length)).get("state");
      if (!p0 || !st || p0.state !== st) return;
      await store.backend.write(HAAuth.PENDING_FILE, ""); show("data", "sync"); haView("out"); say(`⚠️ ${e.message}`, "bad"); return;
    }
    if (!cb) return;
    if (P.Browser && P.Browser.close) P.Browser.close().catch(() => {});
    show("data", "sync");
    const pend = await readJson(HAAuth.PENDING_FILE);
    if (pend && pend.state !== cb.state && Date.now() - pend.at <= 15 * 60000) return; // another sign-in's link: the one in progress stays
    await store.backend.write(HAAuth.PENDING_FILE, "");
    if (!pend || pend.state !== cb.state || Date.now() - pend.at > 15 * 60000) {
      haView(auth ? "in" : "out");
      if (!pend && auth) return; // an old link seen again after it was already used
      say("⚠️ That sign-in didn't start from this app, or it took too long. Tap Sign In again.", "bad");
      return;
    }
    try {
      const tokens = await HAAuth.exchangeCode(http, pend.base, cb.code, Date.now(), pend.clientId || HAAuth.CLIENT_ID);
      // a sign-in where none was saved (a new install, or Android restored the app's data): whatever the sync memory
      // says belongs to some earlier link, so the first sync shows its plan
      const fresh = !auth;
      await saveAuth(tokens);
      if (fresh && window.FishSync) await lockRun(() => store.backend.write(SyncFiles.STATE_FILE, ""));
      say("✅ Signed in to Home Assistant.", "ok");
      await haSync();
    } catch (e) { haView("out"); say(`⚠️ ${(e && e.message) || e}`, "bad"); }
  }
  // the app handles Back itself (goBack below), so the cards must not add browser-history entries for popups
  window.ARC = window.ARC || {}; window.ARC.appBack = true;
  // Android back button: step back inside the app (inline edit -> popup -> Phone Data -> card) before leaving it.
  function goBack() {
    if (AU && AU.isBlocked()) return false; // Update Required: Back leaves the app
    if (AU && AU.back()) return true; // What's New (the card or the list)
    if (window.ARC && window.ARC.OWNSP && window.ARC.OWNSP.isOpen()) return window.ARC.OWNSP.back(); // Add Your Own Species (its email text first, then the form)
    if (sitter && sitter.isOpen()) return sitter.back(); // the Pet Sitter Sheet sits over everything (closing saves what was typed)
    if (window.ARC && window.ARC.AWAY && window.ARC.AWAY.isOpen()) return window.ARC.AWAY.back(); // Away Dates (its form first, then the screen)
    if (probForm && probForm.isOpen()) return probForm.close(); // Report A Problem sits over everything
    if (window.SiphonSheetImport && window.SiphonSheetImport.isOpen()) return window.SiphonSheetImport.back(); // then the import
    // Quick Tips, then the Pro sheet (they sit over everything), then Money's period sheet, then the card's popups
    if (!$("prosheet").classList.contains("hidden") && !$("tips").classList.contains("hidden")) { proSheetClose(); return true; }
    if (!$("tips").classList.contains("hidden")) { closeTips(); return true; }
    if (!$("prosheet").classList.contains("hidden")) { proSheetClose(); return true; }
    if (card && !$("cardview").classList.contains("hidden")) {
      // the app layout: its overflow menu and the Log sheet sit over everything in the card
      if (card._appBack && card._appBack(1)) return true;
      const st = card._state || {}, mb = st.modal === "money" && st.moneySheet && card.shadowRoot && card.shadowRoot.getElementById("mperbtn");
      if (mb) { mb.click(); return true; }
      if (card._pv) { card._phClose(); return true; } // the full-screen photo viewer first
      if (window.ARC.photoTL && window.ARC.photoTL.back(card)) return true; // the Photo Timeline's viewer / Before & After
      if (card._onbBack && card._onbBack()) return true; // First Five Minutes: a step back in the setup, the tour or its moment closed
      const R = card.shadowRoot;
      const tap = (id) => { const b = R && R.getElementById(id); if (!b) return false; card._viaBack = true; try { b.click(); } finally { card._viaBack = false; } return true; };
      for (const id of ["lecancel", "edcancel", "mvcancel", "plhistclose"]) if (tap(id)) return true;
      // a tank page on Water, Livestock or Log goes to Overview first; then the page closes (back to its list)
      if (card._appBack && card._appBack(2)) return true;
      // a page opened from More goes back to More
      if (moreBack && st.modal === moreBack.modal && R && R.getElementById("close")) { const g = moreBack.grp; moreBack = null; tap("close"); navGo("more"); if (g) moreGo(g); return true; }
      moreBack = null;
      if (tap("close")) return true;
      // then Tanks or Money go to Today, and Back on Today leaves the app
      if (card._appBackTab && card._appBackTab()) return true;
      return false;
    }
    if (!$("dataview").classList.contains("hidden") && APPL && moreGrp) { moreGo(""); return true; } // a More screen: back to More's list
    if (!$("dataview").classList.contains("hidden") && startCard()) { if (APPL) navGo("tanks", true); else show("card"); return true; }
    return false;
  }
  // Escape on a keyboard (an iPad's, a Chromebook's) is Back while a popup is open, step by step as Back is (the card's own
  // Escape asks this first: cards/shared.js _tapWatch); APPKIT.closing() puts focus back on what opened a popup that closed
  // (accessibility audit, test5650)
  const kitClosing = () => { if (window.APPKIT && APPKIT.closing) APPKIT.closing(); };
  window.ARC.appEscape = () => { if (!(window.APPKIT && APPKIT.topModal && APPKIT.topModal())) return false; kitClosing(); return goBack(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && window.ARC.appEscape()) e.preventDefault(); });
  if (native && P.App && P.App.addListener) {
    // Back on the main screen asks first: "Press Back Again To Leave", and a second Back within 2 s leaves. Any tap, or a
    // Back that goes somewhere, starts over (test6151)
    let leaveAt = 0;
    document.addEventListener("click", () => { leaveAt = 0; }, true);
    P.App.addListener("backButton", () => {
      kitClosing();
      if (goBack()) { leaveAt = 0; return; }
      if (!leaveAt || Date.now() - leaveAt > 2000) { leaveAt = Date.now(); toast({ message: "Press Back Again To Leave", duration: 2000 }); return; }
      leaveAt = 0;
      (P.App.minimizeApp ? P.App.minimizeApp() : P.App.exitApp()).catch(() => {}); // like other apps: back on the main screen leaves
    });
  }

  // iPhone: a swipe from the left edge is Back, step by step like Android's (it never leaves the app)
  if (IOS && P.App && P.App.toggleEdgeGestureHandler) {
    P.App.toggleEdgeGestureHandler({ enabled: true }).catch(() => {});
    P.App.addListener("edgeGesture", (g) => { if (g && g.phase === "commit" && g.swipeEdge === "left" && g.progress > 0.25) { kitClosing(); goBack(); } });
  }

  // ---- the Home Assistant link is the owner's feature: hidden until 7 taps on the build line (signing in still needs
  // the owner's own Home Assistant login, which is what protects the data) ----
  const OWNER_FILE = "owner.json";
  function showOwner() {
    $("hacard").classList.toggle("hidden", !owner);
    $("imp_title").textContent = owner ? "Import From Home Assistant" : "Restore A Backup";
    $("imp_text").textContent = owner ? "On the Siphon page in Home Assistant, tap Export, then Full Backup. Download it, or tap Copy and paste it here."
      : "Have a backup? Choose the file, or paste its text here. To make one, open Siphon on the other phone and tap Export in More → Backup & Restore.";
    if (!owner) $("syncline").classList.add("hidden");
  }
  // (an iPhone build never has the Home Assistant link, whatever a file restored from somewhere else says)
  async function loadOwner() { const o = IOS ? null : await readJson(OWNER_FILE).catch(() => null); owner = !!(o && o.unlocked); showOwner(); }
  async function setOwner(on) { if (IOS) return; await store.backend.write(OWNER_FILE, on ? JSON.stringify({ unlocked: true }) : ""); owner = on; showOwner(); }
  let taps = 0, tapTimer = null;
  $("build").addEventListener("click", () => {
    // Google Play builds don't offer it (Stephen, 2026-12-22): a Play phone already linked keeps its link and sync
    if ((playBuild || !buildRead) && !owner) return; // (taps before build.json is read count for nothing)
    clearTimeout(tapTimer); tapTimer = setTimeout(() => { taps = 0; }, 3000);
    if (++taps < 7) return;
    taps = 0;
    if (!owner) {
      setOwner(true).then(() => { say("✅ Home Assistant link shown.", "ok"); if (APPL) moreGo("sync"); $("hacard").scrollIntoView({ block: "start" }); }, (e) => say(`⚠️ Couldn't save that: ${(e && e.message) || e}`, "bad"));
      return;
    }
    if (auth) { say("Sign out of Home Assistant first, then the link can be hidden again.", "warn"); return; }
    setOwner(false).then(() => say("✅ Home Assistant link hidden.", "ok"), (e) => say(`⚠️ Couldn't save that: ${(e && e.message) || e}`, "bad"));
  });


  if (canSignIn) {
    P.App.addListener("appUrlOpen", (ev) => haCallback(ev && ev.url));
  }
  // back in the app: pick up changes made in Home Assistant, and look for a newer build
  if (native && P.App && P.App.addListener) P.App.addListener("resume", () => { newDay(); try { widgetTake(); } catch (e) {} if (billing) billing.check("resume"); try { remLater(); } catch (e) {} if (canSignIn && owner) haSync(); checkUpdate(); if (AU && auWait <= 0) AU.check(false).catch(() => {}); autoBackup().catch(() => {}); try { fbStart().catch(() => {}); } catch (e) {} });
  // left open overnight: "due today" and the like are worked out again when the date changes
  const dayOf = () => new Date().toDateString();
  let shownDay = dayOf();
  function newDay() { if (dayOf() === shownDay) return; shownDay = dayOf(); if (local) local.notify(); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) newDay(); });
  setInterval(newDay, 60000);

  // ---- undo the last sync on this phone: put back the copy saved just before it ----
  let confirmRestore = false, restoreArmed = -Infinity, restoreTimer = null, restoreWhy = "sync", restoreFile = null;
  const restoreLabel = () => (restoreWhy === "undo" ? "↩️ Put Back Before Undo" : restoreWhy === "import" ? "↩️ Undo Last Import" : "↩️ Undo Last Sync On This Phone");
  async function showRestore() {
    // the copy from before the last import has its own file, so a sync can't replace it (older copies kept it in the sync file)
    let snap = await readJson(SyncFiles.IMPORT_FILE).catch(() => null);
    restoreFile = SyncFiles.IMPORT_FILE;
    // a safety copy from an undo gives way to a newer sync's copy (it stays in its file until replaced)
    if (!(snap && snap.phone && snap.at) || snap.why === "undo") {
      const s2 = await readJson(SyncFiles.SNAPSHOT_FILE).catch(() => null);
      if (s2 && s2.phone && s2.at && !(snap && snap.phone && snap.at && snap.at >= s2.at)) { snap = s2; restoreFile = SyncFiles.SNAPSHOT_FILE; }
    }
    const ok = !!(snap && snap.phone && snap.at);
    restoreWhy = ok && snap.why === "undo" && restoreFile === SyncFiles.IMPORT_FILE ? "undo" : ok && (snap.why === "import" || restoreFile === SyncFiles.IMPORT_FILE) ? "import" : "sync";
    $("restore").classList.toggle("hidden", !ok);
    $("restore_hint").classList.toggle("hidden", !ok);
    if (!confirmRestore) $("restore").textContent = restoreLabel();
    if (ok) $("restore_hint").textContent = restoreWhy === "undo"
      ? `Safety copy saved ${when(new Date(snap.at).toISOString())}, just before the last undo. Putting it back returns the phone to how it was then.`
      : restoreWhy === "import"
      ? `Copy saved ${when(new Date(snap.at).toISOString())}, just before a backup was imported. Undoing puts the phone back as it was then (a safety copy of the phone is kept first).`
      : `Copy saved ${when(new Date(snap.at).toISOString())}. That's from before the last sync that changed or removed records on this phone. Restoring puts the phone back as it was then (a safety copy of the phone is kept first); the next sync will ask before changing anything.`;
    return snap;
  }
  $("restore").addEventListener("click", async () => {
    if (!confirmRestore) {
      confirmRestore = true; restoreArmed = performance.now(); $("restore").textContent = "Tap Again To Restore";
      // say what goes before the second tap: entries logged since the copy, and (Undo Last Import past the free limit)
      // which tanks will be archived
      const snap = await readJson(restoreFile).catch(() => null);
      const over = restoreWhy !== "sync" ? overLimitIn(snap && snap.phone) : [];
      const since = loggedSince(snap && snap.phone);
      if ((over.length || since) && confirmRestore) say(`${since ? `${plural(since, "log entry", "log entries")} added since then will go (a safety copy is kept: ↩️ Put Back Before Undo). ` : ""}${over.length ? `${limitWarn(over)}. ` : ""}Tap again to restore.`, "warn");
      clearTimeout(restoreTimer); restoreTimer = setTimeout(() => { confirmRestore = false; $("restore").textContent = restoreLabel(); }, 5000);
      return;
    }
    if (performance.now() - restoreArmed < 500) return; // a double tap is not the confirmation
    confirmRestore = false; clearTimeout(restoreTimer);
    $("restore").textContent = restoreLabel();
    $("restore").disabled = true;
    limitPause(); // (looked at before the lists are put back: are tanks paused because Pro ended?)
    dropUndo();
    try {
      const snap = await showRestore();
      if (!snap) throw new Error("there's no saved copy");
      let limited = 0;
      const why = restoreWhy;
      const c = await lockRun(async () => {
        // a safety copy of the phone first (anything logged since the copy would otherwise be gone): ↩️ Put Back Before Undo
        // (with the copy being undone to as `undoOf` until the restore is saved: see fixUndoCopy)
        const imp = restoreFile === SyncFiles.IMPORT_FILE, files = imp && await sideFiles();
        const safety = store.isEmpty() ? null : JSON.stringify({ at: Date.now(), phone: store.lists, why: "undo", ...(imp ? { undoOf: snap, files } : {}) });
        if (safety) await store.backend.write(SyncFiles.IMPORT_FILE, safety);
        let n;
        try { n = await store.restoreLists(snap.phone); }
        catch (e) { if (safety && restoreFile === SyncFiles.IMPORT_FILE) await store.backend.write(SyncFiles.IMPORT_FILE, JSON.stringify(snap)).catch(() => {}); throw e; }
        if (imp) await putSideFiles(snap.files).catch((e) => noteProblem(`Error: Maintenance Days / Pet Sitter Sheet settings not put back: ${(e && e.message) || e}`));
        if (why !== "sync") limited = await enforceFreeLimit().catch(() => 0);
        // Undo Last Import: the restored phone is what's right, so the next sync (which asks first) makes Home Assistant match it.
        // Undo Last Sync: forget the last sync, so the next one shows its plan first. Written only after the restore worked.
        const state = why !== "sync" ? JSON.stringify({ phoneWins: true, at: Date.now() }) : "";
        await store.backend.write(SyncFiles.STATE_FILE, state).catch(() => store.backend.write(SyncFiles.STATE_FILE, "").catch(() => {}));
        // used: an older copy kept in the sync file is cleared; the import file now holds the safety copy (or nothing)
        if (why !== "sync" && (!safety || restoreFile !== SyncFiles.IMPORT_FILE)) await store.backend.write(restoreFile, "");
        if (safety) await markResult();
        dataDamaged = false;
        return n;
      });
      if (local) local.notify();
      render();
      say(`✅ Phone restored to before the last ${why === "undo" ? "undo" : why === "import" ? "import" : "sync"}: ${plural(c.tanks, "tank")}, ${plural(c.log, "log entry", "log entries")}, ${plural(c.supplies, "supply", "supplies")}.${limitNote(limited)}${why === "import" ? " The import's photos stay on this phone." : ""}${auth ? " The next sync will ask first." : ""}`, "ok");
      limitToast(limited);
      await showRestore().catch(() => {});
    } catch (e) { say(`⚠️ Couldn't restore: ${(e && e.message) || e}. Try again.`, "bad"); }
    $("restore").disabled = false;
  });

  // log entries on the phone now that a saved copy doesn't have (what restoring that copy takes away)
  function loggedSince(lists) {
    if (!lists || !Array.isArray(lists.log)) return 0;
    const idOf = (it) => { try { return String((JSON.parse(it.description) || {}).id); } catch (e) { return null; } };
    const had = new Set(lists.log.map(idOf));
    return store.lists.log.filter((it) => { const i = idOf(it); return i && !had.has(i); }).length;
  }

  // iPhone: no Home Assistant code is loaded (haauth.js and sync.js aren't in the bundle), only the phone's own parts of haStart
  async function phoneStart() { await lockRun(fixUndoCopy).catch(() => {}); await showRestore(); owedRecount().catch(() => {}); }
  async function haStart() {
    const saved = await loadAuth();
    if (!auth) auth = saved;
    const pend = await readJson(HAAuth.PENDING_FILE);
    $("ha_url").value = (auth && auth.base) || (pend && pend.base) || "";
    await lockRun(fixUndoCopy).catch(() => {}); showRestore();
    if (auth && !owner) await setOwner(true); // signed in before the link was hidden: it stays
    if (auth) { haView("in"); haSync(); } else { haView(pend && canSignIn && Date.now() - pend.at < 15 * 60000 ? "wait" : "out"); owedRecount().catch(() => {}); }
    // the app may have been closed while the browser was open: pick up the link it was opened with
    if (canSignIn && P.App.getLaunchUrl) {
      const l = await P.App.getLaunchUrl().catch(() => null);
      if (l && l.url) setTimeout(() => haCallback(l.url), 0);
    }
  }

  // ---- Try Sample Tanks: three made-up tanks (every record has sample: true) so a new user sees a lively page; cleared from the card's banner.
  // Written through the same FishLogic scripts the card uses (so fx / stamps are right). Never on a phone linked to Home Assistant.
  let sampleBusy = false;
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const hasSamples = () => store.lists.tanks.some((it) => { try { return JSON.parse(it.description).sample === true; } catch (e) { return false; } });
  const sampleSteps = () => {
    const X = { sample: true };
    const tank = (name, changes) => ["fish_tank_update", { add: true, tank: name, changes: { ...changes, sample: true } }];
    const log = (t, a) => ["fish_log", { tank: t, ...a, extra: { ...X, ...(a.extra || {}) } }];
    const P = "Sample: Planted 29", S = "Sample: Shrimp Rack", B = "Sample: Betta 5", BD = "Blue Dream Neocaridina";
    return [
      tank(P, { group: "Fish", size: "29 gal", volume: 29, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Flakes", livestock: [], equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }] }),
      tank(S, { group: "Shrimp", size: "10 gal", volume: 10, volumeUnit: "gal", wcDays: 14, feedDays: "", livestock: [], equipmentList: [{ name: "Sponge Filter", kind: "sponge", every: 30 }] }),
      tank(B, { group: "Fish", size: "5 gal", volume: 5, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Betta Pellets", livestock: [], equipmentList: [] }),
      log(P, { type: "added", what: "Neon Tetras", count: 8, date: ago(21) }),
      log(P, { type: "added", what: "Panda Corydoras", count: 4, date: ago(21) }),
      log(P, { type: "wc", pct: 30, date: ago(21) }), log(P, { type: "wc", pct: 30, date: ago(14) }), log(P, { type: "wc", pct: 30, date: ago(7) }),
      log(P, { type: "filter", what: "Canister Filter", date: ago(12) }),
      log(P, { type: "test", date: ago(20), extra: { p_temp: 77, p_ph: 7.0, p_nh3: 0, p_no2: 0, p_no3: 10 } }),
      log(P, { type: "test", date: ago(10), extra: { p_temp: 78, p_ph: 7.2, p_nh3: 0, p_no2: 0, p_no3: 15 } }),
      log(P, { type: "test", date: ago(1), extra: { p_temp: 78, p_ph: 7.2, p_nh3: 0, p_no2: 0, p_no3: 20 } }),
      log(P, { type: "feed", date: ago(0) }),
      log(S, { type: "added", what: BD, count: 20, date: ago(40) }),
      log(S, { type: "count", what: BD, count: 45, date: ago(5) }),
      log(S, { type: "berried", what: BD, date: ago(3) }),
      log(S, { type: "wc", pct: 20, date: ago(4) }),
      log(S, { type: "filter", what: "Sponge Filter", date: ago(10) }),
      log(S, { type: "expense", what: "Starter Colony", price: 30, cat: "Shrimp", date: ago(0) }),
      log(S, { type: "sale", what: BD, count: 10, price: 25, cat: "Shrimp", buyer: "Local Fish Club", date: ago(0) }),
      log(B, { type: "added", what: "Betta", count: 1, date: ago(60) }),
      log(B, { type: "wc", pct: 50, date: ago(9) }),
      log(B, { type: "feed", date: ago(1) }),
    ];
  };
  // removes every sample tank, log entry and supply, with a deletion marker for each, in one save
  // a sample tank the user has made their own (renamed it, or logged something of their own on it) is kept: it and its
  // entries stop being samples. Everything else marked sample goes. Returns {removed, kept: [names]}.
  async function clearSamples() {
    const rec = (it) => { try { return JSON.parse(it.description) || {}; } catch (e) { return {}; } };
    const isSample = (it) => rec(it).sample === true;
    const ops = [], now = Date.now(), kept = [], keepIds = new Set();
    for (const it of store.lists.tanks) {
      if (!isSample(it)) continue;
      const d = rec(it);
      const renamed = !/^Sample: /.test(String(it.summary || ""));
      const used = store.lists.log.some((l) => { const x = rec(l); return x.tankId === d.id && x.sample !== true; });
      if (renamed || used) keepIds.add(d.id);
    }
    // a kept tank loses its "Sample: " prefix (kept unique: names are unique ignoring case)
    const taken = new Set(store.lists.tanks.filter((x) => !(isSample(x) && !keepIds.has(rec(x).id))).map((x) => String(x.summary).trim().toLowerCase()));
    const newName = {};
    for (const it of store.lists.tanks) {
      if (!isSample(it) || !keepIds.has(rec(it).id)) continue;
      let nm = String(it.summary || "").replace(/^Sample:\s*/, "").trim() || String(it.summary);
      if (nm !== it.summary) { const base = nm; let k = 2; taken.delete(String(it.summary).trim().toLowerCase()); while (taken.has(nm.toLowerCase())) nm = `${base} ${k++}`; taken.add(nm.toLowerCase()); }
      newName[it.uid] = nm; kept.push(nm);
    }
    for (const it of store.lists.tanks) if (isSample(it) && keepIds.has(rec(it).id)) {
      const d = rec(it); delete d.sample; const nm = newName[it.uid];
      // its made-up entries go, so its livestock rows can't be "what the entries say" any more: they become plain rows
      // (no base) that keep their number
      if (Array.isArray(d.livestock)) d.livestock = d.livestock.map((row) => { if (row && typeof row === "object" && "base" in row) { const { base, ...plain } = row; return plain; } return row; });
      if (nm !== it.summary) { if ("name" in d) d.name = nm; if ("summary" in d) d.summary = nm; }
      ops.push({ op: "update", list: "tanks", uid: it.uid, rename: nm, description: JSON.stringify({ ...d, updated: now }) });
    }
    for (const [list, name] of [["tanks", "tanks"], ["log", "log"], ["supplies", "supplies"]]) {
      for (const it of store.lists[list]) {
        if (!isSample(it)) continue;
        if (list === "tanks" && keepIds.has(rec(it).id)) continue; // a tank the user renamed or logged on stays; its made-up entries go
        ops.push({ op: "remove", list, uid: it.uid });
        const id = JSON.parse(it.description).id;
        if (id != null && id !== "") ops.push({ op: "add", list: "deleted", summary: String(id), description: JSON.stringify({ id: String(id), list: name, deleted: now, summary: it.summary, v: 1 }) });
      }
    }
    if (ops.length) await store.applyOps(ops);
    return { removed: ops.filter((o) => o.op === "remove").length, kept };
  }
  document.addEventListener("siphon-samples", async () => {
    if (sampleBusy) return;
    sampleBusy = true;
    try {
      if (!local) throw new Error("the app isn't ready yet");
      if (auth || owner) { toast({ message: "⚠️ Samples Not Added: Siphon Is Linked To Home Assistant" }); return; }
      if (store.lists.tanks.length) { toast({ message: "⚠️ Samples Not Added: This Phone Already Has Tanks" }); return; }
      let err = null;
      await lockRun(async () => {
        for (const [svc, data] of sampleSteps()) {
          const r = await FishLogic.runScript(store, svc, data);
          if (!r || !r.ok) { err = (r && r.error) || "unknown error"; break; }
        }
        if (err) { try { await clearSamples(); } catch (e) { /* what was written stays marked sample: true, so Clear Samples can still remove it */ } }
      });
      local.notify();
      toast({ message: err ? `⚠️ Samples Not Added: ${err}` : "✅ Sample tanks added. Clear them any time from the banner." });
      if (!err) setTimeout(maybeTips, 400); // the tour, right after the samples load
    } catch (e) { toast({ message: `⚠️ Samples Not Added: ${(e && e.message) || e}` }); }
    finally { sampleBusy = false; }
  });
  document.addEventListener("siphon-samples-clear", async () => {
    if (sampleBusy) return;
    sampleBusy = true;
    try {
      if (!local) throw new Error("the app isn't ready yet");
      const res = await lockRun(() => clearSamples());
      local.notify();
      toast({ message: res.kept.length ? `✅ Samples Cleared · Kept ${res.kept.join(" And ")} (Only Your Own Entries Kept)` : "✅ Samples Cleared" });
    } catch (e) { toast({ message: `⚠️ Not Cleared: ${(e && e.message) || e}` }); }
    finally { sampleBusy = false; }
  });

  // ---- Onboarding: the sample tank (tests 300-309). "Explore With A Sample Tank" on the welcome screen makes one clearly
  // labelled demo tank, "Sample: Planted 20", with 60 days of history: weekly water changes, tests that draw the graph (nitrate
  // climbing since the last change, for a 💡 insight), filter cleans, doses, trims, livestock and a plant list. The tank
  // carries sample: true and sampleKit: "planted20"; every entry sample: true. It never counts toward the Free tank limit,
  // stays out of Money, the widget and phone reminders, and is never synced (the sync waits until it's removed). One tap on
  // "Remove Sample Tank" takes the tank and every entry on it out in one save, with no deletion markers (it never left the
  // phone), and one Undo puts it all back. ----
  const KIT = "planted20", KIT_NAME = "Sample: Planted 20";
  const kitRec = (it) => { try { return JSON.parse(it.description) || {}; } catch (e) { return {}; } };
  // (renamed away from "Sample: …" it is the person's own: Clear Samples keeps it and takes only the made-up entries)
  const kitTanks = () => store.lists.tanks.filter((it) => kitRec(it).sampleKit && /^Sample: /.test(String(it.summary || "")));
  const kitSteps = () => {
    const T = KIT_NAME, X = { sample: true, sampleKit: KIT };
    const log = (a) => ["fish_log", { tank: T, ...a, extra: { ...X, ...(a.extra || {}) } }];
    const plants = [
      ["Java Fern", ["ml"], ["wood"]], ["Anubias Nana", ["fr"], ["rock"]], ["Amazon Sword", ["bc"], []], ["Rotala Rotundifolia", ["bl", "br"], []],
      ["Cryptocoryne Wendtii", ["mr"], []], ["Monte Carlo", ["fc"], []], ["Red Root Floater", [], ["floating"]],
    ].map(([name, cells, tags], k) => ({ id: `spl${k + 1}`, name, cells, tags, added: ago(58) }));
    const P = { temp: [72, 80], ph: [6.0, 7.2], nh3: [0, 0], no2: [0, 0], no3: [0, 20], gh: [3, 10], kh: [2, 6] };
    const steps = [["fish_tank_update", { add: true, tank: T, changes: {
      sample: true, sampleKit: KIT, sampleAt: Date.now(), group: "Fish", size: "20 gal", volume: 20, volumeUnit: "gal", started: ago(60), added: ago(60), wcDays: 7, feedDays: 1, food: "Micro Pellets",
      waterPreset: "planted", waterParams: Object.entries(P).map(([k, [lo, hi]]) => ({ k, lo, hi })), testDays: 7,
      livestock: [], plants2: plants, doses: [{ what: "All-In-One Fertilizer", amount: 2, unit: "mL", every: 7 }],
      equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }, { name: "Heater", kind: "heater", every: 0 }, { name: "LED Light", kind: "light", every: 0 }],
    } }]];
    // 60 days, oldest first: what a settled planted tank's log looks like
    const ev = [];
    const at = (n, a) => ev.push([n, a]);
    at(58, { type: "expense", what: "Plant Bundle", price: 32, cat: "Plants" });
    at(55, { type: "added", what: "Harlequin Rasbora", count: 8, price: 28 });
    at(50, { type: "added", what: "Otocinclus", count: 3, price: 15 });
    at(50, { type: "added", what: "Amano Shrimp", count: 4, price: 14 });
    at(40, { type: "added", what: "Neon Tetra", count: 10, price: 25 });
    at(37, { type: "loss", what: "Neon Tetra", count: 1, note: "Found by the filter intake" });
    at(30, { type: "added", what: "Nerite Snail", count: 2, price: 8 });
    for (const n of [56, 49, 42, 35, 28, 21, 14, 7]) { at(n, { type: "wc", pct: n === 35 ? 40 : 30 }); at(n, { type: "dose", what: "All-In-One Fertilizer", extra: { amount: 2, unit: "mL" } }); }
    at(45, { type: "filter", what: "Canister Filter", extra: { act: "Cleaned" } });
    at(15, { type: "filter", what: "Canister Filter", extra: { act: "Cleaned" } });
    at(24, { type: "trim", what: "Rotala Rotundifolia", extra: { plantIds: ["spl4"] } });
    at(9, { type: "trim", what: "Rotala Rotundifolia, Red Root Floater", extra: { plantIds: ["spl4", "spl7"] } });
    // tests: [days ago, temp, pH, ammonia, nitrite, nitrate, GH, KH]
    for (const [n, temp, ph, nh3, no2, no3, gh, kh] of [
      [58, 77, 6.8, 0.25, 0, 5, 6, 4], [52, 78, 6.8, 0, 0, 10, 6, 4], [46, 77, 6.7, 0, 0, 15, 6, 4], [40, 77, 6.8, 0, 0, 10, 7, 4],
      [33, 78, 6.7, 0, 0, 10, 6, 4], [26, 77, 6.8, 0, 0, 12, 6, 4], [19, 78, 6.7, 0, 0, 10, 6, 3], [12, 77, 6.8, 0, 0, 10, 6, 4],
      [6, 78, 6.8, 0, 0, 10, 6, 4], [1, 78, 6.7, 0, 0, 18, 6, 4],
    ]) at(n, { type: "test", extra: { p_temp: temp, p_ph: ph, p_nh3: nh3, p_no2: no2, p_no3: no3, p_gh: gh, p_kh: kh } });
    for (const n of [3, 2, 1]) at(n, { type: "feed", what: "Micro Pellets" });
    ev.map((x, k) => [x, k]).sort((a, b) => b[0][0] - a[0][0] || a[1] - b[1]).forEach(([[n, a]]) => steps.push(log({ ...a, date: ago(n) })));
    return steps;
  };
  // everything the sample tank left: the tank, every entry on it (made up or logged since), and any deletion marker made
  // while exploring it (an entry deleted on it). Nothing else is touched.
  const kitParts = () => {
    const tanks = kitTanks(), ids = new Set(tanks.map((it) => String(kitRec(it).id)));
    const names = new Set([KIT_NAME, ...tanks.map((it) => String(it.summary))].map((x) => x.toLowerCase()));
    const log = store.lists.log.filter((it) => { const d = kitRec(it); return ids.has(String(d.tankId)) || d.sampleKit === KIT; });
    const logIds = new Set(log.map((it) => String(kitRec(it).id)));
    // (a deletion marker of an entry on it: made since the sample was, for an entry on a tank of its name)
    const since = Math.min(...tanks.map((it) => +kitRec(it).sampleAt || 0));
    const deleted = store.lists.deleted.filter((it) => { const d = kitRec(it), tank = String(d.summary || "").split(" · ")[1]; return ids.has(String(d.id)) || logIds.has(String(d.id)) || (d.list === "log" && since > 0 && +d.deleted >= since && tank != null && names.has(tank.toLowerCase())); });
    return { tanks, log, deleted };
  };
  let kitUndo = null;
  document.addEventListener("siphon-sample-tank", async () => {
    if (sampleBusy) return;
    sampleBusy = true;
    try {
      if (!local) throw new Error("the app isn't ready yet");
      if (auth || owner) { toast({ message: "⚠️ Sample Not Added: Siphon Is Linked To Home Assistant" }); return; }
      if (kitTanks().length) { toast({ message: "⚠️ The Sample Tank Is Already Here" }); return; }
      if (store.lists.tanks.some((it) => String(it.summary).trim().toLowerCase() === KIT_NAME.toLowerCase())) { toast({ message: `⚠️ Sample Not Added: You Have A Tank Called ${KIT_NAME}` }); return; }
      let err = null;
      await lockRun(async () => {
        for (const [svc, data] of kitSteps()) {
          const r = await FishLogic.runScript(store, svc, data);
          if (!r || !r.ok) { err = (r && r.error) || "unknown error"; break; }
        }
        if (err) { const p = kitParts(); const ops = [...p.tanks.map((it) => ({ op: "remove", list: "tanks", uid: it.uid })), ...p.log.map((it) => ({ op: "remove", list: "log", uid: it.uid }))]; try { if (ops.length) await store.applyOps(ops); } catch (e) { /* what was written stays marked, so Remove Sample Tank can still take it */ } }
      });
      local.notify();
      kitUndo = null;
      toast({ message: err ? `⚠️ Sample Not Added: ${err}` : `✅ Sample Tank Added: Try anything on it, then tap Remove Sample Tank.` });
      if (!err) { tipsDue = true; kitLook = true; } // Quick Tips once the sample has been looked at: when its popup closes
      if (!err && APPL) navGo("tanks"); // (the app layout: the sample is on Tanks; Today leaves the sample tank out)
    } catch (e) { toast({ message: `⚠️ Sample Not Added: ${(e && e.message) || e}` }); }
    finally { sampleBusy = false; }
  });
  document.addEventListener("siphon-sample-remove", async () => {
    if (sampleBusy) return;
    sampleBusy = true;
    try {
      if (!local) throw new Error("the app isn't ready yet");
      let gone = null;
      await lockRun(async () => {
        const p = kitParts();
        if (!p.tanks.length) return;
        await store.applyOps([...p.tanks.map((it) => ({ op: "remove", list: "tanks", uid: it.uid })), ...p.log.map((it) => ({ op: "remove", list: "log", uid: it.uid })), ...p.deleted.map((it) => ({ op: "remove", list: "deleted", uid: it.uid }))]);
        gone = p;
      });
      local.notify(); widgetLater();
      if (!gone) { toast({ message: "The Sample Tank Is Already Gone" }); return; }
      const mine = gone.log.filter((it) => kitRec(it).sample !== true).length;
      const undo = { parts: gone, at: Date.now() }; kitUndo = undo;
      toast({ message: `✅ Sample Tank Removed${mine ? ` (With ${mine} ${mine === 1 ? "Entry" : "Entries"} You Logged On It)` : ""}`, duration: 10000, action: { text: "Undo", action: () => kitPutBack(undo) } });
    } catch (e) { toast({ message: `⚠️ Not Removed: ${(e && e.message) || e}` }); }
    finally { sampleBusy = false; }
  });
  async function kitPutBack(undo) {
    if (kitUndo !== undo) { toast({ message: "⚠️ That Undo Is Out Of Date: Nothing Changed" }); return; }
    if (sampleBusy) return;
    sampleBusy = true;
    try {
      if (auth || owner) { toast({ message: "⚠️ Not Put Back: Siphon Is Linked To Home Assistant Now" }); return; }
      if (kitTanks().length) { toast({ message: "⚠️ Not Put Back: A Sample Tank Is Already Here" }); return; }
      const taken = new Set(store.lists.tanks.map((it) => String(it.summary).trim().toLowerCase()));
      if (undo.parts.tanks.some((it) => taken.has(String(it.summary).trim().toLowerCase()))) { toast({ message: "⚠️ Not Put Back: A Tank Has Its Name Now" }); return; }
      const p = undo.parts, add = (list) => (it) => ({ op: "add", list, summary: it.summary, status: it.status, description: it.description });
      await lockRun(() => store.applyOps([...p.tanks.map(add("tanks")), ...p.log.map(add("log")), ...p.deleted.map(add("deleted"))]));
      kitUndo = null;
      local.notify(); widgetLater();
      toast({ message: "↩️ Sample Tank Back" });
    } catch (e) { toast({ message: `⚠️ Not Put Back: ${(e && e.message) || e}` }); }
    finally { sampleBusy = false; }
  }
  // the tour after a guided first tank stands in for Quick Tips (they stay in Phone Data → Help)
  document.addEventListener("siphon-tour-done", (e) => {
    if (e.detail && e.detail.seen === false) { setTimeout(maybeTips, 400); return; } // closed without the tour: Quick Tips as before
    tipsDue = false; try { window.localStorage.setItem(TIPS_SEEN, "1"); } catch (err) {}
  });

  // ---- automatic weekly backup: once a week, when the app opens or resumes, the phone's data is written to auto-backup.json
  // (same format as Export → Full Backup, without photos). The copy it replaces is kept as auto-backup.prev.json (two
  // generations), and data that loaded damaged (or lost a list) never replaces a good copy. Phone Data shows both,
  // restores them (tap twice) and shares the latest.
  const AUTO_FILE = "auto-backup.json", AUTO_PREV = "auto-backup.prev.json", AUTO_TRY = "fishroom/pref.autoBackupTry", WEEK = 7 * 86400000;
  // (the sample tank isn't kept in it: it is made up, and Remove Sample Tank must leave no copy behind)
  const kitOut = (name) => { const p = kitTanks().length ? kitParts() : null; if (!p) return store.lists[name]; const skip = new Set(p[name].map((it) => it.uid)); return store.lists[name].filter((it) => !skip.has(it.uid)); };
  const autoDoc = () => JSON.stringify({ format: FishStore.BACKUP_FORMAT, version: FishStore.BACKUP_VERSION, exported: new Date().toISOString(), ...(backupExtra() || {}), lists: { tanks: kitOut("tanks"), log: kitOut("log"), supplies: store.lists.supplies, notes: [], deleted: store.lists.deleted }, ...(window.ARC && window.ARC.PLANS && window.ARC.PLANS.all().length ? { plans: window.ARC.PLANS.all() } : {}) }, null, 2);
  // latest: the main copy, or the ".new" copy written just before it if the main one was cut off mid-write; older: the one before
  const autoStamp = async (which = "latest") => {
    for (const f of which === "older" ? [AUTO_PREV] : [AUTO_FILE, `${AUTO_FILE}.new`]) {
      try { const t = await store.backend.read(f); const d = t ? JSON.parse(t) : null; const ms = d && d.format === FishStore.BACKUP_FORMAT && d.lists && typeof d.lists === "object" && Array.isArray(d.lists.tanks) && Array.isArray(d.lists.log) && Date.parse(d.exported); if (ms) return { at: ms, iso: d.exported, text: t, tanks: d.lists.tanks.length, log: d.lists.log.length }; } catch (e) { /* try the other copy */ }
    }
    return null;
  };
  const autoLabel = (which) => (which === "older" ? "↩️ Restore Older Automatic Backup" : "↩️ Restore Automatic Backup");
  async function showAuto() {
    const a = await autoStamp(), o = await autoStamp("older");
    $("auto_info").textContent = a ? `Automatic Backup: ${when(a.iso)} · No Photos${o ? ` · Older: ${when(o.iso)}` : ""}` : "Automatic Backup: None Yet (Made Weekly)";
    $("autorestore").classList.toggle("hidden", !a);
    $("autoprev").classList.toggle("hidden", !(a && o));
    $("autoshare").classList.toggle("hidden", !a);
    if (confirmAuto !== "latest") $("autorestore").textContent = autoLabel("latest");
    if (confirmAuto !== "older") $("autoprev").textContent = autoLabel("older");
    return a;
  }
  // the phone's data loaded damaged, a list went missing, or every tank is gone while the last copy had some: not a copy to keep
  const autoUnsafe = (a) => dataDamaged || (store.problems && store.problems.length > 0) || Object.keys(store.lost || {}).length > 0 || (!!a && a.tanks > 0 && !store.lists.tanks.length);
  let autoBusy = false, autoSkipNoted = false;
  window.SiphonAutoBackup = () => autoBackup(); // (tests)
  async function autoBackup(now) { // now: before Update Required (a copy whatever its age)
    if (autoBusy) return false;
    autoBusy = true;
    try {
      if (store.isEmpty()) return false;
      const a = await autoStamp();
      if (!now && a && Date.now() - a.at < WEEK && a.at <= Date.now() + 86400000) return false;
      if (autoUnsafe(a)) { if (!autoSkipNoted) { autoSkipNoted = true; noteProblem("Automatic backup skipped: the phone's data looks damaged, so the last good copy was kept"); } return false; }
      let tried = 0; try { tried = Number(window.localStorage.getItem(AUTO_TRY)) || 0; } catch (e) {}
      if (!now && tried && Date.now() - tried < WEEK && tried <= Date.now()) return false; // a failed try is not repeated for a week
      try { window.localStorage.setItem(AUTO_TRY, String(Date.now())); } catch (e) {}
      try {
        // written safely: the last good copy becomes the older one, then the new copy first, then the real one, then read back
        const text = await lockRun(async () => {
          if (autoUnsafe(a)) throw new Error("the phone's data looks damaged");
          if (a) await store.backend.write(AUTO_PREV, a.text);
          const t = autoDoc(); await store.backend.write(`${AUTO_FILE}.new`, t); await store.backend.write(AUTO_FILE, t); return t;
        });
        if ((await store.backend.read(AUTO_FILE)) !== text) throw new Error("it didn't read back the same");
        try { window.localStorage.removeItem(AUTO_TRY); } catch (e) {}
      } catch (e) { noteProblem(`Error: Automatic backup failed: ${(e && e.message) || e}`); return false; }
      await showAuto().catch(() => {});
      return true;
    } finally { autoBusy = false; }
  }
  let confirmAuto = null, autoArmed = -Infinity, autoTimer = null;
  async function autoRestore(which) {
    const btn = $(which === "older" ? "autoprev" : "autorestore");
    if (confirmAuto !== which) {
      if (confirmAuto) $(confirmAuto === "older" ? "autoprev" : "autorestore").textContent = autoLabel(confirmAuto);
      confirmAuto = which; autoArmed = performance.now(); btn.textContent = "Tap Again To Restore";
      const a = await autoStamp(which);
      let over = [];
      if (a) { try { const p = FishStore.parseBackup(a.text); if (p && p.ok) over = overLimitIn(p.lists); } catch (e) {} }
      say(a ? `Restoring puts the phone back as it was on ${when(a.iso)}. Anything logged since is lost (Undo Last Import can bring it back).${over.length ? ` ${limitWarn(over)}.` : ""} Tap again to restore.` : "⚠️ There's no automatic backup to restore.", a ? "warn" : "bad");
      clearTimeout(autoTimer); autoTimer = setTimeout(() => { confirmAuto = null; btn.textContent = autoLabel(which); }, 5000);
      return;
    }
    if (performance.now() - autoArmed < 500) return; // a double tap is not the confirmation
    confirmAuto = null; clearTimeout(autoTimer);
    btn.textContent = autoLabel(which); btn.disabled = true;
    dropUndo();
    try {
      const a = await autoStamp(which);
      if (!a) throw new Error("there's no automatic backup");
      const parsed = FishStore.parseBackup(a.text);
      if (!parsed.ok) throw new Error(parsed.error);
      let limited = 0;
      const c = await lockRun(async () => { const r = await replaceEverything(parsed); limited = r.limited; return r.counts; });
      if (local) local.notify();
      render();
      say(`✅ Restored the automatic backup from ${when(a.iso)}: ${plural(c.tanks, "tank")}, ${plural(c.log, "log entry", "log entries")}, ${plural(c.supplies, "supply", "supplies")}.${limitNote(limited)}`, "ok");
      limitToast(limited);
      tipsAfterRestore(c);
      showRestore();
    } catch (e) {
      try { await lockRun(() => store.load()); if (local) local.notify(); render(); } catch (e2) {}
      say(`⚠️ Couldn't restore the automatic backup: ${String((e && e.message) || e).replace(/[.\s]+$/, "")}. Try again.`, "bad");
    }
    btn.disabled = false;
  }
  $("autorestore").addEventListener("click", () => autoRestore("latest"));
  $("autoprev").addEventListener("click", () => autoRestore("older"));
  $("autoshare").addEventListener("click", async () => {
    try {
      const a = await autoStamp();
      if (!a) throw new Error("there's no automatic backup");
      const save = window.ARC && window.ARC.saveFile;
      if (!save) throw new Error("sharing works in the phone app");
      const ld = new Date(a.at), name = `siphon-auto-backup-${ld.getFullYear()}-${String(ld.getMonth() + 1).padStart(2, "0")}-${String(ld.getDate()).padStart(2, "0")}.json`;
      const msg = await save({ name, text: a.text, mime: "application/json" });
      say(msg === "Not Shared" ? "Not Shared" : `✅ ${msg || `Shared ${name}`}`, "ok");
    } catch (e) { say(`⚠️ Couldn't share the automatic backup: ${(e && e.message) || e}.`, "bad"); }
  });

  // ---- Cloud Backup (Siphon Pro): automatic backup to one backup file on Google Drive, or to a folder Android's picker
  // offers. Rules (names, which copies stay, when it's due, what's wrong) are in drivebackup.js; the copying is native
  // (SiphonBackupPlugin.java), also nightly with Siphon closed. Restoring is free: the chosen copy opens in the import
  // preview above, so it goes through Import / Replace Everything with its safety copy and Undo Last Import. A place picked
  // to restore from (or an existing backup file) is never written by the automatic runs until it was restored from or
  // Back Up Now was tapped (the "hold"), so a new phone never overwrites the old phone's backup. ----
  const FB = P.SiphonBackup && window.SiphonFolderBackup ? P.SiphonBackup : null;
  const folder = FB ? SiphonFolderBackup.create({
    plugin: FB, store, keep: (name) => kitOut(name), extra: () => backupExtra(), hashText: FishStore.hashText, photos: () => (window.ARC && window.ARC.photos) || null,
    isPro: () => !!window.SiphonPro.active, unsafe: () => autoUnsafe(null), note: noteProblem, onStatus: () => fbShow(),
  }) : null;
  let fbBusy = false, fbPicking = false, fbChoosing = false, fbOffArmed = -Infinity, fbOffTimer = null, fbWarned = "";
  const fbIcon = { off: "☁️", pro: "⭐", ok: "✅", note: "⏳", warn: "⚠️", hold: "⏸️" };
  const fbErr = (e) => { const t = String((e && (e.message || e.errorMessage)) || e || "unknown error").replace(/^Couldn't [^:]+: /, "").replace(/[.\s]+$/, ""); return t.charAt(0).toUpperCase() + t.slice(1); };
  const fbCancelled = (e) => /cancel/i.test(String((e && (e.code || e.message)) || e));
  const fbHide = (id, on) => $(id).classList.toggle("hidden", on);
  function fbShow() {
    if (!folder) return;
    $("fbk").classList.remove("hidden");
    const st = folder.status, h = folder.health(), pro = !!window.SiphonPro.active, has = !!(st && st.uri);
    const lvl = !st && folder.statusErr ? "warn" : st ? h.level : "off";
    $("fbk_box").dataset.level = lvl;
    $("fbk_icon").textContent = fbIcon[lvl] || "☁️";
    $("fbk_title").textContent = !st ? (folder.statusErr ? "Couldn't Check Cloud Backup" : "Checking…") : !has ? (pro ? "Cloud Backup Is Off" : "Cloud Backup Comes With Siphon Pro") : h.title.replace(/^⚠️\s*/, "");
    $("fbk_detail").textContent = !st ? (folder.statusErr ? `${fbErr(folder.statusErr)}. Close Siphon and open it again.` : "")
      : !has ? `Every night and after changes, Siphon backs up your tanks, log and photos to Google Drive (or a folder you choose). A new phone restores from it.${pro ? "" : " Restoring from a backup is free."}` : h.detail;
    $("fbk_pill").classList.toggle("hidden", pro);
    const picking = pro && (!has || fbPicking);
    fbHide("fbk_pick", !picking);
    fbHide("fbk_pickcancel", !(has && fbPicking));
    fbHide("fbk_pro", pro);
    fbHide("fbk_acts", !pro || !has || fbPicking);
    const lost = h.problem === "access" || h.problem === "gone";
    $("fbk_change").textContent = lost ? "📁 Choose Again" : "📁 Change Place";
    $("fbk_change").classList.toggle("primary", lost);
    $("fbk_restore").textContent = has ? (h.file ? "↩️ Restore From Backup File" : "↩️ Restore From Backup Folder") : "↩️ Restore From A Backup";
    fbHide("fbk_off", !has);
    if (performance.now() - fbOffArmed > 5000) $("fbk_off").textContent = pro ? "Turn Off Cloud Backup" : `Forget This ${h.file ? "File" : "Folder"}`;
  }
  // kind: "file" (make a backup file: Google Drive is in Android's "save as"), "existing" (a backup file already there),
  // "tree" (a folder). then: "restore" (picked to restore from: held, nothing written)
  async function fbChoose(kind, then) {
    if (fbChoosing) return false;
    fbChoosing = true;
    try {
      const restore = then === "restore";
      await folder.choose(kind, { hold: restore || kind === "existing" });
      fbPicking = false;
      const h = folder.health();
      if (kind === "existing") {
        // a file that's there: a Siphon backup with data waits (restore it, or Back Up Now replaces it); anything else
        // is never written over
        let d = null; try { d = await folder.detail(folder.status.name, FishStore.parseBackup); } catch (e) { d = null; }
        const text = d && d.ok ? null : await FB.read({ name: "" }).then((r) => String((r && r.text) || "").trim(), () => "?");
        if (d && d.ok && d.tanks + d.log + d.supplies > 0) {
          if (restore) return true;
          toast({ message: `⏸️ ${h.folder}: A backup with ${plural(d.tanks, "tank")} and ${plural(d.log, "log entry", "log entries")}. Restore it, or tap Back Up Now to replace it`, duration: 9000 });
          return true;
        }
        // (a backup from a newer version, or a cut-off one, says so: as Corkbark's and Leaflitter's apps/shared/cloudui.js, E10 #5)
        if (text) { await folder.forget().catch(() => {}); const er = String((d && d.error) || ""); toast({ message: /newer version/i.test(er) ? "⚠️ This Backup Is From A Newer Version: Update The App First, Then Restore It" : (d && d.damaged) || /damaged|cut off/i.test(er) ? "⚠️ This Backup File Is Damaged Or Cut Off, So It Wasn't Used: Pick Another Copy" : "⚠️ That File Isn't A Siphon Backup, So It Wasn't Used: Pick Another, Or Tap Back Up To Google Drive" }); return false; }
        await folder.release();
      }
      if (restore) return true;
      if (!window.SiphonPro.active) { toast({ message: `✅ Chosen: ${h.folder || "Your Folder"}` }); return true; }
      toast({ message: `✅ Backing Up To ${h.folder || "Your Folder"}…` });
      await fbNow();
      return true;
    } catch (e) {
      if (fbCancelled(e)) toast({ message: "Nothing Chosen: Nothing Changed" });
      else toast({ message: `⚠️ Couldn't Use That ${kind === "tree" ? "Folder" : "File"}: ${fbErr(e)}` });
      return false;
    } finally { fbChoosing = false; fbShow(); }
  }
  async function fbNow() {
    if (fbBusy) return; fbBusy = true;
    $("fbk_now").disabled = true; $("fbk_now").textContent = "☁️ Backing Up…";
    try {
      const r = await folder.run("app", true);
      const h = folder.health(), m = (folder.status && folder.status.staged) || {};
      if (r && r.ok) toast({ message: `✅ Backed Up To ${h.where || "Your Folder"}: ${plural(Number(m.tanks) || 0, "Tank")} · ${plural(Number(m.log) || 0, "Log Entry", "Log Entries")}${m.photos ? ` · ${plural(Number(m.photos), "Photo")}` : ""}` });
      else if (r && r.other) toast({ message: "⏸️ Another Phone Backed Up To This File Since This Phone's Last Backup: Restore From It, Or Tap Back Up Now Again To Replace It With This Phone's Data", duration: 10000 });
      else toast({ message: `⚠️ Backup Didn't Work: ${fbErr(r && r.error)}${r && r.nothing ? "" : ". Nothing On This Phone Was Lost"}`, duration: 8000 });
    } catch (e) { toast({ message: `⚠️ Backup Didn't Work: ${fbErr(e)}` }); }
    finally { fbBusy = false; $("fbk_now").disabled = false; $("fbk_now").textContent = "☁️ Back Up Now"; fbShow(); }
  }
  const fbClose = () => { $("fbk_list").classList.add("hidden"); $("fbk_list").innerHTML = ""; };
  // Restore: nothing chosen yet → "Where is your backup?" (a file, or a folder); else the copies there, newest first,
  // with their date, tanks and entries; one tap opens the import preview
  async function fbList() {
    const box = $("fbk_list");
    if (!box.classList.contains("hidden")) { fbClose(); return; }
    box.classList.remove("hidden");
    if (!(folder.status && folder.status.uri)) {
      box.innerHTML = `<div class="fbk-lhead">Where is your backup?</div><div class="muted small">Pick the backup file (for Google Drive, usually “Siphon Backup.json”) or the folder your old phone backed up to.</div><div class="row"><button id="fbk_rfile">📄 Backup File</button><button id="fbk_rfolder">📁 Backup Folder</button></div><button id="fbk_lclose">Close</button>`;
      $("fbk_lclose").addEventListener("click", fbClose);
      const go = async (kind) => { fbClose(); if (await fbChoose(kind, "restore")) fbList(); };
      $("fbk_rfile").addEventListener("click", () => go("existing"));
      $("fbk_rfolder").addEventListener("click", () => go("tree"));
      return;
    }
    const other = `<button id="fbk_other">📁 Choose Another Place</button><button id="fbk_lclose">Close</button>`;
    const wire = () => {
      $("fbk_lclose").addEventListener("click", fbClose);
      $("fbk_other").addEventListener("click", () => { fbClose(); fbOtherPlace(); });
    };
    box.innerHTML = `<div class="muted small" role="status">Reading ${esc(folder.health().folder || "The Backup")}…</div>`;
    let list;
    try { list = await folder.copies(); }
    catch (e) { box.innerHTML = `<div class="msg bad">⚠️ Couldn't Read ${esc(folder.health().folder || "The Backup")}: ${esc(fbErr(e))}.</div>${other}`; wire(); toast({ message: `⚠️ Couldn't Read The Backup: ${fbErr(e)}` }); return; }
    if (!list.length) { box.innerHTML = `<div class="muted">No Siphon backups in ${esc(folder.health().folder || "this folder")} yet. Choose the place your old phone backed up to.</div>${other}`; wire(); return; }
    box.innerHTML = `<div class="fbk-lhead">${list.length > 1 ? "Choose A Copy To Restore" : "Restore This Backup"}</div>` + list.map((x, i) => `<button class="copy" data-name="${esc(x.name)}" aria-describedby="fbd${i}"><span class="cw">${esc(x.when || x.name)}${i === 0 && list.length > 1 ? ` <span class="pill">Newest</span>` : ""}${x.mine ? "" : ` <span class="pill dim">Another Phone</span>`}</span><span class="muted small" id="fbd${i}">Reading…</span></button>`).join("") + other;
    wire();
    const btns = [...box.querySelectorAll("button.copy")], dets = {};
    btns.forEach((b) => b.addEventListener("click", () => fbPickCopy(b.dataset.name, b, btns.indexOf(b))));
    for (const [i, b] of btns.entries()) {
      const d = await folder.detail(b.dataset.name, FishStore.parseBackup);
      const el = $(`fbd${i}`); if (!el || !b.isConnected) return; // closed meanwhile
      if (d.ok) el.textContent = `${plural(d.tanks, "Tank")} · ${plural(d.log, "Log Entry", "Log Entries")}${d.supplies ? ` · ${plural(d.supplies, "Supply", "Supplies")}` : ""}${d.photos ? ` · ${plural(d.photos, "Photo")}` : ""}`;
      else { el.textContent = /newer version/i.test(String(d.error || "")) ? "⚠️ From A Newer Version: Update The App First" : `⚠️ Damaged: Can't Be Restored.${folder.health().file ? "" : " Try An Older Copy."}`; b.title = String(d.error || ""); b.disabled = true; }
      if (!b.querySelector(".cw").textContent.trim() && d.exported) b.querySelector(".cw").textContent = when(d.exported);
      dets[b.dataset.name] = d;
    }
    // (Newest: the one made last, by the time inside each copy, never the writing phone's local time in its name: E16 #2)
    const ord = folder.byMade ? folder.byMade(list, dets) : list;
    if (ord !== list) ord.forEach((x, k) => {
      const b = btns.find((y) => y.dataset.name === x.name); if (!b || !b.isConnected) return;
      b.querySelector(".cw").innerHTML = `${esc(x.when || x.name)}${k === 0 ? ` <span class="pill">Newest</span>` : ""}${x.mine ? "" : ` <span class="pill dim">Another Phone</span>`}`;
      const o = $("fbk_other"); if (o && o.parentNode === box) box.insertBefore(b, o); else box.appendChild(b);
    });
  }
  // from the restore list: pick another place (the same choices as Change Place, held)
  function fbOtherPlace() {
    const box = $("fbk_list");
    box.classList.remove("hidden");
    box.innerHTML = `<div class="fbk-lhead">Where is your backup?</div><div class="row"><button id="fbk_rfile">📄 Backup File</button><button id="fbk_rfolder">📁 Backup Folder</button></div><button id="fbk_lclose">Close</button>`;
    $("fbk_lclose").addEventListener("click", fbClose);
    const go = async (kind) => { fbClose(); if (await fbChoose(kind, "restore")) fbList(); };
    $("fbk_rfile").addEventListener("click", () => go("existing"));
    $("fbk_rfolder").addEventListener("click", () => go("tree"));
  }
  async function fbPickCopy(name, b, i) {
    if (b.disabled || tooSoon("fbcopy")) return;
    b.disabled = true;
    const sub = $(`fbd${i}`), was = sub ? sub.textContent : "";
    if (sub) sub.textContent = "Opening…";
    try {
      const parsed = await folder.load(name, FishStore.parseBackup);
      if (!parsed.ok) throw new Error(parsed.error || "it couldn't be read");
      if (!(parsed.counts.tanks + parsed.counts.log + parsed.counts.supplies)) throw new Error("that copy has nothing in it");
      fbClose();
      $("msg").className = "msg hidden";
      showPreview(parsed);
      if (parsed.photoNote) $("p_detail").textContent += ` · ${parsed.photoNote}`;
      try { $("p_title").focus({ preventScroll: true }); } catch (e) {}
    } catch (e) { b.disabled = false; if (sub) sub.textContent = was; toast({ message: `⚠️ Couldn't Read That Copy: ${fbErr(e)}` }); }
  }
  if (folder) {
    fbShow();
    $("fbk_drive").addEventListener("click", () => fbChoose("file"));
    $("fbk_exist").addEventListener("click", () => fbChoose("existing"));
    $("fbk_folder").addEventListener("click", () => fbChoose("tree"));
    $("fbk_pickcancel").addEventListener("click", () => { fbPicking = false; fbShow(); });
    $("fbk_change").addEventListener("click", () => { fbPicking = true; fbShow(); try { $("fbk_drive").focus(); } catch (e) {} });
    $("fbk_pro").addEventListener("click", () => proAsk("cloud"));
    $("fbk_now").addEventListener("click", () => { if (!tooSoon("fbnow")) fbNow(); });
    $("fbk_restore").addEventListener("click", () => { if (!tooSoon("fbrestore")) fbList(); });
    $("fbk_off").addEventListener("click", async () => {
      const pro = !!window.SiphonPro.active, file = folder.health().file;
      if (performance.now() - fbOffArmed > 5000) { fbOffArmed = performance.now(); $("fbk_off").textContent = pro ? "Tap Again To Turn Off" : "Tap Again To Forget"; clearTimeout(fbOffTimer); fbOffTimer = setTimeout(() => { fbOffArmed = -Infinity; fbShow(); }, 5000); return; }
      if (performance.now() - fbOffArmed < 500) return; // a double tap is not the confirmation
      fbOffArmed = -Infinity; clearTimeout(fbOffTimer);
      try { await folder.forget(); toast({ message: pro ? `✅ Cloud Backup Off · The Backup${file ? " File" : "s"} Already There Stay` : `✅ ${file ? "File" : "Folder"} Forgotten · The Backups In It Stay` }); }
      catch (e) { toast({ message: `⚠️ Couldn't Turn Off Cloud Backup: ${fbErr(e)}` }); }
      fbClose(); fbShow();
    });
    if (P.App && P.App.addListener) P.App.addListener("pause", () => { folder.paused().catch(() => {}); });
  }
  // a backup from the place was restored: the automatic runs may write there again (and back up what's here now)
  // (a restore from the backup place takes it over: release() notes that even when nothing was held, E16 #1)
  async function fbRestored() { if (!folder || !folder.status) return; const was = !!folder.status.hold; await folder.release(); if (!was) return; fbShow(); folder.changed(); }
  // app start and resume: check the place, keep the nightly job's Pro flag right, back up if a day has gone by, and say
  // once per problem and app start when something is wrong (also outside Phone Data)
  async function fbStart() {
    if (!folder) return null;
    await Promise.race([proReady, new Promise((res) => setTimeout(res, 8000))]);
    try { await folder.start(); } catch (e) { noteProblem(`Error: Cloud backup check failed: ${fbErr(e)}`); }
    const h = folder.health();
    fbShow();
    if (h && h.level === "warn" && h.toast && fbWarned !== h.problem) { fbWarned = h.problem; toast({ message: h.toast, duration: 10000 }); }
    if (h && h.level !== "warn") fbWarned = "";
    return h;
  }
  window.SiphonFolder = { start: fbStart, folder, show: fbShow }; // (tests)

  // ---- sheet import: Import From Spreadsheet Or App (app/www/importer.js). Free for everyone. A CSV / TSV / Excel file from a
  // spreadsheet or another app: match its columns, check what comes in, then save it as one batch (one Undo). Never replaces
  // anything: entries are added through FishLogic (source "import", importKey), the same file again skips what's already in,
  // and on Siphon Free new tanks past the limit come in archived, as a restore does. ----
  const SI = window.SiphonImport;
  let si = null;
  const siOpen = () => !$("sheetimp").classList.contains("hidden");
  const siTitle = (x) => String(x == null ? "" : x).trim().replace(/\s+/g, " ").replace(/(^|[\s(])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
  const siRec = (it) => { try { return JSON.parse(it.description) || {}; } catch (e) { return {}; } };
  // (volume through the card's one size reader, so a tank saved as "75g" or "48x18x21" has its size here too)
  const siGal = (d, name) => (window.ARC && window.ARC.rawTankGal ? window.ARC.rawTankGal(d, name) : null);
  const siTanks = () => store.lists.tanks.map((it) => { const d = siRec(it), g = siGal(d, it.summary); return { id: d.id, name: String(it.summary || d.name || ""), volume: g != null ? +g.toFixed(1) : d.volume, volumeUnit: g != null ? "gal" : d.volumeUnit, h: +d.dimH > 0 ? (d.dimUnit === "cm" ? +d.dimH / 2.54 : +d.dimH) : 0, archived: !!d.archived, wp: (Array.isArray(d.waterParams) ? d.waterParams : []).filter((x) => x && typeof x.k === "string" && /^c_/.test(x.k)).map((x) => ({ k: x.k, name: String(x.name == null ? "" : x.name) })) }; }).filter((t) => t.id);
  function siShow() {
    $("sheetimp").classList.remove("hidden");
    for (const id of ["cardview", "dataview"]) $(id).setAttribute("inert", "");
    $("sheetimp").scrollTop = 0;
    try { $("si_title").focus({ preventScroll: true }); } catch (e) {}
  }
  function siClose(msg) {
    if (si && si.busy) return false;
    $("sheetimp").classList.add("hidden");
    $("si_body").innerHTML = "";
    overlayInert(); // (the page behind stays inert only under the Pro sheet or Quick Tips)
    si = null;
    try { document.querySelector("label[for=sheetfile]").focus({ preventScroll: true }); } catch (e) {}
    if (msg) say(msg[0], msg[1]);
    return true;
  }
  // Android Back: the preview goes back to the columns, the columns close the import (not while it saves)
  function siBack() {
    if (!si) return siClose();
    if (si.busy) return true;
    if (si.step === "preview") { si.step = "map"; siDraw(); return true; }
    siClose(["Import cancelled. Nothing changed.", "ok"]);
    return true;
  }
  // the parts to import: one sheet, or every sheet of a workbook as one tank each
  // sheets that hold something other than one tank's log (Livestock, Expenses, Summary…) aren't made into tanks by "All Sheets"
  const SI_NOT_TANK = /^(livestock|stock|fish|inhabitants|animals|expenses?|purchases?|spending|money|costs?|budget|summary|totals?|overview|notes?|charts?|graphs?|templates?|instructions|read ?me|info|settings|lists?|lookups?|data validation)$/i;
  const siTankSheets = () => si.sheets.filter((sh) => !SI_NOT_TANK.test(String(sh.name).trim()));
  function siParts() {
    const pick = si.sheetPick;
    const sheets = pick === "all" ? siTankSheets() : [si.sheets[pick] || si.sheets[0]];
    const first = SI.analyze(sheets[0]);
    si.siphonLog = !!first.siphonLog;
    if (si.mapping && si.mapFor === `${pick}`) first.mapping = si.mapping.slice(); else { si.mapping = first.mapping.slice(); si.mapFor = `${pick}`; }
    const parts = [{ sheet: sheets[0], an: first, mapping: first.mapping, delim: si.delim }];
    for (const sh of sheets.slice(1)) {
      const an = SI.analyze(sh);
      // the columns chosen on the first sheet, for the same headings on the others
      const by = new Map(first.cols.map((c, k) => [c.heading.toLowerCase(), first.mapping[k]]));
      const mapping = an.cols.map((c, k) => (by.has(c.heading.toLowerCase()) ? by.get(c.heading.toLowerCase()) : an.mapping[k]));
      parts.push({ sheet: sh, an, mapping, delim: si.delim });
    }
    if (pick === "all") parts.forEach((p) => { if (!p.mapping.includes("tank")) p.tank = p.sheet.name; });
    return parts;
  }
  const siOpt = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
  function siDraw() {
    if (!si) return;
    const a = document.activeElement, keep = a && a.id && $("sheetimp").contains(a) ? a.id : null; // the box just changed keeps the focus
    if (si.step === "map") siDrawMap(); else if (si.step === "preview") siDrawPreview();
    if (keep && $(keep)) try { $(keep).focus({ preventScroll: true }); } catch (e) {}
  }
  function siDrawMap() {
    const parts = siParts(), an = parts[0].an;
    si.parts = parts;
    const tanks = siTanks();
    const qs = SI.questions(an, si.mapping, si.answers, { rows: parts[0].sheet.rows, fileName: si.name, tanks, sheetTanks: si.sheetPick === "all" });
    si.qs = qs;
    const lay = SI.layoutOf(an.cols, si.mapping);
    const rowsN = parts.reduce((n, p) => n + p.an.rowsTotal, 0);
    let h = `<div class="sistep">Step 1 Of 2 · Match Columns</div>`;
    const notes2 = [];
    if (parts.some((p) => p.an.transposed)) notes2.push("Dates Ran Across The Top: Turned So Each Date Is A Row");
    if (parts.some((p) => p.an.header2 != null)) notes2.push("Two Heading Rows: Read As One");
    if (an.colsCut) notes2.push(`Only The First 300 Columns Are Read: ${an.colsCut.toLocaleString("en-US")} More Left Out`);
    if (parts.some((p) => p.an.icp)) notes2.push("ICP Lab Results: Each Sample Comes In As One Water Test");
    h += `<section class="card"><div class="sifile"><span class="ic" aria-hidden="true">${si.kind === "xlsx" ? "📗" : "📄"}</span><div><b>${esc(si.name)}</b><span class="muted">${esc(`${rowsN.toLocaleString("en-US")} Row${rowsN === 1 ? "" : "s"} · ${an.cols.length} Column${an.cols.length === 1 ? "" : "s"} · ${SI.LAYOUT_LABEL[lay]}`)}</span></div></div>`;
    if (si.sheets.length > 1) {
      h += `<label class="lbl" for="si_sheet">Sheet</label><select class="text" id="si_sheet">${si.sheets.map((s, k) => siOpt(String(k), `${s.name}`, String(si.sheetPick))).join("")}${siTankSheets().length > 1 ? siOpt("all", `All ${siTankSheets().length} Tank Sheets (One Tank Each)`, String(si.sheetPick)) : ""}</select>`;
      const other = si.sheets.filter((sh) => SI_NOT_TANK.test(String(sh.name).trim()));
      if (si.sheetPick === "all" && other.length) h += `<div class="muted small" style="margin-top:6px">${esc(`Not Included: ${other.map((x) => x.name).join(", ")}. Import ${other.length === 1 ? "It" : "Them"} on ${other.length === 1 ? "Its" : "Their"} own.`)}</div>`;
    }
    if (notes2.length) h += `<div class="muted small" id="si_fnote" style="margin-top:6px">${esc(notes2.join(" · "))}</div>`;
    h += `</section>`;
    if (qs.length) {
      h += `<section class="card"><h2>A Few Questions</h2>`;
      for (const q of qs) {
        if (q.kind === "tank") {
          const val = si.answers.tank != null ? si.answers.tank : q.value;
          const hit = tanks.find((t) => t.name.toLowerCase() === String(val).trim().toLowerCase());
          const sel = si.tankSel != null ? si.tankSel : hit ? hit.id : lay === "purchases" ? "__none__" : "__new__";
          si.tankSel = sel;
          h += `<div class="siq"><label class="lbl" for="si_q_tank">${esc(q.label)}</label><select class="text" id="si_q_tank">${tanks.map((t) => siOpt(t.id, t.name, sel)).join("")}${siOpt("__new__", "New Tank", sel)}${lay === "purchases" ? siOpt("__none__", "No Tank", sel) : ""}</select>`;
          if (sel === "__new__") h += `<label class="lbl" for="si_q_tankname">New Tank Name</label><input class="text" id="si_q_tankname" maxlength="200" autocomplete="off" value="${esc(si.newTankName != null ? si.newTankName : hit ? "" : val)}" aria-label="New Tank Name">`;
          h += `</div>`;
        } else if (q.kind === "date") {
          const val = si.answers[q.id] != null ? si.answers[q.id] : q.value;
          h += `<div class="siq"><label class="lbl" for="si_q_${esc(q.id)}">${esc(q.label)}</label><input class="text" type="date" id="si_q_${esc(q.id)}" data-qd="${esc(q.id)}" value="${esc(val)}"></div>`;
        } else h += `<div class="siq"><label class="lbl" for="si_q_${esc(q.id)}">${esc(q.label)}</label><select class="text" id="si_q_${esc(q.id)}" data-q="${esc(q.id)}">${q.options.map(([v, l]) => siOpt(v, l, q.value)).join("")}</select></div>`;
      }
      h += `</section>`;
    }
    h += `<section class="card"><h2>Columns</h2><div class="muted">Each column's best guess, with what's in it. Change any that's wrong, or Skip it.</div><ul class="sicols">`;
    an.cols.forEach((c, k) => {
      const v = si.mapping[k];
      h += `<li class="${v === "skip" ? "off" : ""}"><label class="h" for="si_c${k}">${esc(c.heading)}<span class="sm">${c.samples.length ? esc(c.samples.join(" · ")) : "Empty"}</span></label><select class="text" id="si_c${k}" data-col="${k}">${SI.TARGETS.map(([t, l]) => siOpt(t, t === "custom" && c.name ? `Other Number: ${c.name}` : l, v)).join("")}</select></li>`;
    });
    h += `</ul></section>`;
    h += `<div class="row"><button id="si_cancel">Cancel</button><button class="primary" id="si_check">Check Import</button></div>`;
    $("si_body").innerHTML = h;
    const bindSel = (id, fn) => { const el = $(id); if (el) el.addEventListener("change", fn); };
    bindSel("si_sheet", (e) => { si.sheetPick = e.target.value === "all" ? "all" : +e.target.value; si.mapping = null; si.answers = {}; si.tankSel = null; si.newTankName = null; siDraw(); });
    bindSel("si_q_tank", (e) => { si.tankSel = e.target.value; siDraw(); });
    const tn = $("si_q_tankname"); if (tn) tn.addEventListener("input", (e) => { si.newTankName = e.target.value; });
    $("si_body").querySelectorAll("select[data-q]").forEach((el) => el.addEventListener("change", (e) => { si.answers[e.target.dataset.q] = e.target.value; }));
    $("si_body").querySelectorAll("input[data-qd]").forEach((el) => el.addEventListener("change", (e) => { si.answers[e.target.dataset.qd] = e.target.value; }));
    $("si_body").querySelectorAll("select[data-col]").forEach((el) => el.addEventListener("change", (e) => {
      const k = +e.target.dataset.col, v = e.target.value;
      // one Date, Tank, Time… at a time: picking it again moves it here (the other goes to Keep As Note)
      if (!["skip", "note", "custom"].includes(v)) si.mapping.forEach((x, j) => { if (j !== k && x === v) si.mapping[j] = "note"; });
      si.mapping[k] = v;
      const y = $("sheetimp").scrollTop; siDraw(); $("sheetimp").scrollTop = y;
      const back = $(`si_c${k}`); if (back) try { back.focus({ preventScroll: true }); } catch (err) {}
    }));
    $("si_cancel").addEventListener("click", () => siClose(["Import cancelled. Nothing changed.", "ok"]));
    $("si_check").addEventListener("click", siCheck);
  }
  const siWarn = (text) => { let m = $("si_warn"); if (!m) { m = document.createElement("div"); m.id = "si_warn"; m.setAttribute("role", "alert"); } m.className = "msg bad"; m.textContent = text; const at = $("si_check") ? $("si_check").closest(".row") : $("si_go") ? $("si_go").closest(".row") : null; if (at) at.parentNode.insertBefore(m, at); m.scrollIntoView({ block: "nearest" }); };
  function siProgress(title) {
    $("si_body").innerHTML = `<section class="card" aria-busy="true"><h2 id="si_ptitle">${esc(title)}</h2><div class="siprog" role="progressbar" aria-labelledby="si_ptitle" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="si_pbar"></i></div><div class="muted" id="si_ptext" role="status">Starting…</div></section>`;
    return (done, total, word) => {
      const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 100;
      const bar = $("si_pbar"); if (bar) { bar.style.width = `${pct}%`; bar.parentNode.setAttribute("aria-valuenow", String(pct)); }
      const t = $("si_ptext"); if (t) t.textContent = `${word} ${done.toLocaleString("en-US")} Of ${total.toLocaleString("en-US")}`;
    };
  }
  async function siCheck() {
    if (!si || si.busy) return;
    const an = si.parts[0].an, lay = SI.layoutOf(an.cols, si.mapping);
    const has = (t) => si.mapping.includes(t);
    const sq = si.qs.find((q) => q.kind === "date"), sd = sq ? (si.answers[sq.id] != null ? si.answers[sq.id] : sq.value) : null;
    const tmw = new Date(Date.now() + 864e5), tmwS = `${tmw.getFullYear()}-${String(tmw.getMonth() + 1).padStart(2, "0")}-${String(tmw.getDate()).padStart(2, "0")}`;
    if (sq && !(/^\d{4}-\d{2}-\d{2}$/.test(String(sd)) && sd >= "1990-01-01" && sd <= tmwS)) { siWarn("⚠️ Pick The Sample Date (Not In The Future)"); return; }
    if (lay !== "livestock" && !has("date") && !sq) { siWarn("⚠️ Pick Which Column Is The Date"); return; }
    if (lay === "long" && !(has("param") && has("value"))) { siWarn("⚠️ Pick Both The Parameter Name And The Value Columns"); return; }
    if (lay === "livestock" && !has("count")) { siWarn("⚠️ Pick Which Column Is The Livestock Count"); return; }
    if (lay === "purchases" && !has("price")) { siWarn("⚠️ Pick Which Column Is The Price"); return; }
    if (!si.mapping.some((t) => !["skip", "date", "time", "tank", "note"].includes(t)) && !has("note")) { siWarn("⚠️ Nothing To Import: Every Column Is Skipped"); return; }
    // the tank a file without a Tank column is for
    const answers = { ...si.answers };
    for (const q of si.qs) if (q.kind !== "tank" && answers[q.id] == null) answers[q.id] = q.value;
    if (si.qs.some((q) => q.kind === "tank")) {
      if (si.tankSel === "__none__") answers.tank = "";
      else if (si.tankSel === "__new__") {
        const nm = siTitle($("si_q_tankname") ? $("si_q_tankname").value : si.newTankName || "");
        if (!nm) { siWarn("⚠️ Name The New Tank"); return; }
        if (siTanks().some((t) => t.name.trim().toLowerCase() === nm.toLowerCase())) { siWarn(`⚠️ ${nm} Is Already A Tank: Pick It From The List`); return; }
        answers.tank = nm;
      } else { const t = siTanks().find((x) => x.id === si.tankSel); answers.tank = t ? t.name : ""; }
    }
    si.busy = true;
    const prog = siProgress("Reading Your File");
    try {
      // labels: each tank's earlier import labels (a tank renamed since an import still finds those rows as duplicates)
      const keys = new Set(), labels = new Map();
      for (const it of store.lists.log) {
        const d = siRec(it); if (d.importKey) keys.add(d.importKey); if (Array.isArray(d.importParts)) d.importParts.forEach((k) => keys.add(k));
        if (d.importKey && typeof d.importTank === "string" && d.tankId) { if (!labels.has(d.tankId)) labels.set(d.tankId, new Set()); labels.get(d.tankId).add(d.importTank); }
      }
      const parts = si.parts.map((p, i) => (i === 0 ? { ...p, mapping: si.mapping } : p));
      si.plan = await SI.plan(parts, answers, { tanks: siTanks(), keys, labels, onProgress: (d, t) => prog(d, t, "Row") });
      si.planArgs = { parts, answers, keys, labels };
      si.map = Object.create(null); // keyed by the file's tank names ("__proto__" is one like any other)
      for (const t of si.plan.tankList) si.map[t.label.toLowerCase()] = t.existing ? { id: t.existing } : { name: siTitle(t.label) };
      si.step = "preview";
    } catch (e) {
      si.busy = false; si.step = "map"; siDraw(); siWarn(`⚠️ Couldn't Read That File: ${(e && e.message) || e}`); return;
    }
    si.busy = false;
    siDraw();
    $("sheetimp").scrollTop = 0;
  }
  // a controller file (more than 2 tests a day): Readings To Keep, Every Reading / One Per Hour / One Per Day; the file
  // is read again with the choice (the tanks' Import Into picks stay)
  async function siThin(v) {
    if (!si || si.busy || !si.planArgs) return;
    si.answers.thin = v;
    si.busy = true;
    const prog = siProgress("Reading Your File"), a = si.planArgs;
    try {
      const plan = await SI.plan(a.parts, { ...a.answers, thin: v }, { tanks: siTanks(), keys: a.keys, labels: a.labels, onProgress: (d, t) => prog(d, t, "Row") });
      for (const t of plan.tankList) { const k = t.label.toLowerCase(); if (!si.map[k]) si.map[k] = t.existing ? { id: t.existing } : { name: siTitle(t.label) }; }
      si.plan = plan; a.answers = { ...a.answers, thin: v };
    } catch (e) { si.busy = false; siDraw(); siWarn(`⚠️ Couldn't Read That File: ${(e && e.message) || e}`); return; }
    si.busy = false;
    const y = $("sheetimp").scrollTop; siDraw(); $("sheetimp").scrollTop = y;
    toast({ message: `✅ Keeping ${SI.THIN_LABEL[v]}: ${si.plan.counts.test.toLocaleString("en-US")} Water Test${si.plan.counts.test === 1 ? "" : "s"} To Import`, duration: 4000 });
  }
  // Siphon Free: the new tanks past the free slots come in archived (the most used stay active), as a restore does; the
  // tanks already on the phone stay as they are
  function siArchived() {
    if (limitOff()) return [];
    const p = si.plan;
    const counted = store.lists.tanks.filter((it) => { const d = siRec(it); return d.id && !d.archived && !(d.sample === true && /^Sample: /.test(String(it.summary || ""))); }).length;
    const slots = Math.max(0, FREE_TANKS - counted);
    const fresh = p.tankList.filter((t) => !si.map[t.label.toLowerCase()].id);
    if (fresh.length <= slots) return [];
    const items = fresh.map((t) => ({ summary: si.map[t.label.toLowerCase()].name, description: JSON.stringify({ id: t.label.toLowerCase() }) }));
    const logs = p.entries.map((e) => ({ tankId: e.tankLabel.toLowerCase(), date: e.date }));
    return pastLimit(items, logs, slots);
  }
  function siDrawPreview() {
    const p = si.plan, tanks = siTanks();
    const over = siArchived(), archive = new Set(over.map((it) => JSON.parse(it.description).id));
    for (const t of p.tankList) { const m = si.map[t.label.toLowerCase()]; if (!m.id) m.archive = archive.has(t.label.toLowerCase()); }
    const newN = p.tankList.filter((t) => !si.map[t.label.toLowerCase()].id).length;
    const n = p.entries.length;
    let h = `<div class="sistep">Step 2 Of 2 · Check And Import</div>`;
    h += `<section class="card"><div class="sisum" id="si_sum">${esc(SI.summaryLine(p, newN) || "Nothing To Import")}</div>`;
    // Siphon's own Full Log: say what doesn't come back as it was (D1 #9)
    if (si.siphonLog) h += `<div class="msg warn" id="si_fulllog" style="margin:10px 0">${esc("This is Siphon's own Full Log: water tests, water changes, top offs, feedings and purchases come back as they were, and every other entry (Added, Sales, Losses, Health, Doses…) comes in as a note with its details, so livestock counts and Money aren't changed. To move everything to another phone, use Export → Full Backup, then Phone Data → Restore.")}</div>`;
    const c = p.counts, stat = (v, l) => (v ? `<div class="stat"><b>${v.toLocaleString("en-US")}</b><span>${esc(l)}</span></div>` : "");
    const stats = stat(c.test, "Water Tests") + stat(c.wc, "Water Changes") + stat(c.topoff, "Top Offs") + stat(c.feed, "Feedings") + stat(c.added, "Livestock") + stat(c.expense, "Purchases") + stat(c.note, "Notes");
    if (stats) h += `<div class="sistats">${stats}</div>`;
    if (p.dense) h += `<label class="lbl" for="si_thin">Readings To Keep</label><select class="text" id="si_thin">${["all", "hour", "day"].map((v) => siOpt(v, v === "all" ? "Every Reading" : `${SI.THIN_LABEL[v]} (The First In Each)`, p.thin)).join("")}</select><div class="muted small">This file has many tests a day. One Per Hour keeps the graphs clear.</div>`;
    if (p.dupes) h += `<div class="muted" id="si_dupes">${esc(`${p.dupes.toLocaleString("en-US")} ${p.dupes === 1 ? "Entry" : "Entries"} Already Imported Before: Skipped As Duplicates`)}</div>`;
    if (p.datedToday) h += `<div class="muted" id="si_today">${esc(`${p.datedToday.toLocaleString("en-US")} Livestock ${p.datedToday === 1 ? "Row Has" : "Rows Have"} No Date: Added As Of Today`)}</div>`;
    if (p.empty) h += `<div class="muted">${esc(`${p.empty.toLocaleString("en-US")} Empty Row${p.empty === 1 ? "" : "s"} Left Out`)}</div>`;
    if (over.length) h += `<div class="msg warn" id="si_limit" style="margin:10px 0 0">${esc(limitWarn(over))}</div>`;
    h += `</section>`;
    if (p.tankList.length) {
      h += `<section class="card"><h2>Tanks</h2><ul class="sitanks">`;
      p.tankList.forEach((t, k) => {
        const m = si.map[t.label.toLowerCase()];
        const into = m.id ? tanks.find((x) => x.id === m.id) : null;
        h += `<li><div class="tn">${esc(into ? into.name : m.name)}${m.id ? "" : `<span class="new">New</span>`}</div>`;
        h += `<div class="muted small">${esc(`${t.entries.toLocaleString("en-US")} ${t.entries === 1 ? "Entry" : "Entries"} · From ${SI.fmtDate(t.firstDate)}${t.label.toLowerCase() !== (into ? into.name : m.name).toLowerCase() ? ` · "${t.label}" In The File` : ""}`)}</div>`;
        if (m.archive) h += `<div class="small arch">🗄️ Comes in archived (free limit of ${FREE_TANKS} tanks)</div>`;
        h += `<label class="lbl" for="si_tm${k}">Import Into</label><select class="text" id="si_tm${k}" data-tk="${k}">${siOpt("", "New Tank", m.id || "")}${tanks.map((x) => siOpt(x.id, `${x.name}${x.archived ? " (Archived)" : ""}`, m.id || "")).join("")}</select>`;
        if (!m.id) h += `<label class="lbl" for="si_tn${k}">New Tank Name</label><input class="text" id="si_tn${k}" data-tk="${k}" maxlength="200" autocomplete="off" value="${esc(m.name)}">`;
        h += `</li>`;
      });
      h += `</ul></section>`;
    }
    if (n) {
      // a sample spread over the file: first, middle, last
      const idx = [...new Set([0, 1, 2, Math.floor(n / 2), n - 2, n - 1].filter((i) => i >= 0 && i < n))].sort((a, b) => a - b);
      const names = Object.create(null);
      for (const t of p.tankList) { const m = si.map[t.label.toLowerCase()]; const x = m.id ? tanks.find((y) => y.id === m.id) : null; names[t.label.toLowerCase()] = x ? x.name : m.name; }
      h += `<section class="card"><h2>How They'll Look</h2><ul class="sisample" id="si_sample">${idx.map((i) => { const e = p.entries[i]; return `<li>${esc(SI.entryLine(e, e.tankLabel ? names[e.tankLabel.toLowerCase()] : ""))}</li>`; }).join("")}</ul>`;
      h += `</section>`;
    }
    const listOf = (arr, title, id) => (arr.length ? `<details id="${id}"><summary>${esc(title)}</summary><ul>${arr.slice(0, 200).map((x) => `<li>${esc(`Row ${x.row}: ${x.reason}`)}</li>`).join("")}${arr.length > 200 ? `<li>${esc(`+${(arr.length - 200).toLocaleString("en-US")} More`)}</li>` : ""}</ul></details>` : "");
    const sk = listOf(p.skipped, `${p.skipped.length.toLocaleString("en-US")} Row${p.skipped.length === 1 ? "" : "s"} Skipped`, "si_skipped") + listOf(p.problems, `${p.problems.length.toLocaleString("en-US")} Value${p.problems.length === 1 ? "" : "s"} Left Out`, "si_problems");
    if (sk) h += `<section class="card"><h2>Left Out</h2>${sk}</section>`;
    if (!n) h += `<div class="msg warn" id="si_none">${esc(p.dupes ? "Nothing New To Import: Everything in this file is already on the phone." : "Nothing To Import: Check the columns on the step before.")}</div>`;
    h += `<div class="row"><button id="si_back">Back</button><button class="primary" id="si_go"${n ? "" : " disabled"}>${esc(n ? `Import ${n.toLocaleString("en-US")} ${n === 1 ? "Entry" : "Entries"}` : "Import")}</button></div>`;
    $("si_body").innerHTML = h;
    $("si_body").querySelectorAll("select[data-tk]").forEach((el) => el.addEventListener("change", (e) => {
      const t = p.tankList[+e.target.dataset.tk], m = si.map[t.label.toLowerCase()];
      si.map[t.label.toLowerCase()] = e.target.value ? { id: e.target.value } : { name: m.name || siTitle(t.label) };
      const y = $("sheetimp").scrollTop; siDraw(); $("sheetimp").scrollTop = y;
    }));
    // typing a name only changes the name shown (no redraw: the tap on Import right after must land)
    $("si_body").querySelectorAll("input[data-tk]").forEach((el) => el.addEventListener("input", (e) => {
      const t = p.tankList[+e.target.dataset.tk]; si.map[t.label.toLowerCase()].name = e.target.value;
      const tn = e.target.closest("li") && e.target.closest("li").querySelector(".tn"); if (tn && tn.firstChild) tn.firstChild.textContent = siTitle(e.target.value) || t.label;
    }));
    $("si_back").addEventListener("click", () => { si.step = "map"; siDraw(); $("sheetimp").scrollTop = 0; });
    $("si_go").addEventListener("click", siSave);
    $("si_thin")?.addEventListener("change", (e) => siThin(e.target.value));
  }
  async function siSave() {
    if (!si || si.busy || !si.plan.entries.length) return;
    const p = si.plan, tanks = siTanks();
    // new tank names: filled in, not one already on the phone, not two the same
    const names = new Set();
    for (const t of p.tankList) {
      const m = si.map[t.label.toLowerCase()];
      if (m.id) continue;
      const nm = siTitle(m.name);
      if (!nm) { siWarn("⚠️ Give Every New Tank A Name"); return; }
      if (tanks.some((x) => x.name.trim().toLowerCase() === nm.toLowerCase())) { siWarn(`⚠️ ${nm} Is Already A Tank: Pick It Under Import Into`); return; }
      if (names.has(nm.toLowerCase())) { siWarn(`⚠️ Two New Tanks Are Both Called ${nm}`); return; }
      names.add(nm.toLowerCase()); m.name = nm;
    }
    const over = siArchived(), archive = new Set(over.map((it) => JSON.parse(it.description).id));
    const map = {};
    for (const t of p.tankList) { const m = si.map[t.label.toLowerCase()]; map[t.label.toLowerCase()] = m.id ? { id: m.id } : { name: m.name, archive: archive.has(t.label.toLowerCase()) }; }
    si.busy = true;
    const prog = siProgress("Importing");
    dropUndo();
    let res;
    try {
      res = await lockRun(async () => {
        const b = await SI.build(store.lists, p, map, FishLogic, { onProgress: (d, t) => prog(d, t, "Entry"), galOf: (r) => siGal(r) });
        if (!b.ok) return b;
        const t = $("si_ptext"); if (t) t.textContent = "Saving…";
        await store.applyOps(b.ops); // one journalled save: all of it, or none of it
        return b;
      });
    } catch (e) { res = { ok: false, error: `Couldn't save on this phone: ${(e && e.message) || e}` }; }
    si.busy = false;
    if (local) local.notify();
    if (!res || !res.ok) {
      si.step = "preview"; siDraw();
      siWarn(`⚠️ Not Imported: ${(res && res.error) || "unknown error"}. Nothing changed.`);
      return;
    }
    const c = p.counts, bits = [];
    if (c.test) bits.push(p.readingsWord ? plural(p.readings, "Reading") : plural(c.test, "Water Test")); if (c.wc) bits.push(plural(c.wc, "Water Change")); if (c.topoff) bits.push(plural(c.topoff, "Top Off")); if (c.feed) bits.push(plural(c.feed, "Feeding"));
    if (c.added) bits.push(plural(c.added, "Livestock Row")); if (c.expense) bits.push(plural(c.expense, "Purchase")); if (c.note) bits.push(plural(c.note, "Note"));
    const tn = p.tankList.length;
    const arch = [...archive].length;
    const msg = `✅ Imported ${bits.join(", ")}${tn ? ` Into ${plural(tn, "Tank")}${res.made.tanks ? ` (${res.made.tanks} New)` : ""}` : ""}${p.skippedCols ? `, Skipped ${plural(p.skippedCols, "Column")}` : ""}${p.thinned ? ` · ${SI.THIN_LABEL[p.thin]} Kept` : ""}${p.dupes ? ` · ${p.dupes.toLocaleString("en-US")} Duplicates Skipped` : ""}${arch ? ` · 🗄️ ${limitText(arch)}` : ""}`;
    const undo = res.undo;
    siClose();
    render();
    say(msg, "ok");
    if (importFromWelcome && store.lists.tanks.length && startCard()) show("card"); // from the welcome: straight to the tanks it brought
    if (res.made.tanks) tipsAfterRestore({ tanks: res.made.tanks });
    toast({ message: msg, duration: 12000, action: { text: "Undo", action: () => siUndo(undo) } });
  }
  async function siUndo(undo) {
    try {
      const r = await lockRun(async () => {
        const u = SI.undoOps(store.lists, undo);
        if (!u.ok) return u;
        if (u.ops.length) await store.applyOps(u.ops);
        return u;
      });
      if (local) local.notify();
      render();
      const m = r.ok ? `↩️ Import Undone: ${plural(r.removed, "Entry", "Entries")} Removed${undo.tanks.length ? ` · ${plural(undo.tanks.length, "Tank")} Removed` : ""}` : r.error;
      toast({ message: m }); say(m, r.ok ? "ok" : "bad");
    } catch (e) { const m = `⚠️ Not Undone: ${(e && e.message) || e}`; toast({ message: m }); say(m, "bad"); }
  }
  async function siFile(f) {
    if (!SI) { say("⚠️ The importer didn't load. Close the app and open it again.", "bad"); return; }
    let bytes;
    try { bytes = new Uint8Array(await f.arrayBuffer()); }
    catch (e) { say("⚠️ Couldn't read that file.", "bad"); return; }
    if (bytes.length > 40 * 1024 * 1024) { say("⚠️ That File Is Too Big (Over 40 MB): Save Just The Rows You Need As CSV", "bad"); return; }
    let r;
    try { r = await SI.readFile({ name: f.name || "", bytes }); } catch (e) { r = { ok: false, error: `That file couldn't be read. ${SI.SAVE_AS_CSV}` }; }
    if (!r.ok) { say(`⚠️ ${r.error}`, "bad"); return; }
    si = { name: f.name || "Spreadsheet", sheets: r.sheets, kind: r.kind, delim: r.delim, sheetPick: 0, mapping: null, answers: {}, step: "map", busy: false, tankSel: null, newTankName: null };
    $("msg").className = "msg hidden";
    siShow();
    siDraw();
  }
  $("sheetfile").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (f) siFile(f);
  });
  $("si_close").addEventListener("click", () => { if (si && si.busy) return; siClose(["Import cancelled. Nothing changed.", "ok"]); });
  $("sheettpl").addEventListener("click", async () => {
    if (tooSoon("sheettpl")) return;
    const name = "siphon-import-template.csv", text = SI ? SI.template() : "";
    try {
      const save = window.ARC && window.ARC.saveFile;
      if (save) { const m = await save({ name, text, mime: "text/csv" }); say(m === "Not Shared" ? "Not Shared" : `✅ ${m || `Shared ${name}`}. Fill it in, then choose it above.`, "ok"); return; }
      const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
      const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      say(`✅ Downloaded ${name}. Fill it in, then choose it above.`, "ok");
    } catch (e) { say(`⚠️ Couldn't make the template: ${(e && e.message) || e}.`, "bad"); }
  });
  // ---- Play review (test420–429): Google Play's In-App Review card at a happy moment, Play builds only ----
  // Google's rules (developer.android.com, in-app reviews): no "Do you like Siphon?" question first, never from a button,
  // the card shown as Play draws it, and nothing said to the person whether it showed or failed. Play decides whether it
  // shows (its own quota). The happy moments: a water change logged when the phone has 10 or more, or a tank shared from
  // Share Tank. Only when the app was installed 7+ days ago, opened on 5+ different days, no crash in the last 7 days, not
  // in the first minute after it opened, and not while a form is open; at most 3 asks ever, 90+ days apart. The counters
  // stay on this phone (localStorage `siphon/review`). Rules and why: docs/playbook/DECISIONS.md (2026-12-23).
  const RV_KEY = "siphon/review", RV_DAY = 86400000;
  const RV = { installDays: 7, openDays: 5, crashDays: 7, launchMs: 60000, spacingDays: 90, maxAsks: 3, wcMin: 10, waitMs: 180000, retryMs: 5000, firstMs: 2500 };
  const rvDayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const rvLoad = () => {
    try { const o = JSON.parse(window.localStorage.getItem(RV_KEY) || "null"); if (o && typeof o === "object" && !Array.isArray(o)) return { first: +o.first || 0, days: +o.days || 0, lastDay: String(o.lastDay || ""), lastCrash: +o.lastCrash || 0, asks: Array.isArray(o.asks) ? o.asks.filter((x) => Number.isFinite(+x)).map(Number) : [] }; } catch (e) {}
    return { first: 0, days: 0, lastDay: "", lastCrash: 0, asks: [] };
  };
  const rvSave = (o) => { try { window.localStorage.setItem(RV_KEY, JSON.stringify(o)); } catch (e) {} };
  // a crash: an uncaught error in the problems log (app.js `problems()`; app/www/problems.js's log too once it's there)
  function rvCrashSince(since) {
    const PL = window.SiphonProblems;
    try { if (PL && typeof PL.crashedSince === "function") return !!PL.crashedSince(since); } catch (e) {}
    // the log keeps 20 entries, ⚠️ messages too, so the last crash is also kept on its own (`lastCrash`)
    if ((+rvLoad().lastCrash || 0) >= since) return true;
    // the log's times are UTC ("2026-12-20 15:00", from toISOString)
    return problems().some((p) => /^Error:/.test(String(p.m || "")) && new Date(`${String(p.t || "").replace(" ", "T")}Z`).getTime() >= since);
  }
  const rvCrashed = () => { try { const o = rvLoad(); o.lastCrash = Date.now(); rvSave(o); } catch (e) {} };
  window.addEventListener("error", rvCrashed);
  window.addEventListener("unhandledrejection", rvCrashed);
  // the rules, without side effects: { ok, why } (why names the first rule that said no)
  function rvDecide(o, x) {
    if (!x.play) return { ok: false, why: "not a Google Play build" };
    if (!x.plugin) return { ok: false, why: "no review plugin" };
    if (o.asks.length >= RV.maxAsks) return { ok: false, why: "asked enough" };
    const last = o.asks.length ? Math.max(...o.asks) : 0;
    if (last && x.now - last < RV.spacingDays * RV_DAY) return { ok: false, why: "asked in the last 90 days" };
    if (!x.installed || x.now - x.installed < RV.installDays * RV_DAY) return { ok: false, why: "installed under 7 days" };
    if (o.days < RV.openDays) return { ok: false, why: "opened on under 5 days" };
    if (x.crashed) return { ok: false, why: "a crash in the last 7 days" };
    if (x.now - x.launched < RV.launchMs) return { ok: false, why: "first minute after opening" };
    if (x.busy) return { ok: false, why: "a form is open" };
    return { ok: true, why: "" };
  }
  let rvLaunched = Date.now(), rvInstalled = 0, rvAsking = false, rvTimer = null, rvMoment = 0;
  // a day the app was opened (app start, and coming back to it)
  function rvOpened() {
    const o = rvLoad(), now = Date.now(), day = rvDayOf(now);
    if (!o.first) o.first = now;
    if (o.lastDay !== day) { o.days += 1; o.lastDay = day; }
    rvSave(o);
  }
  rvOpened();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { rvLaunched = Date.now(); rvOpened(); } });
  const RVP = () => (P && P.SiphonReview) || null;
  if (native && RVP() && RVP().installedAt) RVP().installedAt().then((r) => { rvInstalled = +(r && r.firstInstall) || 0; if (IOS && r && r.listing) $("ratecard").classList.remove("hidden"); }).catch(() => {});
  // mid-form: a field being typed in, a sheet over the card, Phone Data, or a card form (add / edit / move / log entry)
  function rvBusy() {
    try {
      if (document.visibilityState === "hidden") return true;
      if (!$("dataview").classList.contains("hidden")) return true;
      for (const id of ["prosheet", "sheetimp", "tips"]) { const el = $(id); if (el && !el.classList.contains("hidden")) return true; }
      const typing = (el) => !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
      if (typing(document.activeElement)) return true;
      if (!card) return true;
      if (card.shadowRoot && typing(card.shadowRoot.activeElement)) return true;
      const s = card._state || {};
      if (s.editLog || s.editing || s.moving || s.sharing || s.coach != null || card._pv || (card._ptl && (card._ptl.view || card._ptl.cmp))) return true; // a form, Share Tank, the tour, a photo
      if (s.modal) return true;
      return false;
    } catch (e) { return true; }
  }
  const rvContext = () => ({ play: !!playBuild, plugin: !!(native && RVP() && RVP().requestReview), now: Date.now(), installed: rvInstalled || rvLoad().first || Date.now(), launched: rvLaunched, crashed: rvCrashSince(Date.now() - RV.crashDays * RV_DAY), busy: rvBusy() });
  // a happy moment: ask now if every rule says yes; when only "first minute" or "a form is open" stands in the way, look
  // again every few seconds for up to 3 minutes, then let the moment go
  function rvHappy(kind) {
    if (!playBuild || rvAsking) return;
    rvMoment = Date.now();
    clearTimeout(rvTimer);
    const tryNow = () => {
      if (rvAsking) return;
      const o = rvLoad(), d = rvDecide(o, rvContext());
      window.__lastReviewWhy = d.why || "asked";
      if (d.ok) { rvAsk(o, kind); return; }
      if ((d.why === "first minute after opening" || d.why === "a form is open") && Date.now() - rvMoment < RV.waitMs) rvTimer = setTimeout(tryNow, RV.retryMs);
    };
    rvTimer = setTimeout(tryNow, RV.firstMs); // the "✅ Logged" toast is read first
  }
  async function rvAsk(o, kind) {
    rvAsking = true;
    o.asks.push(Date.now()); rvSave(o); // counted when asked: Play doesn't say whether its card showed
    try { await RVP().requestReview({ moment: kind }); } catch (e) { /* nothing is said to the person (Google's rule) */ }
    rvAsking = false;
  }
  // moment 1: a water change logged (the card's fish_log script, type wc) when the phone then holds 10 or more
  // (Try Sample Tanks' made-up water changes don't count)
  // (counts only as far as it needs to: a big log isn't read through on every water change)
  const rvWcCount = () => { let n = 0; for (const it of store.lists.log) { if (n >= RV.wcMin) break; try { const d = JSON.parse(it.description); if (d.type === "wc" && !d.sample) n++; } catch (e) { /* not a log entry */ } } return n; };
  if (local && local.hass && local.hass.connection && local.hass.connection.sendMessagePromise) {
    const conn = local.hass.connection, send = conn.sendMessagePromise.bind(conn);
    conn.sendMessagePromise = async (msg) => {
      const r = await send(msg);
      try {
        const d = msg && msg.domain === "script" && msg.service_data, ok = r && r.response && r.response.ok;
        // (Log For Several Tanks saves its water changes as one fish_batch)
        const wc = d && (msg.service === "fish_log" ? d.type === "wc" : msg.service === "fish_batch" && Array.isArray(d.calls) && d.calls.some((c, i) => c && c.service === "fish_log" && c.data && c.data.type === "wc" && r.response.results && r.response.results[i] && r.response.results[i].ok));
        if (wc && ok && rvWcCount() >= RV.wcMin) rvHappy("wc");
      } catch (e) {}
      return r;
    };
  }
  // moment 2: a tank shared (or saved to Photos) from Share Tank
  if (window.ARC && typeof window.ARC.sharePng === "function") {
    const sharePng = window.ARC.sharePng;
    // (a sample tank's share is no happy moment)
    const sampleNamed = (name) => store.lists.tanks.some((it) => { try { return String(it.summary) === String(name) && JSON.parse(it.description).sample === true; } catch (e) { return false; } });
    window.ARC.sharePng = async (opt) => { const r = await sharePng(opt); if (r !== "Not Shared") { try { if (!sampleNamed(opt && opt.title)) rvHappy("share"); } catch (e) {} } return r; };
  }
  // Settings → About: "Rate Siphon On Google Play" opens the listing (always there; it never calls the review card)
  const RATE_WEB = "https://play.google.com/store/apps/details?id=app.siphon.tanks";
  $("rateplay").addEventListener("click", async () => {
    if (tooSoon("rateplay")) return;
    try {
      const R = RVP();
      if (native && R && R.openListing) await R.openListing();
      else if (P.Browser && P.Browser.open) await P.Browser.open({ url: RATE_WEB });
      else (window.__openUrl || ((u) => { window.open(u, "_blank", "noopener"); }))(RATE_WEB);
      toast({ message: "⭐ Opening Siphon On Google Play…" });
    } catch (e) { toast({ message: `⚠️ Couldn't Open Google Play: ${(e && e.message) || e}` }); }
  });
  window.SiphonReview = { decide: rvDecide, rules: RV, load: rvLoad, busy: rvBusy, context: rvContext, happy: rvHappy };

  window.SiphonSheetImport = { open: (f) => siFile(f), back: () => (siOpen() ? siBack() : false), isOpen: siOpen };

  // ---- a screen made again for a new density (a Galaxy Fold unfolding: MainActivity asks for this first, then
  // recreates): the page, tab, open tank, open form and what was typed come back, for two minutes ----
  const KEEP = "fishroom/keep.screen";
  const KEEP_STATE = ["appTab", "open", "ttab", "ev", "modal", "logTank", "bfor", "saleFor", "saleType", "moneyTab", "appGroup", "sq", "edOpen"];
  window.__siphonSave = () => {
    try {
      if (!card) return false;
      const st = {}, s = card._state || {};
      KEEP_STATE.forEach((k) => { if (s[k] != null && typeof s[k] !== "function") st[k] = s[k]; });
      const fields = {};
      card.shadowRoot.querySelectorAll("input[id], select[id], textarea[id]").forEach((e) => { if (e.type === "file" || e.type === "password") return; fields[e.id] = e.type === "checkbox" || e.type === "radio" ? { c: !!e.checked } : { v: e.value }; });
      window.localStorage.setItem(KEEP, JSON.stringify({ at: Date.now(), nav: navTab, st, fields }));
      return true;
    } catch (e) { return false; }
  };
  function keepRestore() {
    let k = null;
    try { k = JSON.parse(window.localStorage.getItem(KEEP) || "null"); window.localStorage.removeItem(KEEP); } catch (e) { k = null; }
    if (!k || !card || !(Math.abs(Date.now() - (+k.at || 0)) < 120000)) return;
    try {
      if (k.nav && k.nav !== navTab) navGo(k.nav, false);
      Object.assign(card._state, k.st || {}, k.st && k.st.open ? { ttabKeep: true } : {}); // (the tank page's tab as it was, not Overview)
      card._render();
      const R = card.shadowRoot;
      Object.entries(k.fields || {}).forEach(([id, f]) => {
        const e = R.getElementById(id); if (!e || !f) return;
        if ("c" in f) e.checked = !!f.c; else if (e.value !== f.v) e.value = f.v;
        e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true }));
      });
    } catch (e) { /* a screen that can't come back starts fresh */ }
  }
  store.load().finally(() => { probStart().catch(() => {}); }).then(async () => { await loadOwner(); render(); navBuild(); setTimeout(keepRestore, 0); show("card"); remData = true; try { remLater(); } catch (e) {} setTimeout(maybeTips, 600); setTimeout(() => { try { widgetTake(); } catch (e) {} }, 300); started = window.HAAuth && !IOS ? haStart() : IOS ? phoneStart() : null; autoBackup().catch(() => {}); showAuto().catch(() => {}); fbStart().catch(() => {}); setTimeout(auGo, 0); return started; }).catch((e) => { $("dataview").classList.remove("hidden"); say(`⚠️ Couldn't open the phone data: ${e.message || e}. Close the app and open it again.`, "bad"); });
})();
