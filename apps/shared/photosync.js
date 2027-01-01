// Photo sync: the three apps' photos in Home Assistant's media folder, shown on the dashboard's App tabs
// (docs/launch/roomapps-photosync.md). One file for everyone:
//   - Siphon (app/scripts/copy-card.js -> www/card/photosync.js), Corkbark and Leaflitter (inside their test-build link.js,
//     their own configure.js and build.js scripts): during a Sync with Home Assistant, photos Home
//     Assistant doesn't have go up, photos only Home Assistant has come down, and a photo deleted on one side since the
//     last photo sync is deleted on the other (PhotoSync.run).
//   - the dashboard add-on dist/app-look.js (build/applook-*.json): a `layout: "app"` card draws Home Assistant's photos
//     beside the browser's own (PhotoSync.mergedStore for Siphon's and Leaflitter's cards, PhotoSync.client for Corkbark's frame).
// Where: Home Assistant's local media, media-source://media_source/local/onemoretank/<app>/ (app: siphon | corkbark |
// leaflitter). No list file: each photo's file name says what it belongs to (nameOf / parseName):
//   <record id>__<at>.jpg              the record's own photos (a tank, an animal, a colony); <at> is the photo's own time (ms)
//   <record id>.<kind>.<sub id>__<at>.jpg   a part of it (Siphon: row = a livestock row, plant; Leaflitter: row = a log entry)
//   <log id>.entry__<at>.jpg           Siphon's Health Log case photos
//   ...__<at>__cover.jpg               the photo picked as the cover when it isn't the newest (the newest is the cover otherwise)
// Ids keep A-Z a-z 0-9 and "-"; any other character is "=" and its two hex digits (UTF-8), so a name never holds "~", "..",
// "/" or "__" of its own (Home Assistant refuses the first three).
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PhotoSync = api;
})(typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : null, function (root) {
  "use strict";
  const FOLDER = "onemoretank";
  // each app: the key kind of its main record, the prefix its keys put before the record id, its name
  const APPS = {
    siphon: { main: "tank", prefix: "", name: "Siphon" },
    corkbark: { main: "animal", prefix: "", name: "Corkbark" },
    leaflitter: { main: "tank", prefix: "iso-", name: "Leaflitter" },
  };
  const MAX_SIDE = 1600, QUALITY = 0.8, PER_RUN = 20;
  const UPLOAD = "/api/media_source/local_source/upload";

  // ---------- names ----------
  const utf8 = (s) => (typeof TextEncoder !== "undefined" ? [...new TextEncoder().encode(s)] : [...unescape(encodeURIComponent(s))].map((c) => c.charCodeAt(0)));
  const fromUtf8 = (bytes) => (typeof TextDecoder !== "undefined" ? new TextDecoder().decode(new Uint8Array(bytes)) : decodeURIComponent(escape(String.fromCharCode(...bytes))));
  function enc(seg) {
    let out = "";
    for (const ch of String(seg)) {
      if (/^[A-Za-z0-9-]$/.test(ch)) out += ch;
      else for (const b of utf8(ch)) out += "=" + b.toString(16).toUpperCase().padStart(2, "0");
    }
    return out;
  }
  function dec(s) {
    if (!/^(?:[A-Za-z0-9-]|=[0-9A-F]{2})+$/.test(s)) return null;
    const bytes = []; let out = "";
    const flush = () => { if (bytes.length) { out += fromUtf8(bytes); bytes.length = 0; } };
    for (let i = 0; i < s.length;) {
      if (s[i] === "=") { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 3; } else { flush(); out += s[i]; i++; }
    }
    flush();
    return out;
  }
  // the part of a file name before __<at>: from a photo key (null when the key isn't one this app syncs)
  function stemOf(app, key) {
    const A = APPS[app]; if (!A || typeof key !== "string") return null;
    const parts = key.split(":");
    if (parts.length < 2 || parts.length > 3 || parts.some((p) => !p) || !/^[a-z]+$/.test(parts[0])) return null;
    let a = parts[1];
    if (A.prefix) { if (!a.startsWith(A.prefix) || a.length === A.prefix.length) return null; a = a.slice(A.prefix.length); }
    if (parts.length === 2) return parts[0] === A.main ? enc(a) : `${enc(a)}.${parts[0]}`;
    return `${enc(a)}.${parts[0]}.${enc(parts[2])}`;
  }
  function keyOfStem(app, stem) {
    const A = APPS[app]; if (!A || typeof stem !== "string") return null;
    const p = stem.split(".");
    const a = dec(p[0]); if (a == null || a === "") return null;
    if (p.length === 1) return `${A.main}:${A.prefix}${a}`;
    if (!/^[a-z]+$/.test(p[1]) || (p.length === 2 && p[1] === A.main)) return null;
    if (p.length === 2) return `${p[1]}:${A.prefix}${a}`;
    if (p.length !== 3) return null;
    const b = dec(p[2]); if (b == null || b === "") return null;
    return `${p[1]}:${A.prefix}${a}:${b}`;
  }
  const okAt = (at) => Number.isInteger(+at) && +at > 0 && String(+at).length <= 15;
  function nameOf(app, x) {
    if (!x || !okAt(x.at)) return null;
    const s = stemOf(app, x.key); if (!s) return null;
    return `${s}__${+x.at}${x.cover ? "__cover" : ""}.jpg`;
  }
  const NAME_RE = /^([A-Za-z0-9=.-]+)__(\d{1,15})(__cover)?\.jpe?g$/i;
  function parseName(app, name) {
    const m = NAME_RE.exec(String(name || "")); if (!m || /\.\./.test(m[1])) return null;
    const key = keyOfStem(app, m[1]); if (!key || !okAt(m[2])) return null;
    return { key, at: +m[2], cover: !!m[3], name: String(name) };
  }
  const folderId = (app) => `media-source://media_source/local/${FOLDER}/${app}`;
  const mediaPath = (app, name) => `/media/local/${FOLDER}/${app}/${name}`;
  // a signed link to one of these photos (Home Assistant's auth/sign_path), the only kind of link the dashboard draws
  const SIGNED_RE = /^(?:https?:\/\/[A-Za-z0-9.:[\]-]+)?\/media\/local\/onemoretank\/(?:siphon|corkbark|leaflitter)\/[A-Za-z0-9=._-]+\?authSig=[A-Za-z0-9._-]+$/;
  const isSigned = (u) => typeof u === "string" && SIGNED_RE.test(u);

  // ---------- sizes ----------
  // the size a photo is sent at: the long side at most `max` (1600 px), never enlarged
  function fitSize(w, h, max = MAX_SIDE) {
    w = +w; h = +h;
    if (!(w > 0) || !(h > 0)) return { w: 0, h: 0 };
    const k = Math.min(1, max / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  }
  const DATA_RE = /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/;
  const isData = (d) => typeof d === "string" && DATA_RE.test(d);
  // a photo as it is sent: a JPEG at most 1600 px on its long side (a JPEG already that small goes as it is; anything
  // else is drawn again at JPEG quality 0.8). Browser only (an Image and a canvas).
  async function prepare(data, max = MAX_SIDE) {
    if (!isData(data)) throw new Error("That Isn't A Photo");
    if (typeof Image === "undefined" || typeof document === "undefined") { if (/^data:image\/jpeg/.test(data)) return data; throw new Error("This Device Can't Shrink Photos"); }
    const img = await new Promise((res, rej) => { const im = new Image(), to = setTimeout(() => rej(new Error("Can't Read That Photo")), 15000); im.onload = () => { clearTimeout(to); res(im); }; im.onerror = () => { clearTimeout(to); rej(new Error("Can't Read That Photo")); }; im.src = data; });
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height, { w, h } = fitSize(w0, h0, max);
    if (!w) throw new Error("Can't Read That Photo");
    if (/^data:image\/jpeg/.test(data) && w === w0 && h === h0) return data;
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h);
    const out = c.toDataURL("image/jpeg", QUALITY);
    if (!/^data:image\/jpeg;base64,/.test(out)) throw new Error("This Device Couldn't Shrink That Photo");
    return out;
  }
  const b64Of = (data) => (DATA_RE.exec(data) || [])[2] || "";

  // ---------- what a sync does (pure) ----------
  const idOf = (x) => `${x.key}|${+x.at}`;
  // the cover as the file names keep it: a picked cover that isn't its key's newest photo (the newest is the cover anyway)
  function effective(list) {
    const newest = new Map();
    for (const x of list) if (!newest.has(x.key) || +x.at > newest.get(x.key)) newest.set(x.key, +x.at);
    return list.map((x) => ({ ...x, c: !!x.cover && +x.at !== newest.get(x.key) }));
  }
  // phone: [{key, at, cover, ...}]; ha: [{key, at, cover, name}]; base: {id: cover} from the last photo sync (null: none)
  // -> { upload, download, removeHA, removePhone, renameHA [{p, h}], coverPhone [{p, cover}], dupes (extra HA files of one
  //      photo), keep {id: cover}, held {ha, phone} }
  // Safety: a photo is deleted on one side only when the last photo sync saw it on both sides and the other side has lost
  // it since. A first sync (no base) never deletes. When one side has lost every photo, or more than 5 and more than a
  // third of the ones the last sync saw, nothing is deleted: they are copied back instead (a wiped folder or phone).
  // gone: {id: when} photos deleted on this phone on purpose (noteGone): always removed from Home Assistant, never copied
  // back, and never counted as a wipe (deleting the phone's only photo looked like a wiped phone: Corkbark, Jan 2027).
  function plan({ phone = [], ha = [], base = null, gone = null }) {
    const P = new Map(), H = new Map(), out = { upload: [], download: [], removeHA: [], removePhone: [], renameHA: [], coverPhone: [], dupes: [], keep: {}, held: { ha: 0, phone: 0 } };
    for (const p of effective(phone)) { const id = idOf(p); if (!P.has(id)) P.set(id, p); }
    for (const h of effective(ha)) {
      const id = idOf(h), had = H.get(id);
      if (!had) { H.set(id, h); continue; }
      // two files for one photo (a rename cut short): the one that agrees with the phone stays
      const p = P.get(id), keepNew = p ? h.c === p.c && had.c !== p.c : false;
      if (keepNew) { out.dupes.push(had); H.set(id, h); } else out.dupes.push(h);
    }
    const B = base && typeof base === "object" ? base : null, nb = B ? Object.keys(B).length : 0;
    const G = gone && typeof gone === "object" ? gone : {}, isGone = (id) => Object.prototype.hasOwnProperty.call(G, id);
    const goneHA = [], gonePh = [];
    for (const id of new Set([...P.keys(), ...H.keys()])) {
      const p = P.get(id), h = H.get(id), inBase = !!B && Object.prototype.hasOwnProperty.call(B, id), b = inBase ? !!B[id] : undefined;
      if (p && h) {
        if (p.c === h.c) out.keep[id] = p.c;
        else if (inBase && b === p.c) out.coverPhone.push({ p, cover: h.c, id }); // changed in Home Assistant
        else out.renameHA.push({ p, h, id }); // changed on the phone (or both: the phone's pick wins)
      } else if (p) { if (inBase) goneHA.push(p); else out.upload.push(p); }
      else if (isGone(id)) out.removeHA.push(h); // deleted on this phone: it goes from Home Assistant too
      else if (inBase) gonePh.push(h); else out.download.push(h);
    }
    const tooMany = (n, sideCount) => n > 0 && (sideCount === 0 || (n > 5 && n * 3 > nb));
    if (tooMany(goneHA.length, H.size)) { out.held.ha = goneHA.length; out.upload.push(...goneHA); } else out.removePhone.push(...goneHA);
    if (tooMany(gonePh.length, P.size)) { out.held.phone = gonePh.length; out.download.push(...gonePh); } else out.removeHA.push(...gonePh);
    // newest first: the photos people look at first go first
    for (const k of ["upload", "download"]) out[k].sort((a, b) => b.at - a.at);
    return out;
  }

  // ---------- words ----------
  const ph = (n) => `${n} ${n === 1 ? "Photo" : "Photos"}`;
  // what went wrong, in words for a toast or the Sync screen (Title Case: they sit in labels)
  function why(e) {
    const st = e && (e.status || (e.response && e.response.status));
    const code = e && (e.code || (e.error && e.error.code));
    if (st === 401 || st === 403 || code === "unauthorized") return "Home Assistant Only Takes Photos From An Admin User";
    if (st === 404 || code === "unknown_command") return "Home Assistant Has No Media Folder (Media Source Is Off)";
    if (st === 413) return "The Photo Is Too Big For Home Assistant";
    if (st === 400) return "Home Assistant Refused The Photo";
    if (st >= 500) return "Home Assistant Couldn't Save It In Its Media Folder";
    const m = String((e && (e.message || (e.error && e.error.message))) || e || "").replace(/[.!?\s]+$/, "");
    if (/timed? ?out|network|failed to fetch|offline|unreachable|connect/i.test(m)) return "Can't Reach Home Assistant";
    return m ? m.replace(/(^|\s)([a-z])/g, (x, s, c) => s + c.toUpperCase()) : "No Answer From Home Assistant";
  }
  // one line for the Sync result: "📷 2 Photos Sent, 1 Received" · "📷 3 Photos Not Sent: …" · "" when nothing happened
  function summary(r) {
    if (!r) return "";
    if (r.error) return `📷 Photos Not Synced: ${r.error}`;
    const done = [[r.sent, "Sent"], [r.got, "Received"], [(r.removedHA || 0) + (r.removedPhone || 0), "Removed"]].filter(([n]) => n > 0);
    const out = [];
    if (done.length) out.push(`📷 ${ph(done[0][0])} ${done[0][1]}${done.slice(1).map(([n, w]) => `, ${n} ${w}`).join("")}`);
    const f = r.failed || [], fails = (op) => f.filter((x) => x.op === op);
    for (const [op, w] of [["upload", "Not Sent"], ["download", "Not Received"], ["remove", "Not Removed"]]) {
      const l = fails(op); if (l.length) out.push(`📷 ${ph(l.length)} ${w}: ${l[0].why}`);
    }
    if (r.held && r.held.ha) out.push(`📷 ${ph(r.held.ha)} Missing In Home Assistant: Sent Again, Nothing Deleted On This Phone`);
    if (r.held && r.held.phone) out.push(`📷 ${ph(r.held.phone)} Missing On This Phone: Copied Back, Nothing Deleted In Home Assistant`);
    if (r.later) out.push(`📷 ${ph(r.later)} More Next Sync`);
    return out.join(" · ");
  }

  // ---------- Home Assistant (a websocket call and the upload) ----------
  // the photos in the app's folder; [] while the folder doesn't exist yet. call(msg): a websocket call.
  async function browse(call, app) {
    let r;
    try { r = await call({ type: "media_source/browse_media", media_content_id: folderId(app) }); }
    catch (e) {
      const m = String((e && (e.message || (e.error && e.error.message))) || "");
      if (/does not exist|not found/i.test(m) && !/unknown command/i.test(m)) return [];
      throw e;
    }
    const kids = r && Array.isArray(r.children) ? r.children : [];
    return kids.filter((k) => k && !k.can_expand).map((k) => parseName(app, k.title || String(k.media_content_id || "").split("/").pop())).filter(Boolean);
  }
  async function remove(call, app, name) {
    try { await call({ type: "media_source/local_source/remove", media_content_id: `${folderId(app)}/${name}` }); }
    catch (e) { if ((e && (e.code === "not_found" || (e.error && e.error.code === "not_found"))) || /does not exist/i.test(String(e && e.message))) return; throw e; }
  }
  const httpErr = (status, text) => { const e = new Error(text || `Home Assistant Answered ${status}`); e.status = status; return e; };
  // the phone's requests (Capacitor's native HTTP, so no browser rules get in the way): auth() -> {base, access}
  function capHttp(CapHttp, auth, timeout = 30000) {
    const req = (o) => CapHttp.request({ connectTimeout: timeout, readTimeout: timeout, ...o });
    const path = (app, name) => mediaPath(app, encodeURIComponent(name));
    return {
      async upload(app, name, data) {
        const a = auth();
        const r = await req({ url: a.base + UPLOAD, method: "POST", headers: { Authorization: `Bearer ${a.access}`, "Content-Type": "multipart/form-data" }, dataType: "formData",
          data: [{ type: "string", key: "media_content_id", value: folderId(app) }, { type: "base64File", key: "file", value: b64Of(data), fileName: name, contentType: "image/jpeg" }] });
        if (!r || r.status !== 200) throw httpErr(r ? r.status : 0);
      },
      async fetchData(app, name) {
        const a = auth();
        const r = await req({ url: a.base + path(app, name), method: "GET", headers: { Authorization: `Bearer ${a.access}` }, responseType: "blob" });
        if (!r || r.status !== 200) throw httpErr(r ? r.status : 0);
        const d = `data:image/jpeg;base64,${String(r.data || "").replace(/\s+/g, "")}`;
        if (!isData(d)) throw new Error("Home Assistant Sent Something That Isn't A Photo");
        return d;
      },
    };
  }

  // ---------- the phone's photo stores ----------
  // Siphon and Leaflitter: ARC.photos (IndexedDB, with the photo files the app's photokeeper.js keeps). keep(key): which
  // keys this app syncs. Downloads go in through restore (it keeps the photo's own time, so both sides know it as one).
  function arcStore(P, app, keep = () => true) {
    const ok = (k) => P.validKey(k) && keep(k) && !!stemOf(app, k);
    return {
      async list() { const l = typeof P.index === "function" ? await P.index() : (await P.all()).map((x) => ({ id: x.id, key: x.key, at: x.at, cover: x.cover })); return l.filter((x) => ok(x.key)).map((x) => ({ key: x.key, at: +x.at, cover: !!x.cover, ref: x.id })); },
      async data(p) { const x = typeof P.get === "function" ? await P.get(p.ref) : (await P.all()).find((y) => y.id === p.ref); if (!x || !x.data) throw new Error("That Photo Is Gone From This Phone"); return x.data; },
      async add(h, data) { if (!ok(h.key)) throw new Error("That Photo Has Nowhere To Go"); const n = await P.restore([{ key: h.key, at: h.at, data, ...(h.cover ? { cover: true } : {}) }]); if (!n && !(await this.has(h))) throw new Error((P.lastRestore && P.lastRestore.tooBig) ? "The Photo Is Too Big" : "This Phone Didn't Keep The Photo"); },
      async has(h) { return (await this.list()).some((x) => x.key === h.key && x.at === +h.at); },
      async remove(list) { if (list.length) await P.removeMany(list.map((x) => x.ref)); },
      async setCover(p, cover) { if (typeof P.setMeta === "function") await P.setMeta(p.ref, { cover: !!cover }); },
    };
  }
  // Corkbark: rstore.js (photo-<id>.<at>.txt files and an index per animal). ids(): the animals' ids.
  function corkStore(db, ids) {
    const key = (id) => `animal:${id}`, idOf2 = (k) => k.slice(7);
    return {
      async list() {
        const out = [];
        for (const id of ids()) { if (!/^[\w-]{1,120}$/.test(id)) continue; for (const e of await db.photoList(id)) out.push({ key: key(id), at: +e.at, cover: !!e.cover, legacy: !!e.legacy }); }
        return out;
      },
      async data(p) { const d = await db.photoData(idOf2(p.key), p.at); if (!d) throw new Error("That Photo Is Gone From This Phone"); return d; },
      async add(h, data) { await db.putPhoto(idOf2(h.key), data, h.at, !!h.cover); },
      async remove(list) { for (const p of list) { const id = idOf2(p.key); if (await db.removePhoto(id, p.at)) await db.purgePhoto(id, p.at, p.legacy); } },
      async setCover(p, cover) { if (cover) await db.setCover(idOf2(p.key), p.at); else { const l = await db.photoList(idOf2(p.key)); if (l[0] && l[0].at !== p.at) await db.setCover(idOf2(p.key), l[0].at); } },
    };
  }

  // ---------- one photo sync (the phone) ----------
  // o: { app, call (websocket), http {upload(app, name, data), fetchData(app, name)}, store (arcStore / corkStore),
  //      state {read(), write(obj)} (the phone's photo-sync.json), haId (which Home Assistant: its address), prepare?, limit? }
  // -> { sent, got, removedHA, removedPhone, failed [{op, name, why}], held, later } or { error } (nothing changed)
  // It never throws: a photo that fails is said in the result and tried again next time; the records' sync is not touched.
  async function run(o) {
    const app = o.app, limit = o.limit || PER_RUN, prep = o.prepare || prepare;
    const r = { sent: 0, got: 0, removedHA: 0, removedPhone: 0, failed: [], held: { ha: 0, phone: 0 }, later: 0 };
    let ha, phone, st;
    try { st = await o.state.read(); } catch (e) { st = null; }
    if (st && st.off) return { off: true }; // turned off on this phone (setOff): Home Assistant isn't asked
    try { ha = await browse(o.call, app); } catch (e) { return { error: why(e) }; }
    try { phone = await o.store.list(); } catch (e) { return { error: `This Phone's Photos Couldn't Be Read (${why(e)})` }; }
    const base = st && st.v === 1 && st.ha === o.haId && st.ids && typeof st.ids === "object" ? st.ids : null;
    const gone = cleanGone(st && st.gone);
    const p = plan({ phone, ha, base, gone });
    r.held = p.held;
    const ids = { ...p.keep };
    // what the last sync knew and isn't settled now stays known (a delete that failed is tried again next time)
    const known = (id) => { if (base && Object.prototype.hasOwnProperty.call(base, id)) ids[id] = !!base[id]; };
    const fail = (op, name, e) => { r.failed.push({ op, name, why: why(e) }); };
    let ups = 0, downs = 0, stop = null;
    // a refusal that every photo would get (not an admin, no media folder): the rest aren't tried, they're said the same
    const fatal = (e) => { const s = e && (e.status || (e.response && e.response.status)); return s === 401 || s === 403 || s === 404 || (e && e.code === "unauthorized"); };
    const send = async (x, name) => { if (stop) throw stop; const data = await prep(await o.store.data(x)); try { await o.http.upload(app, name, data); } catch (e) { if (fatal(e)) stop = e; throw e; } };
    for (const x of p.upload) {
      const id = idOf(x), name = nameOf(app, { key: x.key, at: x.at, cover: x.c });
      if (ups >= limit) { r.later++; known(id); continue; }
      ups++;
      try { await send(x, name); ids[id] = x.c; r.sent++; } catch (e) { fail("upload", name, e); }
    }
    for (const { p: x, h, id } of p.renameHA) {
      const name = nameOf(app, { key: x.key, at: x.at, cover: x.c });
      if (ups >= limit) { r.later++; known(id); continue; }
      ups++;
      try { await send(x, name); ids[id] = x.c; await remove(o.call, app, h.name).catch(() => {}); } catch (e) { fail("upload", name, e); known(id); }
    }
    for (const x of p.download) {
      const id = idOf(x);
      if (downs >= limit) { r.later++; known(id); continue; }
      downs++;
      try { const data = await o.http.fetchData(app, x.name); await o.store.add({ key: x.key, at: x.at, cover: x.c }, data); ids[id] = x.c; r.got++; } catch (e) { fail("download", x.name, e); }
    }
    for (const { p: x, cover, id } of p.coverPhone) {
      try { await o.store.setCover(x, cover); ids[id] = cover; } catch (e) { known(id); }
    }
    const unsettled = new Set(); // deletes made on this phone that Home Assistant still has (tried again next time)
    for (const x of [...p.removeHA, ...p.dupes]) {
      const dupe = p.dupes.includes(x);
      try { await remove(o.call, app, x.name); if (!dupe) r.removedHA++; } catch (e) { if (!dupe) { fail("remove", x.name, e); known(idOf(x)); unsettled.add(idOf(x)); } }
    }
    if (p.removePhone.length) {
      try { await o.store.remove(p.removePhone); r.removedPhone += p.removePhone.length; } catch (e) { p.removePhone.forEach((x) => { fail("remove", nameOf(app, x), e); known(idOf(x)); }); }
    }
    // a delete is settled once Home Assistant doesn't have it (removed now, or never had it) or the phone has it again
    // (Undo); one noted while this sync ran is kept for the next
    try {
      await goneQueue(async () => {
        let cur = null; try { cur = await o.state.read(); } catch (e) { cur = null; }
        const now = cleanGone(cur && cur.gone), left = {};
        for (const id of Object.keys(now)) if (unsettled.has(id) || !Object.prototype.hasOwnProperty.call(gone, id) || now[id] !== gone[id]) left[id] = now[id];
        const out = { v: 1, ha: o.haId, ids, at: Date.now(), off: false };
        if (Object.keys(left).length) out.gone = left;
        await o.state.write(out);
      });
    } catch (e) { /* the next sync works it out again: nothing is deleted without a base */ }
    return r;
  }
  // ---------- deletes made on this phone ----------
  // photo-sync.json keeps `gone` {id: when}: the photos deleted on this phone, until a photo sync has them gone from Home
  // Assistant too. So a delete is always honoured, the phone's last photo included; with none noted, a phone that has lost
  // every photo (a wiped or restored phone) still gets them copied back. The apps' Home Assistant links note them (watchArc,
  // watchCork); the store builds have no photo sync and note nothing.
  const GONE_MAX = 500, GONE_DAYS = 400;
  function cleanGone(g) {
    const out = {}; if (!g || typeof g !== "object" || Array.isArray(g)) return out;
    const old = Date.now() - GONE_DAYS * 86400000;
    const l = Object.keys(g).filter((id) => /^[^|]{1,300}\|\d{1,16}$/.test(id) && Number.isFinite(+g[id]) && +g[id] > old).sort((a, b) => +g[b] - +g[a]).slice(0, GONE_MAX);
    for (const id of l) out[id] = +g[id];
    return out;
  }
  let gq = Promise.resolve();
  const goneQueue = (fn) => { const p = gq.then(fn); gq = p.catch(() => {}); return p; };
  // st: a state ({read, write}) or a function giving one; list: [{key, at}] or ids ("key|at")
  function noteGone(st, list) {
    const ids = (Array.isArray(list) ? list : []).map((x) => (typeof x === "string" ? x : x && x.key ? idOf({ key: x.key, at: Math.round(+x.at) }) : "")).filter(Boolean);
    if (!ids.length) return Promise.resolve(0);
    return goneQueue(async () => {
      const state = typeof st === "function" ? st() : st; if (!state) return 0;
      let s = null; try { s = await state.read(); } catch (e) { s = null; }
      const g = cleanGone(s && s.gone), t = Date.now();
      for (const id of ids) g[id] = t;
      await state.write({ ...(s || {}), gone: cleanGone(g) });
      return ids.length;
    });
  }
  // Siphon and Leaflitter: ARC.photos' deletes (remove, removeMany) are noted. Once per store. onGone(): called after a
  // noted delete, so the app can sync soon (the delete reaches Home Assistant before a reinstall can bring it back).
  const GONE_SYNC_MS = 9000; // (past the app's Undo, 7.6 s)
  const soon = (fn) => { if (typeof fn !== "function") return; clearTimeout(soon.t); soon.t = setTimeout(() => { try { fn(); } catch (e) { /* next sync */ } }, GONE_SYNC_MS); };
  function watchArc(P, app, st, onGone) {
    if (!P || P.__psGone || typeof P.remove !== "function") return P;
    const rm = P.remove, rmMany = P.removeMany;
    const which = async (ids) => {
      try {
        const want = new Set((Array.isArray(ids) ? ids : [ids]).filter((x) => x != null).map(String)); if (!want.size) return [];
        const l = typeof P.index === "function" ? await P.index() : await P.all();
        return l.filter((x) => want.has(String(x.id)) && x.key && stemOf(app, x.key)).map((x) => ({ key: x.key, at: +x.at }));
      } catch (e) { return []; }
    };
    const note = async (l) => { if ((await noteGone(st, l).catch(() => 0)) > 0) soon(onGone); };
    P.remove = async function (id) { const l = await which(id); const r = await rm.apply(this, arguments); await note(l); return r; };
    if (typeof rmMany === "function") P.removeMany = async function (ids) { const l = await which(ids); const r = await rmMany.apply(this, arguments); await note(l); return r; };
    P.__psGone = true;
    return P;
  }
  // Corkbark: rstore.js's db.removePhoto (a photo taken out of an animal's timeline; Undo puts it back, which the next
  // photo sync sees: the phone has it again). Once per db. onGone as for watchArc.
  function watchCork(db, st, onGone) {
    if (!db || db.__psGone || typeof db.removePhoto !== "function") return db;
    const rm = db.removePhoto;
    db.removePhoto = async function (id, at) { const r = await rm.apply(this, arguments); if (r && (await noteGone(st, [{ key: `animal:${id}`, at }]).catch(() => 0)) > 0) soon(onGone); return r; };
    db.__psGone = true;
    return db;
  }

  // the phone's photo-sync.json through the app's file backend (read(name) / write(name, text))
  const fileState = (be, file = "photo-sync.json") => ({
    async read() { const t = await be.read(file); return t ? JSON.parse(t) : null; },
    async write(o) { await be.write(file, JSON.stringify(o)); },
  });
  // Photo Sync On / Off on this phone (kept in the same file; what the last sync knew is kept, so turning it on again
  // carries on without re-sending). The button's words and its toast:
  async function isOff(state) { try { const s = await state.read(); return !!(s && s.off); } catch (e) { return false; } }
  async function setOff(state, off) { let s = null; try { s = await state.read(); } catch (e) { s = null; } await state.write({ ...(s || {}), off: !!off }); return !!off; }
  const offLabel = (off) => (off ? "📷 Photo Sync: Off" : "📷 Photo Sync: On");
  const offToast = (off) => (off ? "✅ Photo Sync Turned Off: Photos Stay On This Phone" : "✅ Photo Sync Turned On: Photos Go With The Next Sync");

  // ---------- the dashboard ----------
  // One app's photos in Home Assistant, as the dashboard sees them (hass: Home Assistant's frontend object). Listing kept
  // for 30 s; every change made here is in it at once. onChange(): the listing changed.
  const clients = {};
  function client(app, getHass) {
    if (clients[app]) { clients[app].getHass = getHass || clients[app].getHass; return clients[app]; }
    const C = { app, getHass, items: [], at: 0, loading: null, rev: 0, listeners: new Set(), failed: "" };
    const hass = () => (C.getHass ? C.getHass() : null);
    const call = (msg) => { const h = hass(); if (!h) return Promise.reject(new Error("Not Connected To Home Assistant")); return h.callWS ? h.callWS(msg) : h.connection.sendMessagePromise(msg); };
    const sig = (l) => l.map((x) => x.name).sort().join("|");
    const changed = () => { C.rev++; C.listeners.forEach((fn) => { try { fn(); } catch (e) { /* a card gone */ } }); };
    C.refresh = (force) => {
      if (!hass()) return Promise.resolve(C.items);
      if (C.loading) return C.loading;
      if (!force && C.at && Date.now() - C.at < 30000) return Promise.resolve(C.items);
      C.loading = browse(call, app).then((l) => { const was = sig(C.items); C.items = l; C.at = Date.now(); C.failed = ""; if (sig(l) !== was) changed(); return l; },
        (e) => { C.at = Date.now(); C.failed = why(e); return C.items; }).finally(() => { C.loading = null; });
      return C.loading;
    };
    // the photos of one key, newest first: [{key, at, cover, name}]
    C.of = async (key) => { if (!C.at) await C.refresh(); else C.refresh(); return C.items.filter((x) => x.key === key).sort((a, b) => b.at - a.at); };
    const signed = new Map();
    C.url = async (name) => {
      const p = mediaPath(app, name), PP = root && root.harPrivatePhotos, h = hass();
      const hit = signed.get(name); if (hit && Date.now() - hit.at < 20 * 3600000) return hit.url;
      const r = PP && PP.sign ? await PP.sign(h, p) : (await call({ type: "auth/sign_path", path: p, expires: 24 * 3600 })).path;
      const u = typeof r === "string" ? r : r && r.path;
      if (!isSigned(u)) throw new Error("Home Assistant Didn't Sign The Photo's Link");
      signed.set(name, { url: u, at: Date.now() });
      return u;
    };
    C.upload = async (name, data) => {
      const h = hass(); if (!h) throw new Error("Not Connected To Home Assistant");
      const bin = atob(b64Of(data)), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const fd = new FormData(); fd.append("media_content_id", folderId(app)); fd.append("file", new Blob([bytes], { type: "image/jpeg" }), name);
      let res;
      try { res = h.fetchWithAuth ? await h.fetchWithAuth(UPLOAD, { method: "POST", body: fd }) : await fetch(UPLOAD, { method: "POST", body: fd, headers: { Authorization: `Bearer ${h.auth && h.auth.data && h.auth.data.access_token}` } }); }
      catch (e) { throw new Error(why(e)); }
      if (!res || !res.ok) throw new Error(why(httpErr(res ? res.status : 0)));
      const x = parseName(app, name); if (x && !C.items.some((y) => y.name === name)) { C.items = [...C.items, x]; changed(); }
    };
    C.add = async (key, data, cover = false) => {
      if (!isData(data)) throw new Error("That Isn't A Photo");
      const have = await C.of(key), at = Math.max(Date.now(), have.length ? have[0].at + 1 : 0), name = nameOf(app, { key, at, cover });
      if (!name) throw new Error("That Photo Has Nowhere To Go");
      // (the card's own Add Photo has made it a JPEG of 1280 px already)
      await C.upload(name, /^data:image\/jpeg/.test(data) ? data : await prepare(data));
      return at;
    };
    C.remove = async (name) => {
      try { await remove(call, app, name); } catch (e) { throw new Error(why(e)); }
      if (C.items.some((y) => y.name === name)) { C.items = C.items.filter((y) => y.name !== name); changed(); }
    };
    // a photo's bytes (a data: URL), read through its signed link
    C.data = async (name) => {
      const res = await fetch(await C.url(name)); if (!res.ok) throw new Error(why(httpErr(res.status)));
      const blob = await res.blob();
      return new Promise((ok, bad) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).replace(/^data:[^;,]*;base64,/, "data:image/jpeg;base64,")); fr.onerror = () => bad(new Error("Can't Read That Photo")); fr.readAsDataURL(blob); });
    };
    // makes `at` the key's cover (null: the newest is): a file whose mark is wrong is sent again under the right name
    C.setCover = async (key, at) => {
      const l = await C.of(key), newest = l.length ? l[0].at : null;
      for (const x of l) {
        const want = at != null && x.at === +at && x.at !== newest;
        if (want === x.cover) continue;
        const name = nameOf(app, { key, at: x.at, cover: want });
        await C.upload(name, await C.data(x.name));
        await C.remove(x.name);
      }
    };
    C.on = (fn) => { C.listeners.add(fn); return () => C.listeners.delete(fn); };
    clients[app] = C;
    return C;
  }
  // Siphon's and Leaflitter's cards on the dashboard: ARC.photos (this browser's own) with Home Assistant's photos added in.
  // A photo added here goes to Home Assistant; deleting one of Home Assistant's deletes it there (the card's viewer asks
  // twice first). Records from Home Assistant: {id: "ha:<file>", key, at, cover, data: its signed link, ha: <file>}.
  const merged = {};
  function mergedStore(app, local, getHass, onChange) {
    if (merged[app]) { merged[app].c.getHass = getHass; if (onChange) merged[app].c.on(onChange); return merged[app].s; }
    const C = client(app, getHass);
    if (onChange) C.on(onChange);
    const L = () => local;
    const localList = async (key) => { try { return L().available() ? await L().list(key) : []; } catch (e) { return []; } };
    const isHa = (id) => typeof id === "string" && id.startsWith("ha:");
    const over = {
      available: () => !!(L().available() || C.getHass()),
      validData: (d) => L().validData(d) || isSigned(d),
      ok: (x) => (x && x.ha ? isSigned(x.data) : L().ok ? L().ok(x) : L().validData(x && x.data)),
      thumbNow: (x, side) => (x && x.ha ? null : L().thumbNow ? L().thumbNow(x, side) : null),
      thumb: (x, side) => (x && x.ha ? Promise.resolve(null) : L().thumb(x, side)),
      async list(key) {
        const [mine, theirs] = await Promise.all([localList(key), C.of(key).catch(() => [])]);
        const ha = (await Promise.all(theirs.map(async (x) => { try { return { id: `ha:${x.name}`, key, at: x.at, data: await C.url(x.name), ha: x.name, ...(x.cover ? { cover: true } : {}) }; } catch (e) { return null; } }))).filter(Boolean);
        return [...mine, ...ha].sort((a, b) => (b.at - a.at) || String(b.id).localeCompare(String(a.id)));
      },
      async add(key, data) { return C.add(key, data); },
      async remove(id) { if (isHa(id)) await C.remove(id.slice(3)); else await L().remove(id); },
      async removeMany(ids) { const l = Array.isArray(ids) ? ids : []; for (const id of l.filter(isHa)) await C.remove(id.slice(3)); const mine = l.filter((x) => !isHa(x)); if (mine.length) await L().removeMany(mine); return l.length; },
      async get(id) { if (!isHa(id)) return L().get(id); const x = C.items.find((y) => `ha:${y.name}` === id); return x ? { id, key: x.key, at: x.at, data: await C.url(x.name), ha: x.name } : null; },
      client: C,
    };
    const s = new Proxy({}, {
      get(t, k) {
        if (k === "rev") return `${L().rev || 0}.${C.rev}`;
        if (Object.prototype.hasOwnProperty.call(over, k)) return over[k];
        const v = L()[k]; return typeof v === "function" ? v.bind(L()) : v;
      },
      set(t, k, v) { if (k === "rev") { L().rev = (L().rev || 0) + 1; return true; } L()[k] = v; return true; },
      has(t, k) { return k in over || k in L(); },
    });
    merged[app] = { s, c: C };
    return s;
  }

  // the store a dashboard card set to `layout: "app"` draws from (the app look's hooks on the card's _P): its photos and
  // Home Assistant's, drawn again whenever Home Assistant's folder changes
  function forCard(card, app, base) {
    if (card._config && card._config.ha_photos === false) return base; // (the card's own option: this browser's photos only)
    const s = mergedStore(app, base, () => card._hass);
    if (!card.__psOn) {
      card.__psOn = true;
      client(app).on(() => { if (card.isConnected && card._render) { card._phNewest = Object.create(null); try { card._render(); } catch (e) { /* next update */ } } });
    }
    return s;
  }

  return { noteGone, watchArc, watchCork, cleanGone, forCard, FOLDER, APPS, MAX_SIDE, QUALITY, PER_RUN, enc, dec, stemOf, keyOfStem, nameOf, parseName, folderId, mediaPath, isSigned, fitSize, prepare, effective, plan, why, summary, browse, remove, capHttp, arcStore, corkStore, run, fileState, isOff, setOff, offLabel, offToast, client, mergedStore };
});
