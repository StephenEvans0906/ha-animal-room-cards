// Private photos: camera pictures load through signed links; fish tank pictures and other files are left alone.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const load = () => {
  const w = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" }).window;
  for (const f of ["private-photos", "camera-visits-card", "hall-log-card"]) w.eval(fs.readFileSync(path.join(__dirname, `../cards/${f}.js`), "utf8"));
  return w;
};
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const nowSec = Math.floor(Date.now() / 1000);
const visit = (n, img) => ({ uid: "v" + n, summary: "x", description: JSON.stringify({ t: nowSec - n * 60, e: nowSec, m: 4, n: 2, cams: "Carport", desc: "A man walking.", img }) });

async function run() {
  // which links are private
  {
    const P = load().harPrivatePhotos;
    assert.strictEqual(P.resolve("/local/cam_look/visits/1.jpg"), "/media/local/cam_look/visits/1.jpg", "old links move");
    assert.strictEqual(P.resolve("/local/cam_look/evt_carport.jpg?v=5"), "/media/local/cam_look/evt_carport.jpg?v=5");
    assert.strictEqual(P.resolve("/media/local/cam_look/a.jpg"), "/media/local/cam_look/a.jpg");
    assert.strictEqual(P.resolve("/local/cam_look/catch/a.jpg"), "/local/cam_look/catch/a.jpg", "fish tank pictures stay");
    assert.strictEqual(P.resolve("/local/cam_look/aquarium_best.jpg"), "/local/cam_look/aquarium_best.jpg");
    assert.strictEqual(P.resolve("https://x/y.jpg"), "https://x/y.jpg");
    assert.strictEqual(P.resolve(null), "");
    assert.strictEqual(P.attr("/local/other.jpg", esc), 'src="/local/other.jpg"');
    assert.strictEqual(P.attr('/media/local/a".jpg', esc), 'data-private-src="/media/local/a&quot;.jpg" data-private-path="/media/local/a&quot;.jpg"', "escaped");
  }
  // Visitors card: unsigned path never used as src, one request per picture, reused after a re-render
  {
    const w = load();
    const signs = [];
    const card = w.document.createElement("camera-visits-card");
    card.setConfig({});
    w.document.body.appendChild(card);
    const items = [visit(5, "/local/cam_look/visits/a.jpg"), visit(9, "/media/local/cam_look/visits/b.jpg")];
    const callWS = async (m) => {
      if (m.type !== "auth/sign_path") return { items };
      signs.push(m);
      return { path: m.path + "?authSig=ok" };
    };
    card.hass = { states: { "todo.camera_visits": { state: "2" } }, callWS };
    await tick();
    const srcs = () => [...card.shadowRoot.querySelectorAll("img.thumb-img")].map((i) => i.getAttribute("src"));
    const want = ["/media/local/cam_look/visits/a.jpg?authSig=ok", "/media/local/cam_look/visits/b.jpg?authSig=ok"];
    assert.deepEqual(srcs(), want);
    assert.ok(signs.every((m) => m.expires > 3600), "links expire");
    card._render();
    assert.deepEqual(srcs(), want, "signed link reused at once");
    await tick();
    assert.strictEqual(signs.length, 2, "no second request");
  }
  // signing refused: the camera icon shows, not a broken picture
  {
    const w = load();
    const card = w.document.createElement("camera-visits-card");
    card.setConfig({});
    w.document.body.appendChild(card);
    card.hass = { states: {}, callWS: async (m) => { if (m.type === "auth/sign_path") throw new Error("no"); return { items: [visit(5, "/local/cam_look/visits/a.jpg")] }; } };
    await tick();
    assert.strictEqual(card.shadowRoot.querySelectorAll("img.thumb-img").length, 0);
    assert.ok(card.shadowRoot.querySelector(".thumb svg"), "icon instead");
  }
  console.log("test262 ok");
}
run().catch((e) => { console.error(e); process.exit(1); });
