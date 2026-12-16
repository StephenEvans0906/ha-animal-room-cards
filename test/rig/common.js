const J = JSON.stringify;
exports.J = J;
exports.rec = (s, d, st) => ({ uid: "x" + d.id, summary: s, status: st || "needs_action", description: J(d) });
// what is stored on the "phone" right now (files), parsed
exports.files = (h) => h.page.evaluate(() => JSON.parse(localStorage.getItem("__files") || "{}"));
exports.lists = async (h) => { const f = await exports.files(h); const o = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) { try { o[n] = JSON.parse(f[`fishroom/${n}.json`] || "[]"); } catch (e) { o[n] = "DAMAGED"; } } return o; };
// meaning of a list: summary,status,parsed description (uids are regenerated on import)
exports.norm = (lists) => { const o = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) o[n] = (lists[n] || []).map((x) => ({ summary: x.summary, status: x.status, d: JSON.parse(x.description) })); return o; };
exports.card = (h) => h.page.evaluate(() => { const c = document.querySelector("fish-room-card"); if (!c) return "no card"; return [...c.shadowRoot.children].filter((e) => e.tagName !== "STYLE").map((e) => e.innerText || e.textContent).join(" ").replace(/\s+/g, " "); });
exports.msg = (h) => h.page.evaluate(() => { const m = document.getElementById("msg"); return m.classList.contains("hidden") ? "" : m.textContent; });
// fail the Nth write from now (1-based); kill=true: every later write fails too (app is dying / disk stays full); torn: partial content written
exports.failAt = (h, n, { kill = false, torn = false, match = null, msg = "No space left on device" } = {}) => h.page.evaluate(({ n, kill, torn, match, msg }) => {
  const fs = Capacitor.Plugins.Filesystem; if (!fs.__orig) fs.__orig = fs.writeFile;
  const st = window.__fail = { n: 0, at: n, kill, torn, dead: false, log: [], failed: [] };
  fs.writeFile = async function (o) {
    if (match && !o.path.includes(match)) { st.log.push(o.path + " (pass)"); return fs.__orig.call(fs, o); }
    st.n++; st.log.push(o.path);
    if (st.dead || st.n === st.at) { if (st.n === st.at && torn) { await fs.__orig.call(fs, { ...o, data: o.data.slice(0, Math.floor(o.data.length / 2)) }); } if (kill) st.dead = true; st.failed.push(o.path); const e = new Error(msg); e.name = "QuotaExceededError"; throw e; }
    return fs.__orig.call(fs, o);
  }; }, { n, kill, torn, match, msg });
exports.failInfo = (h) => h.page.evaluate(() => window.__fail);
exports.unfail = (h) => h.page.evaluate(() => { const fs = Capacitor.Plugins.Filesystem; if (fs.__orig) fs.writeFile = fs.__orig; });
exports.reopen = async (h) => { await h.page.reload(); await h.page.waitForTimeout(500); };
