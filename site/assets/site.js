// Siphon website: theme toggle, screenshot carousel buttons, copy buttons. No tracking, nothing sent anywhere.
// The saved theme is applied by the small inline script in each page's <head> (before paint); this file wires the rest.
(function () {
  "use strict";
  var root = document.documentElement;

  function systemDark() { return !(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches); }
  function currentDark() { var t = root.getAttribute("data-theme"); return t ? t === "dark" : systemDark(); }
  // one live region, made empty at load, so screen readers announce what is put in it later
  var live = document.createElement("div");
  live.className = "toast"; live.setAttribute("role", "status"); live.hidden = true;
  document.body.appendChild(live);
  var liveTimer;
  function toast(msg) {
    live.hidden = false; live.textContent = msg;
    clearTimeout(liveTimer); liveTimer = setTimeout(function () { live.textContent = ""; live.hidden = true; }, 2400);
  }
  function motion() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; }

  // ---- theme toggle ----
  var btn = document.querySelector(".theme-toggle");
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function label() {
    if (btn) btn.setAttribute("aria-label", currentDark() ? "Switch To Light Theme" : "Switch To Dark Theme");
    if (themeMeta) themeMeta.setAttribute("content", currentDark() ? "#0F1E26" : "#f5f9f9");
  }
  if (btn) {
    btn.hidden = false;
    label();
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: light)");
      if (mq.addEventListener) mq.addEventListener("change", label); else if (mq.addListener) mq.addListener(label);
    }
    btn.addEventListener("click", function () {
      var next = currentDark() ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("siphon-theme", next); } catch (e) { /* private mode: still switches for this page */ }
      label();
    });
  }

  // ---- carousel ----
  Array.prototype.forEach.call(document.querySelectorAll("[data-carousel]"), function (car) {
    var track = car.querySelector(".track"), prev = car.querySelector("[data-prev]"), next = car.querySelector("[data-next]");
    if (!track || !prev || !next) return;
    function step() { var f = track.querySelector("figure"); return f ? f.getBoundingClientRect().width + 18 : 280; }
    // aria-disabled (not disabled) so keyboard focus stays on a button that has just reached the end
    function update() {
      var max = track.scrollWidth - track.clientWidth - 6;
      prev.setAttribute("aria-disabled", String(track.scrollLeft <= 6));
      next.setAttribute("aria-disabled", String(track.scrollLeft >= max));
    }
    function go(dir) { track.scrollBy({ left: dir * step(), behavior: motion() }); }
    prev.addEventListener("click", function () { if (prev.getAttribute("aria-disabled") !== "true") go(-1); });
    next.addEventListener("click", function () { if (next.getAttribute("aria-disabled") !== "true") go(1); });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    });
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    car.querySelector(".car-btns").hidden = false;
    update();
  });

  // ---- promo video: the poster is a button; only a tap loads YouTube (privacy-enhanced youtube-nocookie.com) ----
  Array.prototype.forEach.call(document.querySelectorAll("[data-yt]"), function (box) {
    var id = box.getAttribute("data-yt"), btn = box.querySelector(".video-play"), sec = box.closest("[data-video-section]");
    if (!/^[\w-]{11}$/.test(id) || !btn) return;
    if (sec) sec.hidden = false; // the section stays hidden without JavaScript, since the button needs it
    btn.addEventListener("click", function () {
      var f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&playsinline=1";
      f.title = box.getAttribute("data-yt-title") || "Video";
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      f.referrerPolicy = "strict-origin-when-cross-origin";
      box.replaceChild(f, btn);
      f.focus();
    });
  });

  // ---- copy buttons (press kit) ----
  Array.prototype.forEach.call(document.querySelectorAll("[data-copy]"), function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      var src = document.getElementById(b.getAttribute("data-copy"));
      if (!src) return;
      var text = src.innerText.trim();
      var ok = function () { toast("Copied"); }, bad = function () { toast("Couldn't Copy: Select The Text Instead"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, bad);
      else bad();
    });
  });
})();
