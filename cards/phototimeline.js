// Photo Timeline (phone apps only: Siphon's tank page Photos tab, Leaflitter's colony page). Not in the dashboard bundle
// (build/build.js leaves it out), so Home Assistant's cards are unchanged; a card draws a timeline only where its app
// layout puts a host element:
//   <div class="ptl" data-ptl='[{"key":"tank:1","label":"Reef","start":"2025-03-01","ageWord":"Tank Age"}, ...]'
//        data-ptl-name="Reef" data-ptl-brand="Siphon" data-ptl-sub="40 Gallon · Planted"></div>
// and calls ARC.photoTL.fill(card) after each render (the cards do it from _phFill). The photos are ARC.photos' (IndexedDB,
// one record per photo: {id, key, at, data, cap?, cover?}); the app keeps them all (ARC.photos.keepAll, no 12-a-key drop).
// What it does: every photo of each key newest first with its date, the age at that date and its caption; a tap opens the
// photo whole (never cropped) with ‹ › and swipe, Set As Cover, Caption and Delete (Undo); Before & After picks two photos
// and shows them side by side or with a slider, both whole and letterboxed, with their dates and how far apart they are,
// and Share draws a braggy PNG (names, dates, ages, never a water value or a verdict). Pure parts are node-testable
// (module.exports): ageText, apartText, order, pick, layout. Tests: test1330-test1335.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.photoTL) { if (typeof module !== "undefined" && module.exports) module.exports = ARC.photoTL; return; }
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAY = 86400000;

  // ---------- pure parts ----------
  const dayOf = (ms) => { const d = new Date(+ms); return isNaN(d) ? null : { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() }; };
  const fromStr = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "")); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
  const fmtDate = (ms) => { const d = dayOf(ms); return d ? `${MON[d.m]} ${d.d}, ${d.y}` : ""; };
  const ymd = (ms) => { const d = dayOf(ms); return d ? `${d.y}-${String(d.m + 1).padStart(2, "0")}-${String(d.d).padStart(2, "0")}` : ""; };
  const dnum = (o) => Date.UTC(o.y, o.m, o.d) / DAY;
  // whole months and days from a to b (calendar days, b on or after a)
  const span = (a, b) => {
    let mo = (b.y - a.y) * 12 + (b.m - a.m);
    // a month is full on the same day, or on the month's last day when it is shorter: a Feb 29 start is a year older on
    // Feb 28 in a year with no Feb 29, as the share card counts (Stephen, Jan 1 2027; test1340, test7002)
    if (b.d < Math.min(a.d, new Date(Date.UTC(b.y, b.m + 1, 0)).getUTCDate())) mo--;
    const base = new Date(Date.UTC(a.y, a.m + mo, 1)), last = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
    const anchor = { y: base.getUTCFullYear(), m: base.getUTCMonth(), d: Math.min(a.d, last) };
    return { mo: Math.max(0, mo), days: Math.round(dnum(b) - dnum(anchor)), total: Math.round(dnum(b) - dnum(a)) };
  };
  // "1 Yr 3 Mo", "5 Mo", "12 Days", "1 Day"; "" before the start or without one
  const howLong = (a, b) => {
    if (!a || !b || dnum(b) < dnum(a)) return "";
    const s = span(a, b);
    if (s.mo < 1) return s.total ? `${s.total} ${s.total === 1 ? "Day" : "Days"}` : "";
    const y = Math.floor(s.mo / 12), m = s.mo % 12;
    return y ? `${y} Yr${m ? ` ${m} Mo` : ""}` : `${m} Mo`;
  };
  // the age of something started on `start` (YYYY-MM-DD) at a photo's time: "Tank Age 1 Yr 3 Mo" (word "Tank Age")
  const ageText = (start, atMs, word = "Age") => { const t = howLong(fromStr(start), dayOf(atMs)); return t ? `${word} ${t}` : ""; };
  // how far apart two photos are: "Same Day", "12 Days Apart", "4 Months Apart", "1 Yr 2 Mo Apart"
  const apartText = (aMs, bMs) => {
    let a = dayOf(Math.min(+aMs, +bMs)), b = dayOf(Math.max(+aMs, +bMs));
    if (!a || !b) return "";
    const s = span(a, b);
    if (s.total === 0) return "Same Day";
    if (s.mo < 1) return `${s.total} ${s.total === 1 ? "Day" : "Days"} Apart`;
    if (s.mo < 12) return `${s.mo} ${s.mo === 1 ? "Month" : "Months"} Apart`;
    return `${howLong(a, b)} Apart`;
  };
  // newest first (as ARC.photos.list), ties by id
  const order = (list) => (Array.isArray(list) ? list.filter(Boolean).slice().sort((a, b) => (+b.at - +a.at) || ((+b.id || 0) - (+a.id || 0))) : []);
  // Before & After picks: tapping a photo adds it (two at most: a third replaces the older pick), tapping a picked one
  // takes it off. Returns the new pick list (ids, in the order tapped).
  const pick = (sel, id) => { const l = (Array.isArray(sel) ? sel : []).filter((x) => x !== id); if (l.length === (sel || []).length) { l.push(id); while (l.length > 2) l.shift(); } return l; };
  // the two picks as [before, after] (older first)
  const pair = (list, sel) => { const p = (sel || []).map((id) => (list || []).find((x) => x.id === id)).filter(Boolean); return p.length === 2 ? p.sort((a, b) => +a.at - +b.at) : null; };
  // a rectangle w×h fitted whole inside box (letterboxed): never cropped
  const contain = (w, h, box) => { const k = Math.min(box.w / w, box.h / h); const dw = w * k, dh = h * k; return { x: box.x + (box.w - dw) / 2, y: box.y + (box.h - dh) / 2, w: dw, h: dh }; };
  const COLORS = { bg: "#0b1f24", card: "#12313a", ink: "#ffffff", soft: "#b8d4d8", accent: "#5fd3c6", pill: "#1d4a52" };
  // the share image as a display list (pixels, top-left origin). a / b: {w, h, date, age, cap} (b the newer photo).
  // Items: {t: "rect", x, y, w, h, r, fill}, {t: "img", i: 0|1, blur, sx, sy, sw, sh, x, y, w, h} (blur: the soft fill
  // behind a slot, a copy of the same photo; the photo itself always has the whole source: sx = sy = 0, sw = w, sh = h),
  // {t: "text", s, x, y, size, weight, fill, align, max}.
  const layout = (o) => {
    const Wd = 1080, Ht = 1350, pad = 48, gap = 24, c = { ...COLORS, ...(o.colors || {}) };
    const out = [{ t: "rect", x: 0, y: 0, w: Wd, h: Ht, r: 0, fill: c.bg }];
    const T = (s, x, y, size, weight, fill, align = "left", max = Wd - 2 * pad) => { if (s) out.push({ t: "text", s: String(s), x, y, size, weight, fill, align, max }); };
    T(o.name || "", pad, 104, 64, 700, c.ink);
    T(o.sub || "Before & After", pad, 158, 34, 400, c.soft);
    // two wide photos go one above the other (each as big as it can be), others side by side
    const wide = [o.a, o.b].every((p) => (+p.w || 1) > (+p.h || 1));
    const top = 200, labelH = wide ? 0 : 150, footH = 96;
    const sw = wide ? Wd - 2 * pad - 300 : (Wd - 2 * pad - gap) / 2, sh = wide ? (Ht - top - footH - gap) / 2 : Ht - top - labelH - footH;
    [o.a, o.b].forEach((p, i) => {
      const box = wide ? { x: pad, y: top + i * (sh + gap), w: sw, h: sh } : { x: pad + i * (sw + gap), y: top, w: sw, h: sh };
      out.push({ t: "rect", ...box, r: 28, fill: c.card });
      const iw = Math.max(1, +p.w || 1), ih = Math.max(1, +p.h || 1);
      // the soft fill: a copy of the photo covering the slot, blurred and dimmed (the photo itself goes on top, whole)
      const k = Math.max(box.w / iw, box.h / ih), cw = box.w / k, ch = box.h / k;
      out.push({ t: "img", i, blur: true, sx: (iw - cw) / 2, sy: (ih - ch) / 2, sw: cw, sh: ch, ...box, clip: true, r: 28 });
      out.push({ t: "img", i, blur: false, sx: 0, sy: 0, sw: iw, sh: ih, ...contain(iw, ih, box) });
      if (wide) { const lx = box.x + box.w + 24, ly = box.y + box.h / 2; T(i ? "After" : "Before", lx, ly - 30, 38, 700, c.accent, "left", Wd - pad - lx); T(p.date || "", lx, ly + 14, 28, 400, c.ink, "left", Wd - pad - lx); T(p.age || "", lx, ly + 52, 26, 400, c.soft, "left", Wd - pad - lx); return; }
      const cx = box.x + box.w / 2;
      T(i ? "After" : "Before", cx, top + sh + 50, 38, 700, c.accent, "center", sw);
      T(p.date || "", cx, top + sh + 94, 30, 400, c.ink, "center", sw);
      T(p.age || "", cx, top + sh + 132, 28, 400, c.soft, "center", sw);
    });
    if (o.apart) { const pw = Math.min(560, 40 + o.apart.length * 22), py = wide ? top + sh + gap / 2 : top + sh / 2; out.push({ t: "rect", x: (Wd - pw) / 2, y: py - 34, w: pw, h: 68, r: 34, fill: c.pill }); T(o.apart, Wd / 2, py + 12, 32, 700, c.ink, "center", pw - 24); }
    T(`Made With ${o.brand || "Siphon"}`, Wd - pad, Ht - 40, 30, 600, c.soft, "right");
    return { w: Wd, h: Ht, items: out };
  };

  // Storage care: the Backup screens' line. idx: ARC.photos.index() ({size: characters of its data}); a backup file holds
  // each photo's data as it is, so that is its size there. "📷 23 Photos · About 4.1 MB In A Backup File"
  const sizeText = (idx) => {
    const l = Array.isArray(idx) ? idx : [], n = l.length;
    if (!n) return "📷 No Photos Yet";
    const b = l.reduce((t, x) => t + (+x.size || 0) + 60, 0), mb = b / 1048576;
    return `📷 ${n} ${n === 1 ? "Photo" : "Photos"} · About ${mb < 0.1 ? "0.1" : mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB In A Backup File`;
  };
  // fills an element with that line (and leaves it empty when the photos can't be read)
  const sizeNote = async (el) => { if (!el || !P() || !P().available()) return; try { el.textContent = sizeText(await P().index()); } catch (e) { el.textContent = ""; } };

  // ---------- drawing the share image ----------
  const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("can't read that photo")); im.src = src; });
  const rr = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
  async function png(o, recs) {
    const imgs = await Promise.all(recs.map((r) => loadImg(r.data)));
    const L = layout({ ...o, a: { ...o.a, w: imgs[0].naturalWidth, h: imgs[0].naturalHeight }, b: { ...o.b, w: imgs[1].naturalWidth, h: imgs[1].naturalHeight } });
    const cv = document.createElement("canvas"); cv.width = L.w; cv.height = L.h;
    const g = cv.getContext("2d");
    for (const it of L.items) {
      if (it.t === "rect") { g.fillStyle = it.fill; rr(g, it.x, it.y, it.w, it.h, it.r || 0); g.fill(); }
      else if (it.t === "img") {
        g.save();
        if (it.clip) { rr(g, it.x, it.y, it.w, it.h, it.r || 0); g.clip(); }
        if (it.blur) { g.filter = "blur(24px) brightness(.55)"; }
        g.drawImage(imgs[it.i], it.sx, it.sy, it.sw, it.sh, it.x, it.y, it.w, it.h);
        g.restore();
      } else if (it.t === "text") {
        g.fillStyle = it.fill; g.textAlign = it.align; g.font = `${it.weight} ${it.size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
        let s = it.s; while (s.length > 1 && g.measureText(s).width > it.max) s = s.slice(0, -2) + "…";
        g.fillText(s, it.x, it.y);
      }
    }
    return cv.toDataURL("image/png").split(",")[1];
  }
  // shares or saves the PNG: Siphon's ARC.sharePng (share sheet / Save To Photos), else the phone's Share plugin, else a download
  async function sharePng(base64, name, title) {
    if (typeof ARC.sharePng === "function") return ARC.sharePng({ name, base64, title, mode: "share" });
    const P = W.Capacitor && W.Capacitor.Plugins;
    if (P && P.Filesystem && P.Share && W.Capacitor.isNativePlatform && W.Capacitor.isNativePlatform()) {
      const w = await P.Filesystem.writeFile({ path: `share/${name}`, data: base64, directory: "CACHE", recursive: true });
      try { await P.Share.share({ title, files: [w.uri], dialogTitle: "Share Before & After" }); } catch (e) { if (/cancel/i.test(String((e && e.message) || e))) return "Not Shared"; throw e; }
      return `Shared ${title}`;
    }
    const bin = atob(base64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u8], { type: "image/png" })), a = document.createElement("a");
    a.href = url; a.download = name; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    return `Downloaded ${name}`;
  }

  // ---------- the timeline in a card ----------
  const CSS = `
.ptl { padding: 4px 0 12px; }
.ptl-g + .ptl-g { margin-top: 18px; }
.ptl-h { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 6px 0 10px; }
.ptl-h h3 { flex: 1 1 auto; margin: 0; font-size: 1.05em; min-width: 0; overflow-wrap: anywhere; }
.ptl-h .ptl-n { color: var(--secondary-text-color, #9ab); font-weight: 400; font-size: .9em; }
.ptl-b { min-height: 48px; padding: 0 16px; border-radius: 24px; border: 1px solid var(--divider-color, #355); background: transparent; color: inherit; font: inherit; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.ptl-b.on { background: var(--primary-color, #5fd3c6); color: #062b2e; border-color: transparent; }
.ptl-b:disabled { opacity: .5; cursor: default; }
.ptl-tip { margin: 0 0 10px; font-size: .92em; color: var(--secondary-text-color, #9ab); }
.ptl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.ptl-it { position: relative; display: flex; flex-direction: column; text-align: left; padding: 0; border: 2px solid transparent; border-radius: 16px; background: rgba(127,127,127,.12); color: inherit; font: inherit; cursor: pointer; overflow: hidden; min-height: 48px; }
.ptl-it[aria-pressed=true] { border-color: var(--primary-color, #5fd3c6); }
.ptl-ph { position: relative; display: block; width: 100%; aspect-ratio: 1 / 1; overflow: hidden; background: #0006; }
@supports not (aspect-ratio: 1) { .ptl-ph { height: 0; padding-top: 100%; } }
.ptl-ph img { position: absolute; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; }
.ptl-ph img.bg { object-fit: cover; filter: blur(14px) brightness(.6); transform: scale(1.15); }
.ptl-ph img.fg { object-fit: contain; }
.ptl-m { display: block; padding: 8px 10px 10px; font-size: .9em; line-height: 1.35; }
.ptl-m b { display: block; } .ptl-m .a { display: block; color: var(--secondary-text-color, #9ab); } .ptl-m .c { display: block; margin-top: 2px; overflow-wrap: anywhere; }
.ptl-badge { position: absolute; top: 8px; left: 8px; padding: 2px 8px; border-radius: 12px; background: #000a; color: #fff; font-size: .8em; font-weight: 600; }
.ptl-chk { position: absolute; top: 8px; right: 8px; width: 28px; height: 28px; border-radius: 50%; background: var(--primary-color, #5fd3c6); color: #062b2e; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.ptl-empty { padding: 18px 4px; color: var(--secondary-text-color, #9ab); }
.ptlv { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 2000; background: #000; color: #fff; display: flex; flex-direction: column; padding: var(--it, 0px) var(--ir, 0px) var(--ib, 0px) var(--il, 0px); }
.ptlv .vb { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 10px; }
.ptlv .vb .t { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.ptlv .vb .t small { display: block; opacity: .8; }
.ptlv button { min-width: 48px; min-height: 48px; padding: 0 14px; border-radius: 24px; border: 1px solid #fff4; background: #ffffff14; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.ptlv button.arm { background: #c0392b; border-color: #c0392b; }
.ptlv button:disabled { opacity: .45; cursor: default; }
.ptlv .vi { position: relative; flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; }
.ptlv .vi > img { max-width: 100%; max-height: 100%; width: 100%; height: 100%; object-fit: contain; }
.ptlv .cap { padding: 4px 14px; overflow-wrap: anywhere; }
.ptlv .ce { display: flex; flex-wrap: wrap; gap: 8px; padding: 6px 10px; }
.ptlv .ce input { flex: 1 1 200px; min-height: 48px; border-radius: 12px; border: 1px solid #fff6; background: #111; color: #fff; font: inherit; padding: 0 12px; }
.ptlv .vacts { justify-content: center; }
.ptlv .cmp { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 0 8px; }
.ptlv .cmp .side { display: flex; flex-direction: column; min-height: 0; }
.ptlv .cmp .side .box { position: relative; flex: 1 1 auto; min-height: 0; background: #111; border-radius: 12px; overflow: hidden; }
.ptlv .cmp .side .box img { position: absolute; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; object-fit: contain; }
.ptlv .cmp .side .lb { text-align: center; padding: 6px 2px; font-size: .92em; min-height: 4.6em; box-sizing: border-box; }
.ptlv .cmp.stack { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; }
.ptlv .cmp.stack .side .lb { min-height: 0; }
.ptlv .cmp .side .lb b { display: block; }
.ptlv .sl { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; padding: 0 8px; }
.ptlv .sl .box { position: relative; flex: 1 1 auto; min-height: 0; background: #111; border-radius: 12px; overflow: hidden; }
.ptlv .sl .box img { position: absolute; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; object-fit: contain; }
.ptlv .sl .box .lineV { position: absolute; top: 0; bottom: 0; width: 3px; background: #fff; transform: translateX(-1.5px); pointer-events: none; }
.ptlv .sl input[type=range] { width: 100%; min-height: 48px; }
.ptlv .sl .lbs { display: flex; justify-content: space-between; gap: 8px; font-size: .92em; }
.ptlv .apart { text-align: center; font-weight: 700; padding: 6px; }
.ptlv .seg { display: inline-flex; flex-wrap: wrap; gap: 6px; }
.ptlv .seg button[aria-pressed=true] { background: #fff; color: #000; }
@media (max-width: 520px) { .ptl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
`;
  const P = () => ARC.photos;
  // what the photos looked like when read: any add, delete, restore or meta change since makes it read again
  const ver = () => `${P().rev || 0}|${P().chg || 0}`;
  const S = (card) => (card._ptl = card._ptl || { lists: new Map(), rev: null, sel: null, view: null, cmp: null, el: null, busy: false });
  const toast = (card, message, undo) => card.dispatchEvent(new CustomEvent("hass-notification", { detail: undo ? { message, duration: 20000, action: { text: "Undo", action: undo } } : { message, duration: 4500 }, bubbles: true, composed: true }));
  const groupsOf = (host) => { try { const g = JSON.parse(host.dataset.ptl || "[]"); return Array.isArray(g) ? g.filter((x) => x && P().validKey(x.key)) : []; } catch (e) { return []; } };
  const metaOf = (g, x) => ({ date: fmtDate(x.at), age: g.start ? ageText(g.start, x.at, g.ageWord || "Age") : "" });
  const thumbSrc = (x) => { const p = P(); const u = p.thumbNow ? p.thumbNow(x, 480) : null; return u || (u === undefined ? null : x.data); };
  function tile(card, g, x, sel, isCover) {
    const m = metaOf(g, x), src = thumbSrc(x), on = sel && sel.includes(x.id);
    const imgs = src ? `<img class="bg" src="${esc(src)}" alt="" aria-hidden="true"><img class="fg" src="${esc(src)}" alt="">` : "";
    return `<button type="button" class="ptl-it" data-ptl-open="${esc(x.id)}" data-ptl-key="${esc(g.key)}" ${sel ? `aria-pressed="${!!on}"` : ""} aria-label="${esc(`${sel ? (on ? "Picked: " : "Pick: ") : "Open Photo: "}${m.date}${x.cap ? `, ${x.cap}` : ""}`)}"><span class="ptl-ph">${imgs}</span>${isCover ? `<span class="ptl-badge">Cover</span>` : ""}${on ? `<span class="ptl-chk" aria-hidden="true">${sel.indexOf(x.id) + 1}</span>` : ""}<span class="ptl-m"><b>${esc(m.date)}</b>${m.age ? `<span class="a">${esc(m.age)}</span>` : ""}${x.cap ? `<span class="c">${esc(x.cap)}</span>` : ""}</span></button>`;
  }
  function groupHtml(card, host, g, list, first) {
    const st = S(card), sel = st.sel && st.sel.key === g.key ? st.sel.ids : null, cov = P().cover(list);
    if (!list.length && !first) return "";
    const add = first && card._phBtn ? card._phBtn(g.key, g.label || "", "📷 Add Photo").replace('class="phbtn"', 'class="phbtn ptl-b"') : "";
    const ba = list.length >= 2 ? (sel ? `<button type="button" class="ptl-b on" data-ptl-cmp="${esc(g.key)}" ${sel.length === 2 ? "" : "disabled"}>↔️ Compare</button><button type="button" class="ptl-b" data-ptl-cancel="1">Cancel</button>` : `<button type="button" class="ptl-b" data-ptl-ba="${esc(g.key)}">↔️ Before &amp; After</button>`) : "";
    const head = `<div class="ptl-h"><h3 aria-level="3">${esc(g.label || "Photos")} <span class="ptl-n">· ${list.length} ${list.length === 1 ? "Photo" : "Photos"}</span></h3>${add}${ba}</div>`;
    const tip = sel ? `<p class="ptl-tip" aria-live="polite">${sel.length === 2 ? "Two photos picked: tap Compare." : `Pick ${2 - sel.length} ${sel.length ? "more photo" : "photos"} to compare.`}</p>` : "";
    const body = list.length ? `<div class="ptl-grid">${list.map((x) => tile(card, g, x, sel, cov && x.id === cov.id)).join("")}</div>` : `<div class="ptl-empty">No photos yet. Add one now and every photo after it builds the timeline.</div>`;
    return `<div class="ptl-g" data-ptl-g="${esc(g.key)}">${head}${tip}${body}</div>`;
  }
  async function load(card, keys, force) {
    const st = S(card), p = P();
    if (st.rev !== ver()) { st.lists.clear(); st.rev = ver(); }
    // (a read started before a change never lands after it: its result is kept only while the photos are as they were)
    const v = st.rev;
    await Promise.all(keys.map(async (k) => { if (!force && st.lists.has(k)) return; let l; try { l = order(await p.list(k)); } catch (e) { l = []; } if (st.rev === v && ver() === v) st.lists.set(k, l); }));
    if (ver() !== v) return load(card, keys, force);
  }
  function paint(card, host) {
    const st = S(card), gs = groupsOf(host);
    const html = gs.map((g, i) => groupHtml(card, host, g, st.lists.get(g.key) || [], i === 0)).join("");
    if (host._ptlHtml !== html) {
      host._ptlHtml = html; host.innerHTML = html;
      // its heading, drawn after the page: the app's heading pass puts it under the page's title (no level skipped; test1931)
      const A = window.ARC || {}, lv = (A.APP && A.APP.headLevels) || (A.ISOAPP && A.ISOAPP.headLevels);
      if (lv) { try { lv(card.shadowRoot); } catch (e) { /* levels only */ } }
    }
    // thumbnails not made yet: drawn once they are
    gs.forEach((g) => (st.lists.get(g.key) || []).forEach((x) => { const p = P(); if (p.thumbNow && p.thumbNow(x, 480) === undefined) p.thumb(x, 480).then(() => { if (host.isConnected) paint(card, host); }); }));
    if (!host._ptlBound) { host._ptlBound = true; host.addEventListener("click", (e) => onClick(card, host, e)); }
  }
  function css(card) { const r = card.shadowRoot; if (r && !r.getElementById("ptlcss")) { const s = document.createElement("style"); s.id = "ptlcss"; s.textContent = CSS; r.appendChild(s); } }
  // called after each render (from the card's _phFill)
  function fill(card, force) {
    const r = card && card.shadowRoot, p = P();
    if (!r || !p || !p.available()) return;
    const hosts = [...r.querySelectorAll("[data-ptl]")], st = S(card);
    css(card);
    if (st.el && st.el.parentNode !== r) r.appendChild(st.el); // (a redraw replaced the page: the open viewer stays)
    if (!hosts.length) return;
    const keys = [...new Set(hosts.flatMap((h) => groupsOf(h).map((g) => g.key)))];
    const ready = keys.every((k) => st.lists.has(k)) && st.rev === ver() && !force;
    if (ready) { hosts.forEach((h) => paint(card, h)); return; }
    load(card, keys, force).then(() => hosts.forEach((h) => { if (h.isConnected) paint(card, h); }));
  }
  const hostFor = (card, key) => [...card.shadowRoot.querySelectorAll("[data-ptl]")].find((h) => groupsOf(h).some((g) => g.key === key));
  const groupFor = (card, key) => { const h = hostFor(card, key); return (h && groupsOf(h).find((g) => g.key === key)) || { key, label: "" }; };
  // after a change: reload that key, repaint the timeline and the card's own thumbnails (the cover)
  async function changed(card, key) {
    const st = S(card), p = P();
    p.rev = (p.rev || 0) + 1; st.lists.clear(); st.rev = ver();
    await load(card, [...new Set([key, ...[...card.shadowRoot.querySelectorAll("[data-ptl]")].flatMap((h) => groupsOf(h).map((g) => g.key))])], true);
    if (card._phNewest) delete card._phNewest[key];
    if (card._phFill) card._phFill(); else fill(card);
    if (st.view && st.view.key === key) { const l = st.lists.get(key) || []; if (!l.length) close(card); else { st.view.i = Math.min(st.view.i, l.length - 1); const j = l.findIndex((x) => x.id === st.view.id); if (j >= 0) st.view.i = j; st.view.id = l[st.view.i].id; draw(card); } }
  }
  function onClick(card, host, e) {
    const b = e.target.closest && e.target.closest("[data-ptl-open], [data-ptl-ba], [data-ptl-cmp], [data-ptl-cancel]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const st = S(card);
    if (b.dataset.ptlBa) { st.sel = { key: b.dataset.ptlBa, ids: [] }; paint(card, host); return; }
    if (b.dataset.ptlCancel) { st.sel = null; paint(card, host); return; }
    if (b.dataset.ptlCmp) { const l = st.lists.get(b.dataset.ptlCmp) || []; const pr = st.sel && pair(l, st.sel.ids); if (pr) { st.cmp = { key: b.dataset.ptlCmp, a: pr[0].id, b: pr[1].id, mode: "side", pos: 50 }; st.view = null; draw(card); } return; }
    const key = b.dataset.ptlKey, id = +b.dataset.ptlOpen, l = st.lists.get(key) || [];
    if (st.sel && st.sel.key === key) { st.sel.ids = pick(st.sel.ids, id); paint(card, host); return; }
    const i = l.findIndex((x) => x.id === id); if (i < 0) return;
    st.cmp = null; st.view = { key, i, id, del: false, cap: null, from: b }; draw(card);
  }
  function close(card) {
    const st = S(card), from = st.view && st.view.from;
    st.view = null; st.cmp = null;
    if (st.el) { st.el.remove(); st.el = null; }
    try { if (from && from.isConnected) from.focus(); } catch (e) { /* gone */ }
  }
  // Android Back / Escape: closes the viewer or the comparison first (true when it did)
  function back(card) { const st = card && card._ptl; if (st && (st.view || st.cmp)) { if (st.view && st.view.cap != null) { st.view.cap = null; draw(card); return true; } close(card); return true; } if (st && st.sel) { st.sel = null; fill(card); return true; } return false; }
  function shell(card) {
    const st = S(card); let el = st.el;
    if (el) return el;
    el = st.el = document.createElement("div");
    el.className = "ptlv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.tabIndex = -1;
    let x0 = null;
    el.addEventListener("touchstart", (e) => { x0 = e.target.closest && e.target.closest("input") ? null : e.touches[0].clientX; }, { passive: true });
    el.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50 && st.view && st.view.cap == null) step(card, dx < 0 ? 1 : -1); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); back(card); }
      else if (st.view && st.view.cap == null && e.key === "ArrowRight") step(card, 1);
      else if (st.view && st.view.cap == null && e.key === "ArrowLeft") step(card, -1);
    });
    el.addEventListener("input", (e) => { if (e.target.id === "ptlpos" && st.cmp) { st.cmp.pos = +e.target.value; const top = el.querySelector(".sl .top"), ln = el.querySelector(".sl .lineV"); if (top) top.style.clipPath = `inset(0 0 0 ${st.cmp.pos}%)`; if (ln) ln.style.left = `${st.cmp.pos}%`; } else if (e.target.id === "ptlcap" && st.view) st.view.cap = e.target.value; });
    el.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-v]"); e.stopPropagation(); if (b && !b.disabled) act(card, b.dataset.v, b); });
    card.shadowRoot.appendChild(el);
    return el;
  }
  function step(card, d) { const st = S(card), v = st.view; if (!v) return; const l = st.lists.get(v.key) || []; if (l.length < 2) return; v.i = (v.i + d + l.length) % l.length; v.id = l[v.i].id; v.del = false; draw(card); }
  function draw(card) {
    const st = S(card);
    if (!st.view && !st.cmp) { close(card); return; }
    const el = shell(card), act0 = card.shadowRoot.activeElement, had = act0 && el.contains(act0) ? act0.dataset.v || act0.id : null;
    if (st.view) {
      const v = st.view, l = st.lists.get(v.key) || [], x = l[v.i];
      if (!x) { close(card); return; }
      const g = groupFor(card, v.key), m = metaOf(g, x), cov = P().cover(l), isCov = cov && cov.id === x.id;
      el.setAttribute("aria-label", "Photo");
      el.innerHTML = `<div class="vb"><div class="t"><b>${esc(m.date)}</b><small>${esc([m.age, `${v.i + 1} Of ${l.length}`].filter(Boolean).join(" · "))}</small></div><button data-v="close" aria-label="Close">✕</button></div>
        <div class="vi">${P().validData(x.data) ? `<img src="${esc(x.data)}" alt="${esc(x.cap || `Photo ${v.i + 1} Of ${l.length}`)}">` : ""}</div>
        ${v.cap != null ? `<div class="ce"><input id="ptlcap" maxlength="${P().CAP_LEN || 140}" value="${esc(v.cap)}" placeholder="Add A Caption" aria-label="Caption" autocomplete="off"><button data-v="capsave">Save</button><button data-v="capcancel">Cancel</button></div>` : x.cap ? `<div class="cap">${esc(x.cap)}</div>` : ""}
        <div class="vb vacts"><button data-v="prev" aria-label="Previous Photo" ${l.length < 2 ? "disabled" : ""}>‹</button><button data-v="cover" ${isCov ? "disabled" : ""}>${isCov ? "⭐ Cover Photo" : "⭐ Set As Cover"}</button><button data-v="cap">✏️ ${x.cap ? "Edit Caption" : "Add Caption"}</button><button data-v="del" class="${v.del ? "arm" : ""}">${v.del ? "Tap Again To Delete" : "🗑️ Delete"}</button><button data-v="next" aria-label="Next Photo" ${l.length < 2 ? "disabled" : ""}>›</button></div>`;
      if (v.cap != null && had !== "ptlcap") { const i = el.querySelector("#ptlcap"); if (i) { i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) { /* fine */ } } return; }
    } else {
      const c = st.cmp, l = st.lists.get(c.key) || [], a = l.find((x) => x.id === c.a), b = l.find((x) => x.id === c.b);
      if (!a || !b) { close(card); return; }
      const g = groupFor(card, c.key), ma = metaOf(g, a), mb = metaOf(g, b), ap = apartText(a.at, b.at);
      const lab = (m, w) => `<b>${w}</b>${esc(m.date)}${m.age ? `<br>${esc(m.age)}` : ""}`;
      el.setAttribute("aria-label", "Before And After");
      const views = c.mode === "slider"
        ? `<div class="sl"><div class="box"><img src="${esc(a.data)}" alt="Before: ${esc(ma.date)}"><img class="top" src="${esc(b.data)}" alt="After: ${esc(mb.date)}" style="clip-path: inset(0 0 0 ${c.pos}%)"><span class="lineV" style="left:${c.pos}%"></span></div><input type="range" id="ptlpos" min="0" max="100" value="${c.pos}" aria-label="Slide Between Before And After"><div class="lbs"><span>${lab(ma, "Before")}</span><span style="text-align:right">${lab(mb, "After")}</span></div></div>`
        : `<div class="cmp"><div class="side"><div class="box"><img src="${esc(a.data)}" alt="Before: ${esc(ma.date)}"></div><div class="lb">${lab(ma, "Before")}</div></div><div class="side"><div class="box"><img src="${esc(b.data)}" alt="After: ${esc(mb.date)}"></div><div class="lb">${lab(mb, "After")}</div></div></div>`;
      el.innerHTML = `<div class="vb"><div class="t"><b>Before &amp; After</b><small>${esc(g.label || "")}</small></div><button data-v="close" aria-label="Close">✕</button></div>
        <div class="vb" style="justify-content:center"><span class="seg" role="group" aria-label="View"><button data-v="side" aria-pressed="${c.mode !== "slider"}">Side By Side</button><button data-v="slider" aria-pressed="${c.mode === "slider"}">Slider</button></span></div>
        ${views}<div class="apart">${esc(ap)}</div>
        <div class="vb vacts"><button data-v="swap">⇄ Swap Photos</button><button data-v="share" ${st.busy ? "disabled" : ""}>${st.busy ? "⏳ Making Image…" : "📤 Share"}</button></div>`;
    }
    // two wide photos: one above the other (side by side they'd be thin strips on a phone held upright)
    const cmp = el.querySelector(".cmp");
    if (cmp) { const ims = [...cmp.querySelectorAll("img")], set = () => { if (ims.every((i) => i.naturalWidth)) cmp.classList.toggle("stack", ims.every((i) => i.naturalWidth > i.naturalHeight)); }; ims.forEach((i) => { if (!i.complete) i.addEventListener("load", set, { once: true }); }); set(); }
    const f = had && el.querySelector(`[data-v="${had}"]:not([disabled])`);
    try { (f || el).focus(); } catch (e) { /* fine */ }
  }
  async function act(card, v, btn) {
    const st = S(card), p = P();
    if (v === "close") { close(card); return; }
    if (st.cmp) {
      const c = st.cmp;
      if (v === "side" || v === "slider") { c.mode = v; draw(card); return; }
      if (v === "swap") { [c.a, c.b] = [c.b, c.a]; draw(card); return; }
      if (v === "share") { await share(card); return; }
      return;
    }
    const w = st.view; if (!w) return;
    const l = st.lists.get(w.key) || [], x = l[w.i]; if (!x) return;
    if (v === "prev") step(card, -1);
    else if (v === "next") step(card, 1);
    else if (v === "cap") { w.cap = x.cap || ""; draw(card); }
    else if (v === "capcancel") { w.cap = null; draw(card); }
    else if (v === "capsave") {
      const inp = st.el && st.el.querySelector("#ptlcap"), was = x.cap || "", now = p.cleanCap(inp ? inp.value : w.cap);
      w.cap = null;
      if (now === was) { draw(card); toast(card, "✅ Caption Unchanged"); return; }
      try {
        await p.setMeta(x.id, { cap: now }); await changed(card, w.key);
        toast(card, now ? "✅ Caption Saved" : "✅ Caption Removed", async () => { try { await p.setMeta(x.id, { cap: was }); await changed(card, w.key); toast(card, "↩️ Caption Put Back"); } catch (e) { toast(card, `⚠️ Couldn't Undo: ${(e && e.message) || e}`); } });
      } catch (e) { draw(card); toast(card, `⚠️ Couldn't Save The Caption: ${(e && e.message) || e}`); }
    } else if (v === "cover") {
      const before = l.find((o) => o.cover);
      try {
        await p.setMeta(x.id, { cover: true }); await changed(card, w.key);
        toast(card, "✅ Cover Photo Set", async () => { try { if (before) await p.setMeta(before.id, { cover: true }); else await p.setMeta(x.id, { cover: false }); await changed(card, w.key); toast(card, "↩️ Cover Put Back"); } catch (e) { toast(card, `⚠️ Couldn't Undo: ${(e && e.message) || e}`); } });
      } catch (e) { toast(card, `⚠️ Couldn't Set The Cover: ${(e && e.message) || e}`); }
    } else if (v === "del") {
      if (!w.del) { w.del = true; (card._armAt = card._armAt || {}).ptldel = performance.now(); draw(card); clearTimeout(st.delT); st.delT = setTimeout(() => { if (st.view === w && w.del) { w.del = false; draw(card); } }, 4000); return; }
      if (card._armFresh && card._armFresh("ptldel")) return; // the second half of a double tap is not the confirm (Duet E13 #3)
      if (st.busy) return;
      st.busy = true;
      const rec = p.out(x);
      try { await p.remove(x.id); }
      catch (e) { st.busy = false; w.del = false; draw(card); toast(card, `⚠️ Couldn't Delete The Photo: ${(e && e.message) || e}`); return; }
      st.busy = false; w.del = false; w.id = null;
      await changed(card, w.key);
      toast(card, "✅ Photo Deleted", async () => { try { const n = await p.restore([rec]); await changed(card, rec.key); toast(card, n ? "↩️ Photo Put Back" : "⚠️ The Photo Couldn't Be Put Back"); } catch (e) { toast(card, `⚠️ Couldn't Put The Photo Back: ${(e && e.message) || e}`); } });
    }
  }
  async function share(card) {
    const st = S(card), c = st.cmp; if (!c || st.busy) return;
    const l = st.lists.get(c.key) || [], a = l.find((x) => x.id === c.a), b = l.find((x) => x.id === c.b);
    if (!a || !b) return;
    const h = hostFor(card, c.key), g = groupFor(card, c.key), ma = metaOf(g, a), mb = metaOf(g, b);
    const brand = (h && h.dataset.ptlBrand) || "Siphon", name = g.label || (h && h.dataset.ptlName) || "", sub = g.sub || (h && h.dataset.ptlSub) || "";
    st.busy = true; draw(card);
    try {
      const b64 = await png({ name, sub: sub ? `Before & After · ${sub}` : "Before & After", brand, apart: apartText(a.at, b.at), a: { date: ma.date, age: ma.age }, b: { date: mb.date, age: mb.age } }, [a, b]);
      const file = `${brand.toLowerCase()}-before-after-${ymd(b.at) || "photo"}.png`;
      const msg = await sharePng(b64, file, `${name || brand}: Before & After`);
      toast(card, msg === "Not Shared" ? "Not Shared" : `✅ ${msg}`);
    } catch (e) { toast(card, `⚠️ Couldn't Make The Image: ${(e && e.message) || e}`); }
    st.busy = false; if (st.cmp) draw(card);
  }

  const api = { fill, back, close, sizeText, sizeNote, ageText, apartText, howLong, fmtDate, ymd, order, pick, pair, contain, layout, png, CSS, _act: act, _draw: draw };
  ARC.photoTL = api;
  // an app that loads the timeline keeps every photo (no 12-a-key drop of the oldest: ARC.photos.keepAll)
  if (ARC.photos) ARC.photos.keepAll = true;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
