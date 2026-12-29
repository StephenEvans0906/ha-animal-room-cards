// A pretend Home Assistant dashboard for the Fish Room card in Siphon's look (docs/design/applook/fish.md): a local server
// with Home Assistant's top bar (and its sidebar on a wide screen), one panel view holding
//   type: custom:fish-room-card, layout: app
// the dashboard bundle (dist/ha-animal-room-cards.js, as a module, as Home Assistant loads resources) and the app-look
// resource built on the fly from build/applook-fish.json (what dist/app-look.js will hold). `hass` is a stand-in for Home
// Assistant: its four todo lists live in memory (app/www/store.js + localhass.js, with `local: false`, so the card saves as
// on a real dashboard: FishLogic and todo.add_item / update_item), every callService is recorded in window.__calls.
// Used by capture.js; not a test. Run alone: node docs/design/applook/fish/dash-page.js (prints the address).
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../../../..");
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, "build/applook-fish.json"), "utf8"));
const appLook = () => LIST.map((f) => `// ---- ${f}\n` + fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n;\n");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg" };

function page({ sidebar = false, plain = false } = {}) {
  const sb = sidebar ? 256 : 0;
  return `<!doctype html><html style="--header-height:56px"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{margin:0;background:#111418;color:#e1e1e1;font-family:Roboto,system-ui,sans-serif}
#hahead{position:fixed;top:0;left:${sb}px;right:0;height:56px;z-index:4;display:flex;align-items:center;gap:16px;padding:0 16px;background:#1c1f24;border-bottom:1px solid #2a2e35;font-size:20px}
#hahead .t{flex:1}#hahead i{font-style:normal;opacity:.8}
#hasb{position:fixed;top:0;left:0;bottom:0;width:${sb}px;z-index:5;background:#1c1f24;border-right:1px solid #2a2e35;${sidebar ? "" : "display:none"}}
#hasb div{padding:14px 18px;font-size:14px;opacity:.85}#hasb div.on{background:#2b3a40;opacity:1}
#hatoast{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:2147483647;width:min(92vw,560px);box-sizing:border-box;display:flex;gap:12px;align-items:center;padding:14px 16px;border-radius:4px;background:#323232;color:#f1f1f1;font-size:14px;box-shadow:0 3px 10px rgba(0,0,0,.5)}#hatoast span{flex:1}#hatoast b{color:#03a9f4;text-transform:uppercase;font-size:13px}#hatoast[hidden]{display:none}
#view{padding-top:56px;margin-left:${sb}px;min-height:100vh;box-sizing:border-box}
</style></head><body>
<div id="hasb"><div style="font-size:20px;padding:16px 18px">Home Assistant</div><div>Overview</div><div class="on">Fish Room</div><div>Map</div><div>Energy</div><div>History</div><div>Settings</div></div>
<div id="hahead"><i>${sidebar ? "" : "☰"}</i><span class="t">Fish Room</span><i>✎</i><i>⋮</i></div>
<div id="view"></div>
<div id="hatoast" hidden><span></span><b></b></div>
<script>/* (the toast: Home Assistant draws its toasts in the browser's top layer, a popover, above everything on the page) */
/* Home Assistant's own ha-card: a block with its theme's background, radius and border */
customElements.define("ha-card", class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<style>:host { display: block; background: var(--ha-card-background, #1c1f24); border-radius: var(--ha-card-border-radius, 12px); border: 1px solid var(--divider-color, #2a2e35); color: var(--primary-text-color, #e1e1e1); }</style><slot></slot>"; } });</script>
<script src="/app/www/store.js"></script><script src="/app/www/localhass.js"></script>
<script type="module" src="/dist/ha-animal-room-cards.js"></script>
${plain ? "" : '<script type="module" src="/dist/app-look.js"></script>'}
<script type="module">
  const seed = await (await fetch("/seed.json")).json();
  await customElements.whenDefined("fish-room-card");
  const st = await new FishStore.Store(FishStore.memoryBackend({})).load();
  const local = LocalHass.createLocalHass(st, window.FishLogic);
  const bad = [];
  for (const [service, data] of seed) { const r = await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); if (!r || !r.response || r.response.ok === false) bad.push(service + " " + JSON.stringify(r && r.response)); }
  window.__seedBad = bad;
  window.__calls = [];
  const hass = { ...local.hass, local: false, user: { name: "Stephen", is_admin: true }, states: {},
    callService: (d, s, data) => { window.__calls.push([d, s, data]); return local.hass.callService(d, s, data); },
    connection: { ...local.hass.connection, sendMessagePromise: (m) => {
      window.__calls.push(["ws", m.type, m]);
      // (Home Assistant answers todo.get_items: the card reads the lists fresh before it saves)
      if (m && m.type === "call_service" && m.domain === "todo" && m.service === "get_items") { const eid = m.target && m.target.entity_id, n = LocalHass.ENTITY[eid]; return n ? Promise.resolve({ context: {}, response: { [eid]: { items: st.lists[n].map((x) => ({ ...x })) } } }) : Promise.reject(new Error("no " + eid)); }
      return local.hass.connection.sendMessagePromise(m);
    } } };
  window.__hass = hass;
  const card = document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ${plain ? "" : 'layout: "app"'} });
  document.getElementById("view").appendChild(card);
  card.hass = hass;
  // (Home Assistant shows the card's toasts: here the last one is kept for the capture and drawn at the bottom)
  window.__toasts = [];
  const tbox = document.getElementById("hatoast");
  let tt = 0;
  document.addEventListener("hass-notification", (e) => { window.__toasts.push(e.detail.message); tbox.firstChild.textContent = e.detail.message; tbox.lastChild.textContent = e.detail.action ? e.detail.action.text : ""; tbox.hidden = false; clearTimeout(tt); tt = setTimeout(() => { tbox.hidden = true; }, e.detail.duration || 4000); });
  window.__ready = true;
</script></body></html>`;
}

function serve(seed) {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      const u = new URL(q.url, "http://x"), p = decodeURIComponent(u.pathname);
      const send = (type, body) => { r.writeHead(200, { "content-type": type, "cache-control": "no-store" }); r.end(body); };
      if (p === "/" || p === "/index.html") return send("text/html", page({ sidebar: u.searchParams.has("sidebar"), plain: u.searchParams.has("plain") }));
      if (p === "/seed.json") return send("application/json", JSON.stringify(seed || []));
      if (p === "/dist/app-look.js") return send("text/javascript", appLook());
      if (!/^\/(dist|app\/www)\//.test(p)) { r.writeHead(404); return r.end("no"); }
      fs.readFile(path.join(ROOT, path.normalize(p)), (e, d) => { if (e) { r.writeHead(404); return r.end("no"); } send(TYPES[path.extname(p)] || "text/plain", d); });
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}
module.exports = { serve, page, appLook, LIST };
if (require.main === module) serve(require("../../../../scripts/store-shots.js").steps()).then((s) => console.log(`http://127.0.0.1:${s.address().port}/`));
