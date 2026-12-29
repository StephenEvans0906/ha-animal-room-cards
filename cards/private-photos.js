// Private photos: camera pictures live in Home Assistant's media folder (/media/local/...), which needs a sign-in.
// An <img> can't send a sign-in, so each card writes data-private-src and this asks Home Assistant for a
// signed link (auth/sign_path), then sets src. Old /local/cam_look/ links are read as their new private place.
// Fish tank pictures (catch/, aquarium_*) stay public files.
(() => {
const EXPIRES_SEC = 24 * 3600;
const REUSE_MS = 20 * 3600 * 1000;
const signed = new Map(); // private path -> { url, at }
const pending = new Map(); // private path -> Promise<url>

const resolve = (raw) => {
  const p = String(raw ?? "").trim();
  if (/^\/local\/cam_look\/(?!catch\/|aquarium_)/.test(p)) return p.replace(/^\/local\//, "/media/local/");
  return p;
};
const isPrivate = (p) => p.startsWith("/media/local/");
const fresh = (p) => {
  const hit = signed.get(p);
  return hit && Date.now() - hit.at < REUSE_MS ? hit.url : "";
};

const sign = (hass, p) => {
  const have = fresh(p);
  if (have) return Promise.resolve(have);
  if (pending.has(p)) return pending.get(p);
  const job = Promise.resolve()
    .then(() => hass.callWS({ type: "auth/sign_path", path: p, expires: EXPIRES_SEC }))
    .then((r) => {
      if (!r || !r.path) throw new Error("no signed path");
      signed.set(p, { url: r.path, at: Date.now() });
      return r.path;
    })
    .finally(() => pending.delete(p));
  pending.set(p, job);
  return job;
};

// The src part of an <img> tag. `esc` is the card's own HTML escaper.
const attr = (raw, esc) => {
  const p = resolve(raw);
  if (!isPrivate(p)) return `src="${esc(p)}"`;
  const have = fresh(p);
  return `${have ? `src="${esc(have)}"` : `data-private-src="${esc(p)}"`} data-private-path="${esc(p)}"`;
};

const fill = (root, getHass) => {
  for (const img of root.querySelectorAll("img[data-private-src]")) {
    const p = img.getAttribute("data-private-src");
    const hass = getHass();
    if (!hass || typeof hass.callWS !== "function") continue;
    img.removeAttribute("data-private-src");
    sign(hass, p).then(
      (url) => img.setAttribute("src", url),
      () => img.dispatchEvent(new img.ownerDocument.defaultView.Event("error"))
    );
  }
};

// Fills pictures now and after every re-render of this shadow root.
const watch = (root, getHass) => {
  const MO = root.ownerDocument.defaultView.MutationObserver;
  new MO(() => fill(root, getHass)).observe(root, { childList: true, subtree: true });
  fill(root, getHass);
};

window.harPrivatePhotos = { attr, watch, resolve, sign };
})();
