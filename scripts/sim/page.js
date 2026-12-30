// The parts of the simulation harness that run inside the app's page (scripts/sim/README in docs/playbook/sim-harness.md).
// Each function here is handed to Playwright (addInitScript / evaluate), so it must not use anything from this file's scope.
"use strict";

// ---------- before the store-shot stubs (Siphon only, passed as S.openApp's `init`) ----------
// scripts/store-shots.js's stand-in sets "Quick Tips seen" and "Money tile small" on every page load (right for screenshots,
// wrong for a first run): while the stubs run those two writes are ignored, and simPost puts setItem back.
function simPre() {
  try {
    const orig = Storage.prototype.setItem, skip = ["fishroom/pref.tipsSeen", "fishroom/pref.moneyTile"];
    Storage.prototype.setItem = function (k, v) { if (skip.includes(k) && !window.__simKeepShotPrefs) return; return orig.call(this, k, v); };
    window.__simRestoreSetItem = () => { Storage.prototype.setItem = orig; };
  } catch (e) { /* no storage */ }
}

// ---------- after the store-shot stubs, before the app's own scripts (every page load) ----------
// cfg: { app, platform: "android"|"ios", insets, textPct, offline, products: {lifetime, sub, iosMonthly, iosYearly}, prices }
// Every plugin call that the harness answers goes through window.__sim(op, arg) (a Playwright binding: the session).
function simPost(cfg) {
  if (window.__simPostDone) return; window.__simPostDone = true;
  if (window.__simRestoreSetItem) window.__simRestoreSetItem();
  const call = (op, arg) => (window.__sim ? window.__sim(op, arg === undefined ? null : arg) : Promise.resolve(null));
  const C = window.Capacitor || (window.Capacitor = { isNativePlatform: () => false });
  const P = C.Plugins || (C.Plugins = {});
  C.getPlatform = () => cfg.platform;
  const ios = cfg.platform === "ios";
  // the phone's safe areas (the app reads --sat / --sab), the phone's text size, offline
  const onRoot = (fn) => { if (document.documentElement) fn(document.documentElement); else document.addEventListener("DOMContentLoaded", () => fn(document.documentElement)); };
  if (cfg.insets) onRoot((d) => { d.style.setProperty("--sat", cfg.insets.top + "px"); d.style.setProperty("--sab", cfg.insets.bottom + "px"); });
  // the phone's font size (Android's Font Size setting: the WebView scales every font size, px ones too): each element gets
  // its own size times k. Sizes are read with these rules switched off, so nothing is scaled twice; new parts of the page
  // (and shadow roots) are picked up as they appear.
  if (cfg.textPct && cfg.textPct !== 100) {
    const k = cfg.textPct / 100, roots = new Set(), sheets = new Map(); let t = 0;
    const sheetOf = (root) => { let st = sheets.get(root); if (!st || !st.isConnected) { st = document.createElement("style"); st.setAttribute("data-simtext", ""); (root === document ? document.head || document.documentElement : root).appendChild(st); sheets.set(root, st); } return st; };
    const pass = () => {
      t = 0; if (!document.body) return;
      const els = []; const walk = (root) => { roots.add(root); for (const el of root.querySelectorAll("*")) { if (el.hasAttribute("data-simtext")) continue; els.push(el); if (el.shadowRoot) { if (!roots.has(el.shadowRoot)) mo.observe(el.shadowRoot, { childList: true, subtree: true }); walk(el.shadowRoot); } } };
      walk(document);
      for (const st of sheets.values()) st.disabled = true;
      const sizes = els.map((el) => Math.round(parseFloat(getComputedStyle(el).fontSize) * 2) / 2);
      for (const st of sheets.values()) st.disabled = false;
      const used = new Map();
      els.forEach((el, i) => { const v = String(sizes[i]); if (el.getAttribute("data-simfs") !== v) el.setAttribute("data-simfs", v); const r = el.getRootNode(); if (!used.has(r)) used.set(r, new Set()); used.get(r).add(v); });
      for (const [r, set] of used) { const st = sheetOf(r), css = [...set].sort().map((v) => `[data-simfs="${v}"]{font-size:${(+v * k).toFixed(1)}px !important}`).join("\n"); if (st.textContent !== css) st.textContent = css; }
    };
    const soon = () => { if (!t) t = setTimeout(pass, 120); };
    const mo = new MutationObserver((list) => { if (list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && !n.hasAttribute("data-simtext")))) soon(); });
    onRoot((d) => { mo.observe(d, { childList: true, subtree: true }); soon(); });
    document.addEventListener("DOMContentLoaded", soon); window.addEventListener("load", soon);
  }
  window.__simOffline = !!cfg.offline;
  try { Object.defineProperty(Navigator.prototype, "onLine", { configurable: true, get: () => !window.__simOffline }); } catch (e) {}

  // plugin listeners, kept so the harness can fire them (back button, resume, a notification tapped)
  const L = (window.__simListeners = {});
  const listen = (plugin) => (ev, fn) => {
    const k = plugin + ":" + ev, arr = (L[k] = L[k] || []); arr.push(fn);
    const h = { remove: async () => { const i = arr.indexOf(fn); if (i >= 0) arr.splice(i, 1); } };
    return Object.assign(Promise.resolve(h), h);
  };
  window.__simFire = (k, ev) => { const arr = L[k] || []; arr.slice().forEach((fn) => { try { fn(ev); } catch (e) { console.error("sim: listener " + k + ": " + e.message); } }); return arr.length; };
  const quiet = (base, name) => new Proxy(base, { get: (t, p) => (p in t ? t[p] : typeof p === "string" && p !== "then" ? async () => { call("plugin", name + "." + p); return {}; } : undefined) });

  // App: the back button, resume, exit
  const A0 = P.App || {};
  P.App = quiet(Object.assign({}, A0, {
    addListener: listen("App"), removeAllListeners: async () => {},
    exitApp: () => { call("exit"); },
    getLaunchUrl: A0.getLaunchUrl || (async () => undefined),
    getState: async () => ({ isActive: true }),
  }), "App");

  // the store: what this account owns comes from the session (pro command), and a purchase asks it
  const pr = cfg.prices, ids = cfg.products;
  const prod = (id, extra) => ({ identifier: id, priceString: pr[id][0], price: pr[id][1], currencyCode: "USD", title: id, description: "", ...extra });
  P.NativePurchases = quiet({
    isBillingSupported: async () => ({ isBillingSupported: true }),
    getProducts: async ({ productIdentifiers, productType } = {}) => {
      if (window.__simOffline) throw new Error("Network unavailable");
      const want = productIdentifiers || Object.keys(pr), out = [];
      for (const id of want) {
        if (!ios && id === ids.sub) { // Google Play: one subscription, its base plans and the trial offer each a "product"
          out.push(prod(id, { identifier: "monthly", planIdentifier: "monthly", priceString: pr.monthly[0], price: pr.monthly[1], offerToken: "sim-m" }));
          out.push(prod(id, { identifier: "yearly", planIdentifier: "yearly", priceString: pr.yearly[0], price: pr.yearly[1], offerToken: "sim-y" }));
          if (await call("trialOk")) out.push(prod(id, { identifier: "yearly", planIdentifier: "yearly", offerId: "yearly-trial", priceString: pr.yearly[0], price: pr.yearly[1], offerToken: "sim-yt" }));
        } else if (pr[id]) out.push(prod(id, ios && id === ids.iosYearly && (await call("trialOk")) ? { introductoryPrice: { subscriptionPeriod: { unit: 0, numberOfUnits: 7 }, paymentMode: 0, numberOfPeriods: 1, price: 0, priceString: "Free" }, introEligibility: 2 } : {}));
      }
      void productType; return { products: out };
    },
    getPurchases: async (o = {}) => ({ purchases: (await call("purchases", { productType: o.productType || "", platform: cfg.platform })) || [] }),
    purchaseProduct: async (o = {}) => {
      const r = await call("buy", { ...o, platform: cfg.platform });
      if (r && r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code });
      return r;
    },
    restorePurchases: async () => ({}), acknowledgePurchase: async () => ({}), consumePurchase: async () => ({}),
    manageSubscriptions: async () => { call("plugin", "NativePurchases.manageSubscriptions (the store's Subscriptions page would open)"); return {}; },
    addListener: listen("NativePurchases"),
  }, "NativePurchases");

  // notifications: scheduled ones are kept by the session, which says when each would show
  P.LocalNotifications = quiet({
    checkPermissions: async () => ({ display: await call("notifPerm", "check") }),
    requestPermissions: async () => ({ display: await call("notifPerm", "request") }),
    schedule: async ({ notifications } = {}) => { await call("notifSchedule", JSON.parse(JSON.stringify(notifications || []))); return { notifications: (notifications || []).map((n) => ({ id: n.id })) }; },
    cancel: async ({ notifications } = {}) => { await call("notifCancel", (notifications || []).map((n) => n.id)); },
    getPending: async () => ({ notifications: (await call("notifPending")) || [] }),
    getDeliveredNotifications: async () => ({ notifications: [] }),
    removeAllDeliveredNotifications: async () => {}, registerActionTypes: async () => {}, createChannel: async () => {}, listChannels: async () => ({ channels: [] }),
    areEnabled: async () => ({ value: (await call("notifPerm", "check")) === "granted" }),
    checkExactNotificationSetting: async () => ({ exact_alarm: "granted" }),
    addListener: listen("LocalNotifications"), removeAllListeners: async () => {},
  }, "LocalNotifications");
  // Siphon's own reminder plugin (the native one in the app): its 14-day plan
  if (cfg.app === "siphon") P.SiphonReminders = quiet({
    set: async ({ plan } = {}) => call("remSet", String(plan || "")),
    status: async () => call("remStatus"),
    test: async () => { await call("remTest"); return {}; },
    openSettings: async () => { call("plugin", "SiphonReminders.openSettings (the phone's notification settings would open)"); return {}; },
    addListener: listen("SiphonReminders"),
  }, "SiphonReminders");

  // the share sheet: what would be shared is kept (files saved in the session's files/)
  const files = window.__files;
  P.Share = quiet({
    share: async (o = {}) => {
      const fl = (o.files || (o.url ? [o.url] : [])).map((u) => { const p = String(u).replace(/^file:\/\/\//, ""); return { uri: u, path: p, data: files && p in files ? files[p] : null }; });
      const r = await call("share", { title: o.title || "", text: o.text || "", url: o.url || "", files: fl });
      if (r && r.cancel) throw new Error("Share canceled");
      return { activityType: "sim" };
    },
    canShare: async () => ({ value: true }),
  }, "Share");
  // Siphon's phone storage (store-shots.js keeps it in memory per page): kept by the session, so it lasts across app
  // restarts like the phone's own disk
  const FS = P.Filesystem;
  if (FS && files) {
    const r0 = FS.readFile.bind(FS), w0 = FS.writeFile.bind(FS), s0 = FS.stat ? FS.stat.bind(FS) : null;
    const pull = async (p) => { if (!(p in files)) { const d = await call("fsRead", p); if (d != null) files[p] = d; } };
    FS.writeFile = async (o) => { const r = await w0(o); await call("fsWrite", { path: o.path, data: files[o.path] }); return r; };
    FS.appendFile = async (o) => { await pull(o.path); files[o.path] = (files[o.path] || "") + o.data; await call("fsWrite", { path: o.path, data: files[o.path] }); };
    FS.readFile = async (o) => { await pull(o.path); return r0(o); };
    if (s0) FS.stat = async (o) => { await pull(o.path); return s0(o); };
    FS.deleteFile = async (o) => { delete files[o.path]; await call("fsDelete", o.path); };
    FS.readdir = async (o) => { const pre = String((o && o.path) || "").replace(/\/?$/, "/"); const names = (await call("fsList", pre)) || []; return { files: names.map((n) => ({ name: n, type: "file" })) }; };
    FS.mkdir = async () => {}; FS.rmdir = async () => {};
    FS.getUri = async (o) => ({ uri: "file:///" + o.path });
  }

  // toasts: every short message the app shows, kept until the harness reads them
  window.__simToasts = [];
  let last = "";
  const TSEL = "#toast, .toast, .k-toast, #ctoast, [role=status], [role=alert]";
  const scan = (root, out) => { root.querySelectorAll(TSEL).forEach((e) => out.push(e)); root.querySelectorAll("*").forEach((e) => { if (e.shadowRoot) scan(e.shadowRoot, out); }); };
  setInterval(() => {
    if (!document.body) return;
    const els = []; scan(document, els);
    const txt = els.filter((e) => { if (e.classList.contains("hidden")) return false; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0.05 && r.width > 0 && r.height > 0; })
      .map((e) => (e.innerText || "").replace(/\s+/g, " ").trim()).filter(Boolean).join(" | ");
    if (txt && txt !== last) window.__simToasts.push(txt);
    last = txt;
  }, 150);
}

// ---------- the screen, as a person sees it: visible text in reading order, and what can be tapped ----------
// Every tappable thing on screen gets data-sim-ref="N" (cleared each time), so `tap @N` hits exactly what was listed.
function simScan({ all = false } = {}) {
  const vw = innerWidth, vh = innerHeight;
  const up = (n) => n.parentNode instanceof ShadowRoot ? n.parentNode.host : n.parentElement || (n.parentNode && n.parentNode.host) || null;
  const inside = (a, b) => { for (let n = b; n; n = n.parentNode || n.host) if (n === a) return true; return false; };
  const deepHit = (x, y) => { let e = document.elementFromPoint(x, y); while (e && e.shadowRoot) { const n = e.shadowRoot.elementFromPoint(x, y); if (!n || n === e) break; e = n; } return e; };
  const els = []; const walk = (root) => { for (const el of root.querySelectorAll("*")) { if (el.hasAttribute("data-simtext")) continue; els.push(el); if (el.shadowRoot) walk(el.shadowRoot); } };
  walk(document);
  els.forEach((e) => { e.removeAttribute("data-sim-ref"); e.removeAttribute("data-sim-target"); });
  const shown = new Map();
  const vis = (el) => { if (shown.has(el)) return shown.get(el); let ok = true; const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) ok = false; else { const p = up(el); if (p && !vis(p)) ok = false; }
    shown.set(el, ok); return ok; };
  const box = (el) => el.getBoundingClientRect();
  const onScreen = (r) => r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
  const hitOk = (el, r) => { const x = Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(vh - 1, Math.max(0, r.top + Math.min(r.height / 2, 20))); const h = deepHit(x, y); return !!h && (h === el || inside(el, h) || inside(h, el)); };
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
  const TAGS = ["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA", "SUMMARY"];
  const ROLE = /^(button|link|tab|checkbox|switch|menuitem|option|radio|slider|combobox|menuitemradio|menuitemcheckbox)$/;
  const pointer = (el) => getComputedStyle(el).cursor === "pointer";
  const inter = (el) => {
    const t = el.tagName;
    if (t === "INPUT" && el.type === "hidden") return false;
    if (t === "INPUT" && el.type === "file") return false; // (the button that opens the picker is what a person taps)
    if (TAGS.includes(t)) return t !== "A" || el.hasAttribute("href") || pointer(el);
    const role = el.getAttribute("role"); if (role && ROLE.test(role)) return true;
    if (el.hasAttribute("onclick") || el.isContentEditable && !(up(el) && up(el).isContentEditable)) return true;
    if (el.hasAttribute("tabindex") && el.tabIndex >= 0 && pointer(el)) return true;
    if (pointer(el)) { const p = up(el); return !(p && pointer(p)); }
    return false;
  };
  // (a label's own words, without the options of a dropdown inside it)
  const labText = (l) => { let t = ""; const w = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent + " "; else if (c.nodeType === 1 && !/^(SELECT|INPUT|TEXTAREA|OPTION|BUTTON)$/.test(c.tagName)) w(c); } }; w(l); return clean(t); };
  const fieldLabel = (el) => {
    let s = el.getAttribute("aria-label") || "";
    if (!s && el.labels && el.labels.length) s = labText(el.labels[0]);
    if (!s && el.id) { const root = el.getRootNode(); const l = root.querySelector && root.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) s = clean(l.innerText); }
    if (!s) { const p = el.previousElementSibling; if (p && /^(LABEL|SPAN|DIV|B|SMALL|P)$/.test(p.tagName) && clean(p.innerText).length < 40) s = clean(p.innerText); }
    if (!s) { const p = up(el); if (p && p.tagName === "LABEL") s = labText(p); }
    return s || el.placeholder || el.name || el.id || el.type || "";
  };
  const label = (el) => {
    const t = el.tagName;
    if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return fieldLabel(el);
    let s = el.getAttribute("aria-label") || clean(el.innerText) || el.title || "";
    if (!s) { const im = el.querySelector("img[alt],svg[aria-label],[title]"); if (im) s = im.getAttribute("alt") || im.getAttribute("aria-label") || im.getAttribute("title") || ""; }
    return clean(s || el.id || (typeof el.className === "string" ? "." + el.className.split(" ")[0] : "")).slice(0, 90);
  };
  const state = (el) => {
    const o = [], t = el.tagName;
    if (el.disabled || el.getAttribute("aria-disabled") === "true") o.push("disabled");
    if (t === "INPUT" && (el.type === "checkbox" || el.type === "radio")) o.push(el.checked ? "on" : "off");
    else if (t === "INPUT" || t === "TEXTAREA") o.push(`${el.type && el.type !== "text" && t === "INPUT" ? el.type + " " : ""}= "${String(el.value).slice(0, 60)}"`);
    if (t === "SELECT") o.push(`= "${clean(el.selectedOptions[0] && el.selectedOptions[0].text)}" of [${[...el.options].map((x) => clean(x.text)).slice(0, 12).join(" / ")}${el.options.length > 12 ? " / …" : ""}]`);
    for (const a of ["aria-selected", "aria-pressed", "aria-checked", "aria-expanded", "aria-current"]) { const v = el.getAttribute(a); if (v && v !== "false") o.push(a.slice(5) + (v === "true" ? "" : "=" + v)); }
    return o.join(" ");
  };
  // the text: each visible text node with its place on screen (covered text, e.g. under an open sheet, is left out)
  const items = [];
  for (const el of els) {
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "OPTION"].includes(el.tagName)) continue;
    let own = ""; for (const n of el.childNodes) if (n.nodeType === 3) own += n.textContent;
    own = clean(own); if (!own || !vis(el)) continue;
    let r; { const rg = document.createRange(); rg.selectNodeContents(el); const rs = [...rg.getClientRects()].filter((q) => q.width > 0); r = rs.length ? rs[0] : box(el); }
    if (!(r.width > 0 && r.height > 0)) continue;
    if (!all && !onScreen(r)) continue;
    if (onScreen(r) && !hitOk(el, r)) continue;
    items.push({ y: Math.round(r.top), x: Math.round(r.left), t: own });
  }
  items.sort((a, b) => (Math.abs(a.y - b.y) <= 6 ? a.x - b.x : a.y - b.y));
  const lines = []; let row = null;
  for (const it of items) { if (row && Math.abs(it.y - row.y) <= 6) row.t.push(it.t); else { row = { y: it.y, t: [it.t] }; lines.push(row); } }
  // what can be tapped
  const taps = []; let below = 0, above = 0, n = 0;
  for (const el of els) {
    if (!inter(el) || !vis(el)) continue;
    const r = box(el); if (!(r.width > 1 && r.height > 1)) continue;
    const on = onScreen(r);
    if (!on && !all) { if (r.top >= vh) below++; else above++; continue; }
    if (on && !hitOk(el, r)) continue; // (behind a sheet or a dialog)
    const ref = ++n; el.setAttribute("data-sim-ref", String(ref));
    taps.push({ ref, tag: el.tagName.toLowerCase() + (el.getAttribute("role") ? "[" + el.getAttribute("role") + "]" : ""), label: label(el), state: state(el), id: el.id || "", off: on ? "" : r.top >= vh ? "below" : "above" });
  }
  const scrollY = (() => { const h = deepHit(vw / 2, vh / 2); for (let e = h; e; e = up(e)) { const cs = getComputedStyle(e); if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 4) return { top: Math.round(e.scrollTop), max: e.scrollHeight - e.clientHeight }; } const s = document.scrollingElement; return { top: Math.round(s.scrollTop), max: s.scrollHeight - s.clientHeight }; })();
  return { lines: lines.map((l) => l.t.join("  ")), taps, below, above, scroll: scrollY, title: document.title };
}

// Find what a person means by "tap Log Feed" (or a field for "type Weight"): marks it data-sim-target="1".
// kind: "tap" | "field". Returns { ok, how, label, count, inView, why }.
function simFind({ q, kind, nth = 0 }) {
  const vw = innerWidth, vh = innerHeight;
  const up = (n) => n.parentNode instanceof ShadowRoot ? n.parentNode.host : n.parentElement || (n.parentNode && n.parentNode.host) || null;
  const els = []; const walk = (root) => { for (const el of root.querySelectorAll("*")) { els.push(el); if (el.shadowRoot) walk(el.shadowRoot); } }; walk(document);
  els.forEach((e) => e.removeAttribute("data-sim-target"));
  const norm = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}%.:/ -]+/gu, " ").replace(/\s+/g, " ").trim();
  const m = /^@(\d+)$/.exec(q.trim());
  if (m) { const el = els.find((e) => e.getAttribute("data-sim-ref") === m[1]); if (!el) return { ok: false, why: `nothing is ${q} any more: the screen changed since the last \`text\`; run \`text\` again` }; el.setAttribute("data-sim-target", "1"); return { ok: true, how: "ref", label: (el.innerText || el.getAttribute("aria-label") || el.value || "").replace(/\s+/g, " ").trim().slice(0, 80) }; }
  const vis = (el) => { for (let e = el; e; e = up(e)) { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return false; } const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const pointer = (el) => getComputedStyle(el).cursor === "pointer";
  const FIELD = (el) => ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) && el.type !== "hidden" && el.type !== "file" || el.isContentEditable;
  const TAP = (el) => ["BUTTON", "A", "SUMMARY", "SELECT", "INPUT", "TEXTAREA"].includes(el.tagName) && el.type !== "hidden" && el.type !== "file" || /^(button|link|tab|checkbox|switch|menuitem|option|radio)$/.test(el.getAttribute("role") || "") || el.hasAttribute("onclick") || pointer(el) && !(up(el) && pointer(up(el)));
  const labText = (l) => { let t = ""; const w = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent + " "; else if (c.nodeType === 1 && !/^(SELECT|INPUT|TEXTAREA|OPTION|BUTTON)$/.test(c.tagName)) w(c); } }; w(l); return t; };
  const fieldText = (el) => { const out = [el.getAttribute("aria-label")]; if (el.labels) for (const l of el.labels) out.push(labText(l));
    if (el.id) { const r = el.getRootNode(); const l = r.querySelector && r.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) out.push(l.innerText); }
    const p = el.previousElementSibling; if (p && (p.innerText || "").length < 40) out.push(p.innerText); const u = up(el); if (u && u.tagName === "LABEL") out.push(labText(u));
    out.push(el.placeholder, el.name, el.id); return out.filter(Boolean).map((t) => String(t).replace(/\s+/g, " ").trim()); };
  const texts = (el) => kind === "field" ? fieldText(el) : [el.getAttribute("aria-label"), el.innerText, el.title, el.value, el.id].filter(Boolean);
  const want = norm(q); const cands = [];
  for (const el of els) {
    if (!(kind === "field" ? FIELD(el) : TAP(el)) || !vis(el)) continue;
    const ts = texts(el).map(norm); let score = 0;
    if (kind !== "field" && norm(el.innerText) === want) score = 3.5; // (its visible words, over an aria-label)
    else if (ts.some((t) => t === want)) score = 3; else if (ts.some((t) => t.startsWith(want))) score = 2; else if (want.length >= 2 && ts.some((t) => t.includes(want))) score = 1;
    if (!score) continue;
    const r = el.getBoundingClientRect(), inView = r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
    // (the closest match first among equals: "Feed" means the Feed button, not the card that mentions feeding)
    const hit = ts.filter((t) => (score >= 3 ? t === want : score === 2 ? t.startsWith(want) : t.includes(want)));
    // (an open menu, dialog or sheet is in front: its choices win over the same words on the page behind)
    let front = 0; for (let e = el; e; e = up(e)) if (e.matches && e.matches('[role=menu],[role=dialog],[role=alertdialog],dialog,[aria-modal="true"],[role=listbox]')) { front = 1; break; }
    cands.push({ el, score, inView, front, len: hit.length ? Math.min(...hit.map((t) => t.length)) : 999 });
  }
  if (!cands.length) return { ok: false, why: `nothing ${kind === "field" ? "to type in" : "tappable"} on screen matches "${q}" (try \`text\` to see the labels, or \`text --all\` for the whole page)` };
  cands.sort((a, b) => b.score - a.score || b.front - a.front || b.inView - a.inView || a.len - b.len);
  const best = cands.filter((c) => c.score === cands[0].score && c.front === cands[0].front && c.inView === cands[0].inView && c.len === cands[0].len);
  const pick = best[Math.min(nth, best.length - 1)];
  pick.el.setAttribute("data-sim-target", "1");
  return { ok: true, how: ["", "contains", "starts with", "exact"][Math.floor(pick.score)], count: best.length, inView: pick.inView, label: (kind === "field" ? fieldText(pick.el)[0] : pick.el.innerText || pick.el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 80), tag: pick.el.tagName.toLowerCase(), type: pick.el.type || "" };
}

// ---------- the phone's storage: everything the app keeps (localStorage and IndexedDB), out and back in ----------
async function simDump() {
  const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const idb = [];
  const list = indexedDB.databases ? await indexedDB.databases() : [];
  for (const { name, version } of list) {
    const db = await req(indexedDB.open(name)); const stores = [];
    for (const sn of db.objectStoreNames) {
      const st = db.transaction(sn).objectStore(sn);
      const keys = await req(st.getAllKeys()), vals = await req(st.getAll());
      const plain = await Promise.all(vals.map(async (v) => (v instanceof Blob ? { __blob: v.type, data: await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(v); }) } : v)));
      stores.push({ name: sn, keyPath: st.keyPath, autoIncrement: st.autoIncrement, indexes: [...st.indexNames].map((n) => { const i = st.index(n); return { name: n, keyPath: i.keyPath, unique: i.unique, multiEntry: i.multiEntry }; }), keys, vals: plain });
    }
    db.close(); idb.push({ name, version, stores });
  }
  return { ls, idb };
}
async function simWipe() {
  try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
  const req = (r) => new Promise((res) => { r.onsuccess = r.onerror = r.onblocked = () => res(); });
  const list = indexedDB.databases ? await indexedDB.databases() : [];
  for (const { name } of list) await req(indexedDB.deleteDatabase(name));
}
async function simRestore(d) {
  try { localStorage.clear(); } catch (e) {}
  for (const [k, v] of Object.entries(d.ls || {})) localStorage.setItem(k, v);
  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  for (const db0 of d.idb || []) {
    await new Promise((res) => { const r = indexedDB.deleteDatabase(db0.name); r.onsuccess = r.onerror = r.onblocked = () => res(); });
    const op = indexedDB.open(db0.name, db0.version || 1);
    op.onupgradeneeded = () => { for (const s of db0.stores) { const st = op.result.createObjectStore(s.name, { keyPath: s.keyPath, autoIncrement: s.autoIncrement }); for (const i of s.indexes) st.createIndex(i.name, i.keyPath, { unique: i.unique, multiEntry: i.multiEntry }); } };
    const db = await req(op);
    for (const s of db0.stores) {
      const tx = db.transaction(s.name, "readwrite"), st = tx.objectStore(s.name);
      s.vals.forEach((v0, i) => { let v = v0; if (v && v.__blob) { const b = atob(v.data.split(",")[1]), u = new Uint8Array(b.length); for (let j = 0; j < b.length; j++) u[j] = b.charCodeAt(j); v = new Blob([u], { type: v.__blob }); } if (s.keyPath != null) st.put(v); else st.put(v, s.keys[i]); });
      await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    }
    db.close();
  }
}

module.exports = { simPre, simPost, simScan, simFind, simDump, simWipe, simRestore };
