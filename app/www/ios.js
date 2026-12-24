// The iPhone build's differences, in one place (docs: app/ios/README.md). Loaded first; does nothing on Android, in a browser or on
// the Home Assistant dashboard (window.SiphonIOS stays undefined there). app.js asks `window.SiphonIOS` where the two part ways:
//   text(s)    the app's own messages with Android's and Google Play's names swapped for the iPhone's
//   page(doc)  the same for the words in index.html, and the iCloud Backup card in place of Cloud Backup
//   phone(ua)  "iOS 26.1 · iPhone" for Send Feedback
// Only the app's own fixed phrases are swapped, never a bare "Android" (a tank or a note may hold the word).
(function (root) {
  const RULES = [
    ["Open Android Settings › Apps › Siphon › Notifications", "Open Settings › Notifications › Siphon"],
    ["in Android Settings › Apps › Siphon › Notifications", "in Settings › Notifications › Siphon"],
    ["Open Settings › Apps › Siphon › Notifications", "Open Settings › Notifications › Siphon"],
    ["Android blocked notifications for Siphon", "Notifications are off for Siphon"],
    ["Android Blocked Notifications For Siphon", "Notifications Are Off For Siphon"],
    ["But Android Blocks Siphon's Notifications", "But Siphon's Notifications Are Off"],
    ["Android Still Blocks Them", "Notifications Are Still Off"],
    ["Opening Android's Notification Settings For Siphon", "Opening Siphon's Notification Settings"],
    ["Couldn't Open Android Settings", "Couldn't Open Settings"],
    ["(No Details From Android)", "(No Details From iOS)"],
    ["Google Play Billing isn't available on this phone", "The App Store isn't available on this iPhone"],
    ["Google Play Billing Isn't Available On This Phone", "The App Store Isn't Available On This iPhone"],
    ["Google Play sent an answer", "The App Store sent an answer"],
    ["in Google Play yet", "in the App Store yet"],
    ["Siphon Pro Has Ended On This Google Account", "Siphon Pro Has Ended On This Apple Account"],
    ["For This Google Account: Check The Play Store Uses The Account You Bought It With", "For This Apple Account: Check The App Store Uses The Account You Bought It With"],
    ["Siphon Pro can be bought in the version of Siphon from Google Play.", "Siphon Pro can be bought in the version of Siphon from the App Store."],
    ["Buying works in the Google Play version.", "Buying works in the App Store version."],
    ["as soon as Google Play confirms", "as soon as the App Store confirms"],
    ["As Soon As Google Play Confirms", "As Soon As The App Store Confirms"],
    ["The Prices From Google Play", "The Prices From The App Store"],
    ["In Google Play Yet", "In The App Store Yet"],
    ["Cancel anytime in Google Play: Subscriptions.", "Payment is charged to your Apple Account. Cancel at least 24 hours before it renews, in Settings › your name › Subscriptions."],
    ["cancel it in Google Play so it doesn't renew", "cancel it in Settings › your name › Subscriptions so it doesn't renew"],
    ["cancel it in Google Play afterwards", "cancel it in Settings › your name › Subscriptions afterwards"],
    ["Google Play couldn't take the last payment: update it in Google Play to keep Siphon Pro.", "The App Store couldn't take the last payment: update it in Settings › your name › Payment to keep Siphon Pro."],
    ["Opening Google Play: Subscriptions…", "Opening Subscriptions…"],
    ["Opening Google Play…", "Opening The App Store…"],
    ["Couldn't Reach Google Play", "Couldn't Reach The App Store"],
    ["Google Play Didn't Confirm The Purchase", "The App Store Didn't Confirm The Purchase"],
    ["Opening Siphon On Google Play…", "Opening Siphon In The App Store…"],
    ["Couldn't Open Google Play", "Couldn't Open The App Store"],
    ["Saved To Photos (Pictures/Siphon)", "Saved To Photos"],
  ];
  const text = (s) => { let t = String(s == null ? "" : s); for (const [a, b] of RULES) if (t.includes(a)) t = t.split(a).join(b); return t; };

  const phone = (ua) => { const m = /OS (\d+(?:[_.]\d+)*) like Mac/.exec(ua || ""); return `iOS ${m ? m[1].replace(/_/g, ".") : "?"} · ${/iPad/.test(ua || "") ? "iPad" : "iPhone"}`; };

  // What backs an iPhone's Siphon up, said as it is: the iPhone's own iCloud Backup when it is on (Siphon can't see whether it is),
  // and the backup file. Siphon runs no cloud backup of its own here.
  const ICLOUD = `<h2>iCloud Backup</h2>
    <div class="muted">Your tanks, log and photos are part of this iPhone's own iCloud Backup when it's turned on: a new iPhone set up from that backup has them (Phone Reminders are turned on again by hand). Siphon can't see or change that setting.</div>
    <div class="muted" style="margin-top:8px">Check it in Settings › your name › iCloud › iCloud Backup.</div>
    <div class="muted" style="margin-top:8px">To keep a copy of your own, tap Export A Backup File above, then Save To Files. A backup file also moves your tanks to another phone.</div>`;

  function page(doc) {
    const $ = (id) => doc.getElementById(id);
    const set = (el, t) => { if (el) el.textContent = t; };
    // iOS zooms the page when a small text box is tapped; the page is already laid out for the phone
    const vp = doc.querySelector('meta[name="viewport"]');
    if (vp && !/maximum-scale/.test(vp.content)) vp.content += ", maximum-scale=1";
    // the app puts focus on a form's first control; on an iPhone that would pop a menu open over the form, so a menu opens by tap only
    const W = doc.defaultView;
    if (W && W.HTMLSelectElement) W.HTMLSelectElement.prototype.focus = function () {};
    // the keyboard: iOS doesn't make the page shorter, so a sheet that sits at the bottom (Log, Sort, Find Species) stayed
    // behind it with the box being typed in (the screen sweep, iPhone SE and Pro Max). --kb is how much of the page's
    // bottom the keyboard covers; a bottom sheet lifts by that much (applayout.js), and the box is brought into view.
    const vv = W && W.visualViewport;
    if (vv && !W.__siphonKb) {
      W.__siphonKb = true;
      let last = -1;
      const kb = () => {
        const k = Math.max(0, Math.round(W.innerHeight - vv.height - vv.offsetTop)), v = k > 60 ? k : 0;
        if (v === last) return; last = v;
        doc.documentElement.style.setProperty("--kb", `${v}px`);
        if (!v) return;
        let a = doc.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
        if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) W.requestAnimationFrame(() => a.scrollIntoView({ block: "nearest" }));
      };
      vv.addEventListener("resize", kb); vv.addEventListener("scroll", kb);
    }
    if ($("fbk") && !$("icloudcard")) {
      const c = doc.createElement("section");
      c.className = "card"; c.id = "icloudcard"; c.setAttribute("data-grp", "backup"); c.innerHTML = ICLOUD;
      $("fbk").parentNode.insertBefore(c, $("fbk"));
    }
    for (const li of doc.querySelectorAll("#profeats li")) if (/^Cloud Backup:/.test(li.textContent)) li.remove();
    set($("propaid"), "Paid through the App Store. Siphon gets no payment details: Apple only tells the app whether your Apple Account has Siphon Pro.");
    const rate = $("ratecard");
    if (rate) { set(rate.querySelector(".muted"), "A rating or review in the App Store helps other fishkeepers find Siphon."); set($("rateplay"), "Rate Siphon In The App Store"); rate.classList.add("hidden"); } // (shown once Siphon has a listing: app.js)
    const prob = doc.querySelector("#probcard .muted");
    if (prob) prob.textContent = prob.textContent.replace("your build, Android version, phone model", "your build, iOS version, iPhone model");
  }

  // The photos are kept in the page's own storage, which iOS may leave out of the iPhone's backup (and may clear when space
  // runs very low). So each one also has a file beside the tanks' lists (photos/ in the app's folder): written after a change,
  // removed with the photo, and put back when the page's storage comes up empty.
  function photoKeeper({ fs, photos, onRestored = () => {}, wait = 1500 }) {
    const DIR = "photos", at = (name) => ({ path: name ? `${DIR}/${name}` : DIR, directory: "DATA" });
    const nameOf = (x) => `p_${encodeURIComponent(x.key).replace(/%/g, "=")}_${+x.at}.json`;
    const names = async () => { try { return ((await fs.readdir(at())).files || []).map((f) => (typeof f === "string" ? f : f.name)).filter((n) => /^p_.+\.json$/.test(n)); } catch (e) { return []; } };
    let chain = Promise.resolve(), timer = null, ready = false;
    const run = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
    const sync = () => run(async () => {
      if (!ready) return null; // (never before the files had their chance to be put back)
      const list = await photos.all(), have = new Set(await names()), want = new Set();
      let wrote = 0, gone = 0;
      for (const x of list) {
        const n = nameOf(x); want.add(n);
        if (!have.has(n)) { await fs.writeFile({ ...at(n), data: JSON.stringify({ key: x.key, at: x.at, data: x.data }), encoding: "utf8", recursive: true }); wrote++; }
      }
      for (const n of have) if (!want.has(n)) { await fs.deleteFile(at(n)); gone++; }
      return { wrote, gone };
    });
    const later = () => { clearTimeout(timer); timer = setTimeout(() => { sync().catch(() => {}); }, wait); };
    const start = () => run(async () => {
      let n = 0;
      if ((await photos.count()) === 0) {
        const back = [];
        for (const f of await names()) { try { const r = await fs.readFile({ ...at(f), encoding: "utf8" }); back.push(JSON.parse(r.data)); } catch (e) { /* one unreadable file never stops the rest */ } }
        if (back.length) n = await photos.restore(back);
      }
      ready = true;
      for (const k of ["add", "remove", "removeMany", "rekey", "restore"]) { const was = photos[k]; if (typeof was === "function") photos[k] = async (...a) => { const r = await was.apply(photos, a); later(); return r; }; }
      if (n) onRestored(n);
      later();
      return n;
    });
    return { start, sync, later };
  }

  const api = { photoKeeper, text, phone, page, RULES, widgetTip: "Hold an empty spot on your home screen, tap Edit, then Add Widget, and pick Siphon: it shows what's due today, at a glance." };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  const C = root && root.Capacitor;
  if (C && typeof C.getPlatform === "function" && C.getPlatform() === "ios") root.SiphonIOS = api;
})(typeof window !== "undefined" ? window : null);
