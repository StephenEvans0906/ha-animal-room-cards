// Siphon website: the store buttons ("Coming Soon" until a store is live). No tracking, nothing sent anywhere.
//
// HOW TO FLIP EACH STORE LIVE
//
// App Store (iPhone): once Apple approves Siphon and you release it, copy the app's link from App Store Connect
//   (App Information → "View on App Store", it looks like https://apps.apple.com/us/app/siphon-aquarium-fish-tank/id1234567890)
//   and paste it between the quotes of APP_STORE_URL below. Commit and push: pages.yml republishes the site, and every
//   "Coming Soon On The App Store" button becomes "Download On The App Store". Leave it "" to keep Coming Soon.
//
// Google Play (Android): set "playLive": true in site/config.json once the production release is public
//   (https://play.google.com/store/apps/details?id=app.siphon.tanks opens for anyone, signed out). That one is switched
//   when the site is built (scripts/site-build.js), so the link is in the page itself; test170 checks both ways.
//
// Pages mark an App Store button as <span class="play soon" data-store="app-store">…</span> (index.html, press/).
(function () {
  "use strict";
  var APP_STORE_URL = "https://apps.apple.com/us/app/id6851736963"; // e.g. "https://apps.apple.com/us/app/siphon-aquarium-fish-tank/id1234567890"

  if (!/^https:\/\/apps\.apple\.com\/[^\s"<>]+$/.test(APP_STORE_URL)) return; // not live yet (or not an App Store link)
  var icon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 1.5h8A2.5 2.5 0 0 1 18.5 4v16a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 20V4A2.5 2.5 0 0 1 8 1.5zm0 2a.5.5 0 0 0-.5.5v16a.5.5 0 0 0 .5.5h8a.5.5 0 0 0 .5-.5V4a.5.5 0 0 0-.5-.5h-1.3l-.4.8a.5.5 0 0 1-.4.2h-2.8a.5.5 0 0 1-.4-.2l-.4-.8zM10 18h4a.75.75 0 0 1 0 1.5h-4A.75.75 0 0 1 10 18z"/></svg>';
  Array.prototype.forEach.call(document.querySelectorAll('[data-store="app-store"]'), function (el) {
    var a = document.createElement("a");
    a.className = "play";
    a.href = APP_STORE_URL;
    a.innerHTML = icon + "<span><small>Download On The</small><strong>App Store</strong></span>";
    el.parentNode.replaceChild(a, el);
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-store-link="app-store"]'), function (el) {
    var a = document.createElement("a");
    a.href = APP_STORE_URL;
    a.textContent = APP_STORE_URL;
    el.parentNode.replaceChild(a, el);
  });
})();

// Corkbark and Leaflitter on Google Play. Their pages (site/corkbark/, site/leaflitter/) mark the button as
//   <span class="play soon" data-play-app="corkbark">…Coming Soon To Google Play…</span>
// and a line of text as <span data-play-text="corkbark">coming soon to Google Play</span>. Once an app's production
// release is public, paste its listing link between the quotes below (it must be that app's own listing: the id is
// checked), commit and push: the button becomes "Get It On Google Play" and the text links to the listing.
(function () {
  "use strict";
  var PLAY_URLS = {
    corkbark: "", // e.g. "https://play.google.com/store/apps/details?id=app.onemoretank.reptiles"
    leaflitter: "" // e.g. "https://play.google.com/store/apps/details?id=app.onemoretank.isopods"
  };
  var IDS = { corkbark: "app.onemoretank.reptiles", leaflitter: "app.onemoretank.isopods" };
  function url(app) {
    var u = PLAY_URLS[app] || "";
    return u === "https://play.google.com/store/apps/details?id=" + IDS[app] ? u : ""; // not live yet, or not this app's listing
  }
  var icon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 3.5v17a1 1 0 0 0 1.5.86l14-8.5a1 1 0 0 0 0-1.72l-14-8.5A1 1 0 0 0 6 3.5z"/></svg>';
  Array.prototype.forEach.call(document.querySelectorAll("[data-play-app]"), function (el) {
    var u = url(el.getAttribute("data-play-app"));
    if (!u) return;
    var a = document.createElement("a");
    a.className = "play";
    a.href = u;
    a.innerHTML = icon + "<span><small>Get It On</small><strong>Google Play</strong></span>";
    el.parentNode.replaceChild(a, el);
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-play-text]"), function (el) {
    var u = url(el.getAttribute("data-play-text"));
    if (!u) return;
    var a = document.createElement("a");
    a.href = u;
    a.textContent = "on Google Play";
    el.parentNode.replaceChild(a, el);
  });
})();
