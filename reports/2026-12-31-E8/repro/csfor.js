// the cascade for a booted app (Corkbark's styles.css is a <link>: its text is read from the www folder)
const fs = require("fs"), path = require("path"); const { REPO } = require("./boot"); const { Cascade } = require("./cascade");
function cascadeFor(h, opts = {}) { const w = h.w; w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
  const vp = { w: w.__vp ? w.__vp.w : 412, h: w.__vp ? w.__vp.h : 915, scheme: (w.__vp && w.__vp.scheme) || "dark", motion: (w.__vp && w.__vp.motion) || "no-preference" };
  return new Cascade(w, w.APPKIT.css, { vp, zoom: opts.zoom || 1 }); }
module.exports = { cascadeFor };
