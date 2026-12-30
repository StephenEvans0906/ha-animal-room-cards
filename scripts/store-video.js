// Store videos for Siphon, Corkbark and Leaflitter in the photo-led look of the v2 screenshots (scripts/store-shots-v2.js,
// reptile-store-shots-v2.js, isopod-store-shots-v2.js), recorded from the real current app UI in Chromium, no simulator:
//   store/video/<app>/preview-886x1920.mp4  App Store app preview for the 6.9" / 6.5" iPhone slots: 886x1920, 30 fps, H.264
//                                           High 4.0 at about 10 Mbps, a silent stereo AAC 256 kbps track, 15-30 s (the
//                                           encoding of scripts/store-preview-ios.js), recorded from the App Store build
//   store/video/<app>/poster.png            the preview's poster frame (886x1920; App Store Connect takes its time code)
//   store/video/<app>/promo-1920x1080.mp4   Google Play's YouTube promo (docs/launch/promo-video.md): the same flows from the
//                                           Play build, the phone screen centred over the app's own photo, blurred, with the
//                                           caption at the left and the app's name at the right; no "free", prices, "best"
//                                           or calls to action
// Run: node scripts/store-video.js                     (all three apps)
//      node scripts/store-video.js siphon corkbark     (just those)
//      DEBUG=1 node scripts/store-video.js siphon      (keeps the raw frames and the cut in <tmp>/store-video/<app>/)
//
// How it's made: the app is served and seeded exactly as its v2 screenshots are (made-up tanks, animals and colonies, the
// clock fixed to Sun Dec 20 2026 10:00, Pro on, no real names), on a 443 x 960 pt phone at 2x (886 x 1920 pixels, the
// preview's own size). Chromium's screencast (CDP Page.startScreencast, JPEG frames as the screen changes) records it while
// each flow is played at a person's pace; every tap first draws a soft circle where the finger lands (an overlay in the
// page, so it's part of the screen). Only the flows are kept (setup between them, done off camera, is cut), the frames
// are laid on a steady 30 fps, and the captions (Title Case, the screenshots' white + accent headline on a dark panel, each
// on screen 2 s or more, readable with the sound off) are laid over by ffmpeg. The iPhone recording draws the iOS status
// bar (10:00, the app's clock) and home indicator over the app's own safe areas (62 pt top, 34 pt bottom).
// Needs Playwright with Chromium, and ffmpeg / ffprobe on the PATH.
"use strict";
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const { STATUS } = require("./store-shots-ios.js");

const ROOT = path.join(__dirname, "..");
const DEBUG = !!process.env.DEBUG;
const VIEW = { width: 443, height: 960 }, DPR = 2, W = 886, H = 1920, FPS = 30;
const INSETS = { top: 62, bottom: 34 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- recording: the screencast, the taps and the cut ----------
async function recorder(page, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [], scenes = []; let n = 0, cur = null;
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const f = path.join(dir, `f${String(n++).padStart(6, "0")}.jpg`);
    fs.writeFileSync(f, Buffer.from(data, "base64"));
    frames.push({ t: metadata.timestamp || Date.now() / 1000, f });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await wait(300);
  const now = () => Date.now() / 1000;
  return {
    frames, scenes,
    // a flow: what's on screen from start() to end() is kept, with its caption
    start(cap) { cur = { cap, a: now() }; },
    end() { cur.z = now(); scenes.push(cur); cur = null; },
    async stop() { await wait(200); await cdp.send("Page.stopScreencast").catch(() => {}); await cdp.detach().catch(() => {}); },
  };
}
// the soft tap circle, drawn in the page at (x, y) css px (a popover, so it's over sheets and dialogs too)
async function ring(page, x, y) {
  await page.evaluate(([x, y]) => {
    const d = document.createElement("div");
    d.setAttribute("popover", "manual");
    d.style.cssText = `position:fixed;inset:auto;left:${x - 30}px;top:${y - 30}px;width:60px;height:60px;margin:0;padding:0;border:0;border-radius:50%;` +
      "background:rgba(255,255,255,.32);box-shadow:0 0 0 2px rgba(255,255,255,.75),0 4px 18px rgba(0,0,0,.35);pointer-events:none;overflow:visible;" +
      "transform:scale(.55);opacity:0;transition:transform .22s ease-out,opacity .22s ease-out";
    document.body.appendChild(d); try { d.showPopover(); } catch (e) { d.style.zIndex = "2147483647"; }
    requestAnimationFrame(() => requestAnimationFrame(() => { d.style.transform = "scale(1)"; d.style.opacity = "1"; }));
    window.__ring = d;
  }, [x, y]);
}
async function unring(page) {
  await page.evaluate(() => { const d = window.__ring; if (!d) return; window.__ring = null;
    d.style.transition = "transform .3s ease-out,opacity .3s ease-out"; d.style.transform = "scale(1.35)"; d.style.opacity = "0";
    setTimeout(() => d.remove(), 600); });
}
// a person's tap on a locator: scrolled into view, the circle, a beat, the click, the circle fading
async function tap(page, loc, { hold = 260, after = 650 } = {}) {
  loc = loc.first();
  await loc.scrollIntoViewIfNeeded(); await wait(120);
  const b = await loc.boundingBox(); if (!b) throw new Error("tap: not visible: " + loc);
  await ring(page, b.x + b.width / 2, b.y + b.height / 2); await wait(hold);
  await loc.click(); await unring(page); await wait(after);
}
// a person typing
async function type(page, loc, text) { await loc.first().pressSequentially(text, { delay: 110 }); await wait(400); }
// the iPhone's status bar and home indicator over the app's safe areas
async function iosChrome(page) {
  await page.evaluate((svg) => {
    if (document.getElementById("__iosbar")) return;
    const d = document.createElement("div"); d.id = "__iosbar"; d.setAttribute("popover", "manual");
    d.style.cssText = "position:fixed;inset:0;width:auto;height:auto;margin:0;padding:0;border:0;background:transparent;pointer-events:none;overflow:visible";
    d.innerHTML = `<div style="position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;padding:20px 34px 0 52px;height:22px;color:#fff;font:600 17px -apple-system,'SF Pro Text','Inter',system-ui,sans-serif"><b style="width:54px;text-align:center">10:00</b>${svg}</div>
      <div style="position:absolute;left:50%;bottom:8px;width:144px;height:5px;margin-left:-72px;border-radius:3px;background:#fff;opacity:.85"></div>`;
    document.body.appendChild(d); try { d.showPopover(); } catch (e) { d.style.zIndex = "2147483646"; }
  }, STATUS);
}
// keeps the status bar the top popover after a sheet opens (sheets that are popovers or dialogs open over it otherwise)
const iosTop = (page) => page.evaluate(() => { const d = document.getElementById("__iosbar"); if (d) { try { d.hidePopover(); d.showPopover(); } catch (e) {} } });

// the kept frames on a steady 30 fps: for each output frame, the newest screencast frame at or before its time
function lay(rec, dir) {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const fr = rec.frames.slice().sort((x, y) => x.t - y.t), cut = []; let k = 0, j = 0;
  for (const s of rec.scenes) {
    const from = k / FPS, n = Math.round((s.z - s.a) * FPS);
    for (let i = 0; i < n; i++) {
      const t = s.a + i / FPS;
      while (j + 1 < fr.length && fr[j + 1].t <= t) j++;
      while (j > 0 && fr[j].t > t) j--;
      fs.symlinkSync(fr[j].f, path.join(dir, `s${String(k++).padStart(6, "0")}.jpg`));
    }
    cut.push({ ...s.cap, from, to: k / FPS });
  }
  return { cut, len: k / FPS };
}

// ---------- captions and plates (drawn in Chromium, transparent PNGs) ----------
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
// "Pick 30%. |Done." → white, then the accent colour after the bar
const head = (s, accent) => { const [a, b = ""] = s.split("|"); return esc(a) + (b ? `<span style="color:${accent}">${esc(b)}</span>` : ""); };
const FONT = `"Inter","SF Pro Display",system-ui,sans-serif`;
async function pngOf(page, w, h, html, file) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:${w}px;height:${h}px;background:transparent;font-family:${FONT};overflow:hidden}*{box-sizing:border-box}</style>${html}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(60);
  await page.screenshot({ path: file, omitBackground: true });
}
// the preview's caption: a dark panel near the top or the bottom of the screen, a small kicker over the headline
const capPortrait = (app, c) => `<div style="position:absolute;left:34px;right:34px;${c.at === "bottom" ? "bottom:250px" : "top:100px"};padding:30px 38px 34px;border-radius:34px;background:${app.K.panel};border:2px solid ${app.K.edge};box-shadow:0 16px 50px rgba(0,0,0,.55)">
  <div style="color:${app.K.accent};font-weight:700;font-size:27px;letter-spacing:.5px;display:flex;align-items:center;gap:14px"><span style="width:34px;height:3px;background:${app.K.accent};border-radius:2px"></span>${esc(c.kicker)}</div>
  <div style="color:${app.K.ink};font-weight:800;font-size:58px;line-height:1.08;letter-spacing:-1.2px;margin-top:12px;text-wrap:balance">${head(c.text, app.K.accent)}</div></div>`;
// the promo's caption, in the left column beside the phone
const capWide = (app, c) => `<div style="position:absolute;left:96px;width:560px;top:50%;transform:translateY(-50%)">
  <div style="color:${app.K.accent};font-weight:700;font-size:30px;letter-spacing:.5px;display:flex;align-items:center;gap:16px"><span style="width:40px;height:4px;background:${app.K.accent};border-radius:2px"></span>${esc(c.kicker)}</div>
  <div style="color:#fff;font-weight:800;font-size:72px;line-height:1.06;letter-spacing:-1.6px;margin-top:18px;text-wrap:balance;text-shadow:0 4px 30px rgba(0,0,0,.5)">${head(c.text, app.K.accent)}</div></div>`;
// the promo's still layer: the photo blurred and darkened, a soft shadow where the phone sits, the app's name at the right
const PH = { h: 980 }; PH.w = Math.round(PH.h * W / H); PH.x = Math.round((1920 - PH.w) / 2); PH.y = Math.round((1080 - PH.h) / 2); PH.r = 52;
const plate = (app) => {
  const src = "data:image/jpeg;base64," + fs.readFileSync(app.photo).toString("base64"), icon = "data:image/png;base64," + fs.readFileSync(app.icon).toString("base64");
  return `<div style="position:absolute;inset:-80px;background:url(${src}) center/cover;filter:blur(26px) saturate(1.1) brightness(.62)"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.62) 0%,rgba(0,0,0,.18) 40%,rgba(0,0,0,.18) 60%,rgba(0,0,0,.5) 100%)"></div>
  <div style="position:absolute;left:${PH.x}px;top:${PH.y}px;width:${PH.w}px;height:${PH.h}px;border-radius:${PH.r}px;box-shadow:0 40px 90px rgba(0,0,0,.65),0 0 0 3px rgba(255,255,255,.14);background:#000"></div>
  <div style="position:absolute;left:${PH.x + PH.w + 90}px;right:70px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:flex-start;gap:22px">
    <img src="${icon}" style="width:132px;height:132px;border-radius:30px;box-shadow:0 14px 40px rgba(0,0,0,.5)">
    <div style="color:#fff;font-weight:800;font-size:64px;letter-spacing:-1.4px;line-height:1">${esc(app.name)}</div>
    <div style="color:rgba(255,255,255,.82);font-weight:600;font-size:30px;line-height:1.25">${esc(app.tagline)}</div></div>`;
};
// the phone screen's rounded corners (white where the screen shows)
const mask = () => `<div style="position:absolute;inset:0;border-radius:${PH.r}px;background:#fff"></div>`;

// ---------- encoding ----------
const X264 = ["-c:v", "libx264", "-profile:v", "high", "-level:v", "4.0", "-preset", "slow", "-b:v", "10M", "-maxrate", "12M", "-bufsize", "20M", "-r", String(FPS), "-pix_fmt", "yuv420p"];
const AAC = ["-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart"];
const ff = (args) => execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...args], { stdio: "inherit" });
function encode(app, seq, cut, len, caps, tmp, out) {
  const N = cut.length, fade = (i, a, z) => `fade=t=in:st=${a}:d=0.3:alpha=1,fade=t=out:st=${z - 0.3}:d=0.3:alpha=1`;
  const when = cut.map((c) => [+(c.from + 0.25).toFixed(3), +(c.to - 0.1).toFixed(3)]);
  // the App Store preview: the screen, the captions, a fade in and out
  const pv = path.join(out, "preview-886x1920.mp4");
  {
    const inp = ["-framerate", String(FPS), "-i", path.join(seq, "s%06d.jpg"), "-f", "lavfi", "-t", String(len), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"];
    caps.portrait.forEach((f) => inp.push("-loop", "1", "-framerate", String(FPS), "-t", String(len), "-i", f));
    let f = `[0:v]setpts=PTS-STARTPTS,scale=${W}:${H}:flags=lanczos,setsar=1,format=yuv420p[v0]`;
    when.forEach(([a, z], i) => { f += `;[${2 + i}:v]format=rgba,${fade(i, a, z)}[c${i}];[v${i}][c${i}]overlay=0:0:enable='between(t,${a},${z})'[v${i + 1}]`; });
    f += `;[v${N}]fade=t=in:st=0:d=0.35,fade=t=out:st=${(len - 0.45).toFixed(3)}:d=0.45,format=yuv420p[v]`;
    ff([...inp, "-filter_complex", f, "-map", "[v]", "-map", "1:a", "-t", String(len), ...X264, ...AAC, pv]);
  }
  // the poster frame: the first flow, its caption up
  ff(["-ss", String(app.poster), "-i", pv, "-frames:v", "1", "-update", "1", path.join(out, "poster.png")]);
  // the YouTube promo: the still layer, the screen (rounded) in the middle, the captions at the left
  const pr = path.join(out, "promo-1920x1080.mp4");
  {
    const inp = ["-framerate", String(FPS), "-i", path.join(caps.playSeq, "s%06d.jpg"), "-f", "lavfi", "-t", String(caps.playLen), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
      "-loop", "1", "-framerate", String(FPS), "-t", String(caps.playLen), "-i", caps.plate, "-loop", "1", "-framerate", String(FPS), "-t", String(caps.playLen), "-i", caps.mask];
    caps.wide.forEach((f) => inp.push("-loop", "1", "-framerate", String(FPS), "-t", String(caps.playLen), "-i", f));
    const pw = caps.playWhen;
    let f = `[0:v]setpts=PTS-STARTPTS,scale=${PH.w}:${PH.h}:flags=lanczos,setsar=1,format=rgba[s];[3:v]format=gray,scale=${PH.w}:${PH.h}[m];[s][m]alphamerge[ph];[2:v]format=rgba[bg];[bg][ph]overlay=${PH.x}:${PH.y}[v0]`;
    pw.forEach(([a, z], i) => { f += `;[${4 + i}:v]format=rgba,${fade(i, a, z)}[c${i}];[v${i}][c${i}]overlay=0:0:enable='between(t,${a},${z})'[v${i + 1}]`; });
    f += `;[v${pw.length}]fade=t=in:st=0:d=0.35,fade=t=out:st=${(caps.playLen - 0.45).toFixed(3)}:d=0.45,format=yuv420p[v]`;
    ff([...inp, "-filter_complex", f, "-map", "[v]", "-map", "1:a", "-t", String(caps.playLen), ...X264.map((a) => (a === "10M" ? "8M" : a)), ...AAC, pr]);
  }
  return { pv, pr };
}
const probe = (f) => execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,profile,width,height,r_frame_rate,channels,sample_rate:format=duration,size", "-of", "compact", f]).toString().trim();

// ============================== the apps ==============================
// Siphon: served from app/www as scripts/store-shots.js does (its made-up tanks and photos), the iPhone build as
// scripts/store-shots-v2.js --ios makes it (ios.js on, safe areas, an App Store build with Pro on)
const SIPHON_IOS = `(() => {
  let cap; Object.defineProperty(window, "Capacitor", { configurable: true, get() { return cap; }, set(v) { if (v && !v.getPlatform) v.getPlatform = () => "ios"; cap = v; } });
  const safe = () => { const d = document.documentElement; if (!d) return false; d.style.setProperty("--sat", "${INSETS.top}px"); d.style.setProperty("--sab", "${INSETS.bottom}px"); return true; };
  if (!safe()) document.addEventListener("DOMContentLoaded", safe);
  const f = window.fetch; window.fetch = (u, o) => String(u).split("?")[0].endsWith("build.json") ? Promise.resolve(new Response(JSON.stringify({ number: 1, commit: "0000000", date: "2026-12-20", store: "ios", proForAll: true }), { headers: { "content-type": "application/json" } })) : f.call(window, u, o);
})();`;
const SIPHON = {
  key: "siphon", name: "Siphon", tagline: "Aquarium & Fish Tank Log",
  photo: path.join(ROOT, "store/photos/1-betta-planted.jpg"), icon: path.join(ROOT, "store/icon-512.png"),
  K: { accent: "#5fe0d0", ink: "#e8eef0", panel: "rgba(10,24,30,.93)", edge: "rgba(95,224,208,.35)" },
  poster: 2.2,
  shows: ["Tanks tab → tap Guppy Tank → Water Change → 30% → \"Logged: Water Change · Guppy Tank · 30%\" with Undo; the tile says In 7d",
    "Planted Community → Will It Fit? → type \"Betta\" → pick it: 1 Conflict To Check (may eat the tetras, cories and shrimp), 3 Good To Go, shared water ranges",
    "Today tab: Due Now, Feeding, Done Today → Done on Clean HOB Filter → Tap Again → logged, 4 Of 9 Done",
    "Money tab, December: In / Spent / Net, Purchase / Sale, the latest entries and the year's bars"],
  async open(browser, ios) {
    const S = require("./store-shots.js");
    const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
    const h = await S.openApp(browser, url, { view: VIEW, dpr: DPR, ...(ios ? { init: SIPHON_IOS } : {}) });
    if (ios && !(await h.page.evaluate(() => !!window.SiphonIOS && window.SiphonPro.active))) throw new Error("ios.js or Siphon Pro didn't turn on");
    h.close = async () => { await h.ctx.close(); srv.close(); };
    return h;
  },
  async flows(h, rec, ios) {
    const page = h.page, R = (s) => page.locator("fish-room-card").locator(s);
    const quiet = () => page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden");
      document.querySelector("fish-room-card").shadowRoot.querySelectorAll(".k-toast, #ctoast").forEach((e) => { e.style.display = "none"; }); });
    // off camera: whatever is open closed (a typed form asks once, so twice), then the Tanks tab
    const home = async () => { for (let i = 0; i < 3 && (await R("#ov #close").count()); i++) { await R("#ov #close").first().click(); await wait(300); }
      await page.evaluate(() => { const c = document.querySelector("fish-room-card"); if (!c.appTab("tanks")) c.appTab("tanks"); }); await wait(300);
      await page.click("#nav_tanks"); await wait(400); await top(); };
    const top = () => page.evaluate(() => { window.scrollTo(0, 0); const ov = document.querySelector("fish-room-card").shadowRoot.getElementById("ov"); if (ov) ov.scrollTop = 0; });
    // off camera: Planted Community's stock linked to the species guide (each ✓ Yes, as a keeper taps them), for Will It Fit?
    await page.click("#nav_tanks"); await wait(400);
    await R(".tc").filter({ hasText: "Planted Community" }).first().click(); await wait(600);
    await R("#tt-livestock").click(); await wait(300);
    await R("#spreview").click(); await wait(500);
    for (let i = 0; i < 10; i++) { const y = R("button").filter({ hasText: /^✓ Yes$/ }).first(); if (!(await y.count())) break; await y.click(); await wait(350); }
    await page.click("#nav_tanks"); await wait(500); await top(); await quiet();
    if (ios) await iosChrome(page);
    await wait(400);

    // 1: the Tanks tab → Guppy Tank → Water Change → 30% → Logged, with Undo
    rec.start({ kicker: "Water Change", text: "Tap, Pick 30%. |Logged.", at: "top" });
    await wait(900);
    await tap(page, R(".tc").filter({ hasText: "Guppy Tank" }), { after: 900 });
    await tap(page, R("[data-kqm='kqm-t-wc']"), { after: 700 });
    await tap(page, R("#kqm-t-wc [data-wc='30']"), { after: 2300 });
    rec.end();

    // off camera: to Planted Community's Livestock
    await quiet(); await page.click("#nav_tanks"); await wait(400);
    await R(".tc").filter({ hasText: "Planted Community" }).first().click(); await wait(600);
    await R("#tt-livestock").click(); await wait(500); await top();
    if (ios) await iosTop(page);
    // 2: Will It Fit? a Betta in Planted Community
    rec.start({ kicker: "Will It Fit?", text: "Check A Betta |Against Your Tank", at: "bottom" });
    await wait(700);
    await tap(page, R("#fitbtn"), { after: 600 });
    if (ios) await iosTop(page);
    await type(page, R("#fitq"), "Betta");
    await tap(page, R("[data-fitsp]"), { after: 600 });
    await page.evaluate(() => { const a = document.querySelector("fish-room-card").shadowRoot.activeElement; if (a && a.blur) a.blur(); });
    await wait(2600);
    rec.end();

    // off camera: the sheet closed, back to Tanks
    await home(); await quiet();
    // 3: Today: what's due, grouped; one ticked off
    rec.start({ kicker: "Today", text: "Every Job, |Every Tank", at: "top" });
    await wait(500);
    await tap(page, page.locator("#nav_today"), { after: 1400 });
    // (the buttons whose own words are exactly Done, then Tap Again: the row around them opens the tank)
    const btn = (w) => page.evaluate((w) => { const b = [...document.querySelector("fish-room-card").shadowRoot.querySelectorAll("button")].find((e) => e.offsetParent && e.textContent.trim() === w);
      if (!b) throw new Error("no " + w + " button on Today"); b.setAttribute("data-vid", w); }, w);
    await btn("Done"); await tap(page, R('[data-vid="Done"]'), { after: 800 });
    await btn("Tap Again"); await tap(page, R('[data-vid="Tap Again"]'), { after: 1800 });
    rec.end();

    await quiet();
    // 4: Money: what the hobby costs, by month
    rec.start({ kicker: "Money", text: "Know What The Hobby |Really Costs", at: "top" });
    await wait(400);
    await tap(page, page.locator("#nav_money"), { after: 3400 });
    rec.end();
  },
};

// Corkbark: the store build (apps/reptile/www cut by scripts/roomapp-store.js, no link.js), served and seeded as
// scripts/reptile-store-shots-v2.js does (its made-up collection, Pro owned through the store plugin's stand-in)
const CORKBARK = {
  key: "corkbark", name: "Corkbark", tagline: "Reptile Keeper",
  photo: path.join(ROOT, "store/photos/reptile/1-day-gecko-vivarium.jpg"), icon: path.join(ROOT, "store/reptile/icon-512.png"),
  K: { accent: "#f0a344", ink: "#f6eadb", panel: "rgba(6,20,10,.93)", edge: "rgba(240,163,68,.38)" },
  poster: 2.2,
  shows: ["Today tab → Pip's Fed menu → Fed → Bowser's Fed menu → Refused → the log sheet (Refused picked, feeder from the freezer) → Save",
    "Animals tab → Pip: the ⚠️ Time To Size Up warning (prey is 9% of body weight), then the Prey Size card (last prey, target 10-15%, aim for 32.6-48.9 g)",
    "More → Care Guide → Ball Python: temps day and night, basking spot, humidity, feeding by age, prey size, UVB"],
  async open(browser, ios) {
    const RV = require("./reptile-store-shots-v2.js");
    const b = RV.buildWww(ios ? "ios" : "play"), srv = await RV.serve(b.www);
    const h = await RV.openApp(browser, `http://127.0.0.1:${srv.address().port}/`, { vw: VIEW.width, vh: VIEW.height, dpr: DPR, store: ios ? "ios" : "play" });
    h.close = async () => { await h.ctx.close(); srv.close(); fs.rmSync(b.tmp, { recursive: true, force: true }); };
    return h;
  },
  async flows(h, rec, ios) {
    const page = h.page, $ = (s) => page.locator(s);
    const quiet = () => page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); document.querySelectorAll(".k-toast").forEach((e) => { e.style.display = "none"; }); });
    // the clock is fixed, so the app's 450 ms guard against a tap falling through a sheet just closed would never end: a second on
    const tick = async () => { const t = await page.evaluate(() => Date.now()); await page.clock.setFixedTime(new Date(t + 1000)); };
    const tab = async (t) => { await page.click(`[data-act="tab"][data-t="${t}"]`); await wait(400); await page.evaluate(() => window.scrollTo(0, 0)); };
    // the visible element matching sel whose words start with text
    const by = (sel, text) => $(sel).filter({ hasText: text }).filter({ visible: true });
    await tab("animals"); await quiet();
    if (ios) await iosChrome(page);
    await wait(400);

    // 1: Today: Pip fed, Bowser refused, each from its Fed menu
    rec.start({ kicker: "Today", text: "Fed Or Refused, |Right From Today", at: "bottom" });
    await wait(700);
    await tap(page, $('[data-act="tab"][data-t="today"]'), { after: 900 });
    await tap(page, $('[data-kqm="kqm-today-feed-pip"]'), { after: 600 });
    await tap(page, $("#kqm-today-feed-pip button").filter({ hasText: /^Fed$/ }), { after: 1300 });
    await tap(page, $('[data-kqm="kqm-today-feed-bowser"]'), { after: 600 });
    await tap(page, $("#kqm-today-feed-bowser button").filter({ hasText: /^Refused$/ }), { after: 1100 });
    // (Refused opens the log sheet with Refused picked, to note what was offered: Save)
    const save = $("#sheethost button").filter({ hasText: /^Save$/ }).filter({ visible: true });
    if (await save.count()) { if (ios) await iosTop(page); await tap(page, save, { after: 100 }); await tick(); await wait(1500); } else await wait(700);
    rec.end();

    // off camera: back to Animals
    await quiet(); await tab("animals");
    // 2: Pip's Time To Size Up warning and the Prey Size card
    rec.start({ kicker: "Prey Size", text: "Time To Size Up? |Corkbark Knows.", at: "top" });
    await wait(600);
    await tap(page, $('[data-act="animal"][data-id="pip"]'), { after: 1100 });
    await page.evaluate(() => { const vis = (e) => e.getClientRects().length; const s = [...document.querySelectorAll(".trow")].find((e) => vis(e) && e.textContent.trim().startsWith("⚠️ Time To Size Up"));
      if (!s) throw new Error("no Time To Size Up row"); window.scrollTo({ top: window.scrollY + s.getBoundingClientRect().top - innerHeight * 0.42, behavior: "smooth" }); });
    await wait(1400);
    await page.evaluate(() => { const vis = (e) => e.getClientRects().length; const s = [...document.querySelectorAll(".sect")].find((e) => vis(e) && e.textContent.trim().startsWith("Prey Size"));
      if (s) window.scrollTo({ top: window.scrollY + s.getBoundingClientRect().top - innerHeight * 0.42, behavior: "smooth" }); });
    await wait(2200);
    rec.end();

    // off camera: to More
    await quiet(); await tab("more");
    // 3: the care guide: Ball Python, from temps to UVB
    rec.start({ kicker: "Care Guide", text: "Temps To UVB, |Species By Species", at: "bottom" });
    await wait(600);
    await tap(page, $('[data-act="more:guide"]'), { after: 900 });
    await tap(page, $('[data-act="gshow"][data-id="ball-python"]'), { after: 1300 });
    if (ios) await iosTop(page);
    await page.evaluate(() => { const sc = document.querySelector(".k-sheet"); const el = sc && [...sc.querySelectorAll("*")].find((e) => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      (el || document.scrollingElement).scrollBy({ top: 420, behavior: "smooth" }); });
    await wait(2600);
    rec.end();
  },
};

// Leaflitter: the store build (apps/isopod/scripts/build.js, ISO_RELEASE=1, cut by scripts/roomapp-store.js), served and
// seeded as scripts/isopod-store-shots-v2.js does (apps/isopod/store/make-store.js's made-up colonies, Pro owned)
const LEAFLITTER = {
  key: "leaflitter", name: "Leaflitter", tagline: "Isopod Keeper",
  photo: path.join(ROOT, "store/photos/isopod/1-orange-isopod.jpg"), icon: path.join(ROOT, "apps/isopod/store/icon-512.png"),
  K: null, // (the app's own --k-* colours, read from apps/isopod/src/index.html by isopod-store-shots-v2.js)
  poster: 2.2,
  shows: ["Colonies tab → Rubber Ducky's Misted + Fed button → \"Logged … Misted & Fed\" with Undo → Magic Potion → Protein → logged",
    "Colony Tools → Split Into New Bins → 2 new bins of 10 from Dairy Cow → Split: Dairy Cow #2 and #3 appear, \"Dairy Cow Now 65\"",
    "Colony Tools → Sales Log (sales, sold, taken in, top buyers, best sellers) → Buyer Book → add Casey M. waiting for Rubber Ducky → added to the waitlist"],
  async open(browser, ios) {
    const I = require("./isopod-store-shots-v2.js");
    const t = { ...I.TARGETS[ios ? "ios" : "play"][0], view: VIEW };
    const b = I.buildWww(t.store), srv = await I.serve(b.www);
    const h = await I.openApp(browser, `http://127.0.0.1:${srv.address().port}/`, t);
    // (its openApp draws the page at 3x; the screencast scales each frame down to 886 x 1920)
    h.close = async () => { await h.ctx.close(); srv.close(); fs.rmSync(b.tmp, { recursive: true, force: true }); };
    return h;
  },
  async flows(h, rec, ios) {
    const page = h.page, $ = (s) => page.locator(s);
    const reset = () => page.evaluate(() => { const c = document.querySelector("isopod-room-card"); c._state.isoTool = null; c._state.open = null; c._render();
      const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); c.shadowRoot.querySelectorAll(".k-toast, #ctoast, .toast").forEach((e) => { e.style.display = "none"; }); window.scrollTo(0, 0); });
    const tick = async () => { const t = await page.evaluate(() => Date.now()); await page.clock.setFixedTime(new Date(t + 1000)); };
    await $('isopod-room-card [data-tab="colonies"]').last().click(); await wait(400); await reset();
    if (ios) await iosChrome(page);
    await wait(400);

    // 1: a care day: Rubber Ducky misted + fed from its row, Magic Potion's protein from its page
    rec.start({ kicker: "Care Days", text: "Misted, Fed, |Logged In A Tap", at: "top" });
    await wait(800);
    await tap(page, $('[data-tend="Rubber Ducky"]'), { after: 1300 });
    await tap(page, $('[data-open="Magic Potion"]'), { after: 900 });
    await tap(page, $('[data-q="Protein"]'), { after: 1800 });
    rec.end();

    await tick(); await reset(); await wait(300);
    // 2: Colony Tools › Split Into New Bins: two new bins of 10 from Dairy Cow
    rec.start({ kicker: "Split A Colony", text: "One Bin Into Three, |In Seconds", at: "top" });
    await wait(600);
    await tap(page, $('[data-isotool="tools"]'), { after: 700 });
    if (ios) await iosTop(page);
    await tap(page, $('[data-isotool="split"]'), { after: 700 });
    if (ios) await iosTop(page);
    await tap(page, $("#sp_n"), { after: 150 }); await $("#sp_n").fill(""); await type(page, $("#sp_n"), "2");
    await tap(page, $("#sp_each"), { after: 150 }); await type(page, $("#sp_each"), "10");
    await page.evaluate(() => { const a = document.querySelector("isopod-room-card").shadowRoot.activeElement; if (a && a.blur) a.blur(); }); await wait(300);
    await tap(page, $("#sp_go"), { after: 2000 });
    rec.end();

    await tick(); await reset(); await wait(300);
    // 3: the Sales Log's totals, then the Buyer Book: someone added to the waitlist
    rec.start({ kicker: "Sales", text: "Every Sale, Every |Buyer, One Book", at: "top" });
    await wait(600);
    await tap(page, $('[data-isotool="tools"]'), { after: 700 });
    if (ios) await iosTop(page);
    await tap(page, $('[data-isotool="sales"]'), { after: 1600 });
    if (ios) await iosTop(page);
    await tap(page, $("#isobuyersopen"), { after: 900 });
    if (ios) await iosTop(page);
    await tap(page, $("#bb_new"), { after: 150 }); await type(page, $("#bb_new"), "Casey M.");
    await tap(page, $("#bb_newwant"), { after: 150 }); await type(page, $("#bb_newwant"), "Rubber Ducky");
    await page.evaluate(() => { const a = document.querySelector("isopod-room-card").shadowRoot.activeElement; if (a && a.blur) a.blur(); }); await wait(250);
    await tap(page, $("#bb_add"), { after: 1900 });
    rec.end();
  },
};
{ const K = require("./isopod-store-shots-v2.js").K, a = (hex, o) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${o})`; };
  LEAFLITTER.K = { accent: K.accent, ink: K.ink, panel: a(K.bg, 0.93), edge: a(K.accent, 0.38) }; }

const APPS = { siphon: SIPHON, corkbark: CORKBARK, leaflitter: LEAFLITTER };

// ============================== run ==============================
async function record(browser, app, ios, dir) {
  const h = await app.open(browser, ios);
  const errs = []; h.page.on("pageerror", (e) => errs.push(e.message));
  h.page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
  const rec = await recorder(h.page, path.join(dir, "frames"));
  try { await app.flows(h, rec, ios); } catch (e) { await h.page.screenshot({ path: path.join(dir, "fail.png") }).catch(() => {}); throw e; } finally { await rec.stop(); }
  if (DEBUG) await h.page.screenshot({ path: path.join(dir, "last.png") });
  await h.close();
  if (errs.length) console.log(`  ${app.key} ${ios ? "ios" : "play"}: page errors (not on screen):\n    ` + errs.slice(0, 8).join("\n    "));
  const { cut, len } = lay(rec, path.join(dir, "seq"));
  console.log(`  ${app.key} ${ios ? "ios" : "play"}: ${rec.frames.length} frames, cut ${len.toFixed(2)} s: ` + cut.map((c) => `${c.from.toFixed(1)}-${c.to.toFixed(1)} ${c.kicker}`).join(", "));
  return { cut, len, seq: path.join(dir, "seq") };
}
async function run(browser, app) {
  const tmp = path.join(os.tmpdir(), "store-video", app.key); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const out = path.join(ROOT, "store/video", app.key); fs.mkdirSync(out, { recursive: true });
  const ios = await record(browser, app, true, path.join(tmp, "ios"));
  const play = await record(browser, app, false, path.join(tmp, "play"));
  for (const r of [ios, play]) if (r.len < 15.5 || r.len > 29.5) throw new Error(`${app.key}: the cut is ${r.len.toFixed(2)} s, not 15-30 s`);
  // captions and plates
  const p = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage(), caps = { portrait: [], wide: [] };
  for (const [i, c] of ios.cut.entries()) { const f = path.join(tmp, `cap-p${i}.png`); await pngOf(p, W, H, capPortrait(app, c), f); caps.portrait.push(f); }
  for (const [i, c] of play.cut.entries()) { const f = path.join(tmp, `cap-w${i}.png`); await pngOf(p, 1920, 1080, capWide(app, c), f); caps.wide.push(f); }
  caps.plate = path.join(tmp, "plate.png"); await pngOf(p, 1920, 1080, plate(app), caps.plate);
  caps.mask = path.join(tmp, "mask.png"); await pngOf(p, PH.w, PH.h, mask(), caps.mask);
  await p.context().close();
  caps.playLen = play.len; caps.playSeq = play.seq; caps.playWhen = play.cut.map((c) => [+(c.from + 0.25).toFixed(3), +(c.to - 0.1).toFixed(3)]);
  const { pv, pr } = encode(app, ios.seq, ios.cut, ios.len, caps, tmp, out);
  fs.writeFileSync(path.join(out, "README.md"), readme(app, ios, play, [pv, pr]));
  for (const f of [pv, pr]) console.log(`  ${path.relative(ROOT, f)}: ${probe(f).replace(/\n/g, " | ")}`);
  if (!DEBUG) fs.rmSync(tmp, { recursive: true, force: true });
}
// the folder's README: the files, their specs, and each video's timeline (seconds), with what's on screen
function readme(app, ios, play, [pv, pr]) {
  const mb = (f) => (fs.statSync(f).size / 1048576).toFixed(1) + " MB", t = (x) => x.toFixed(1).padStart(4);
  const rows = (r) => r.cut.map((c, i) => `| ${t(c.from)}–${t(c.to)} | ${c.kicker}: ${c.text.replace("|", "")} | ${app.shows[i]} |`).join("\n");
  return `# ${app.name}: Store Videos

Made by \`node scripts/store-video.js ${app.key}\` from the real app UI (the Dec 27-29 2026 look) in Chromium, with the
made-up sample data of the v2 screenshots (no real names), the clock at Sun Dec 20 2026 10:00, Pro on. A soft circle shows
each tap; the captions carry it with the sound off. Nothing here has been uploaded anywhere.

| File | What | Spec |
|---|---|---|
| preview-886x1920.mp4 | App Store app preview, 6.9" / 6.5" iPhone slot (App Store build, iOS status bar drawn) | 886x1920, 30 fps, H.264 High 4.0 ~10 Mbps, silent stereo AAC 256 kbps, ${ios.len.toFixed(1)} s, ${mb(pv)} |
| poster.png | The preview's poster frame (the frame at ${app.poster} s, frame ${Math.round(app.poster * 30)}: pick the same time code in App Store Connect) | 886x1920 PNG |
| promo-1920x1080.mp4 | Google Play's YouTube promo (Play build), the screen over the app's own photo, blurred | 1920x1080, 30 fps, H.264 High ~8 Mbps, silent AAC, ${play.len.toFixed(1)} s, ${mb(pr)} |

The promo follows docs/launch/promo-video.md: no "free", prices, "best", sale words or calls to action. Upload it to YouTube
as Unlisted (Made for kids: No, monetization off) and paste the link in Play Console › Main store listing › Video.

## App Preview Timeline (seconds)

| Time | Caption | On screen |
|---|---|---|
${rows(ios)}

## Promo Timeline (seconds)

| Time | Caption | On screen |
|---|---|---|
${rows(play)}
`;
}
async function main() {
  const want = process.argv.slice(2).filter((a) => APPS[a]);
  const browser = await chromium.launch();
  try { for (const k of want.length ? want : Object.keys(APPS)) { console.log(k); await run(browser, APPS[k]); } } finally { await browser.close(); }
}
module.exports = { APPS, VIEW, W, H };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
