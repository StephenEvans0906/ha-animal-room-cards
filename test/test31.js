// Home card: photos section and embedded card section.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, {
  url: "http://localhost/",
  runScripts: "outside-only",
});
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/home-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const waitRender = () => new Promise((resolve) => setTimeout(resolve, 40));

// Fixed timestamp for predictable camera refresh bucket
const DEC14_NOON = new w.Date(2026, 11, 14, 12, 0, 0).getTime();
w.Date.now = () => DEC14_NOON;
const EXPECTED_BUCKET = Math.floor(DEC14_NOON / 10000);

function makeConn() {
  const subs = [];
  const connection = {
    subscribeMessage(cb, msg) {
      const rec = { cb, msg };
      subs.push(rec);
      return Promise.resolve(() => {});
    },
    addEventListener() {},
    removeEventListener() {},
  };
  return { connection, subs };
}

(async () => {
  try {
    // Define tiny fake custom elements inside the JSDOM window
    const fakeCreated = [];
    class FakeEmbedCard extends w.HTMLElement {
      constructor() {
        super();
        this.configs = [];
        this.hassList = [];
        fakeCreated.push(this);
      }
      setConfig(cfg) {
        this.configs.push(cfg);
      }
      set hass(h) {
        this.hassList.push(h);
      }
    }
    w.customElements.define("fake-embed-card", FakeEmbedCard);

    class BrokenEmbedCard extends w.HTMLElement {
      setConfig() {
        throw new Error("bad config");
      }
    }
    w.customElements.define("broken-embed-card", BrokenEmbedCard);

    // -------------------------------------------------------------------------
    // 1. Photos section
    // -------------------------------------------------------------------------
    {
      const { connection, subs } = makeConn();
      const config = {
        templates: {
          p1_title: "{{ states('sensor.p1_title') }}",
          p1_cap: "{{ states('sensor.p1_cap') }}",
          p1_sub: "{{ states('sensor.p1_sub') }}",
          p1_show_pic: "{{ states('binary_sensor.p1_pic') }}",
          p2_title: "{{ states('sensor.p2_title') }}",
          p2_cap: "{{ states('sensor.p2_cap') }}",
          p3_title: "{{ states('sensor.p3_title') }}",
          p3_show: "{{ states('binary_sensor.p3_show') }}",
        },
        sections: [
          {
            type: "photos",
            title: "Recent Captures",
            columns: 4,
            items: [
              {
                entity: "camera.yard",
                title_t: "p1_title",
                caption_t: "p1_cap",
                sub_t: "p1_sub",
                icon: "mdi:paw",
                tone: "amber",
                photo_show_t: "p1_show_pic",
              },
              {
                entity: "camera.missing_one",
                title_t: "p2_title",
                caption_t: "p2_cap",
                icon: "mdi:camera-off",
                tap: { action: "navigate", path: "/captures" },
              },
              {
                entity: "camera.side_gate",
                title_t: "p3_title",
                icon: "mdi:gate",
                show_t: "p3_show",
              },
            ],
          },
        ],
      };

      const card = w.document.createElement("home-card");
      const moreInfoEvents = [];
      card.addEventListener("hass-more-info", (e) => {
        moreInfoEvents.push(e.detail);
      });
      const pushCalls = [];
      const origPushState = w.history.pushState.bind(w.history);
      w.history.pushState = (state, title, url) => {
        pushCalls.push(url);
        return origPushState(state, title, url);
      };

      card.setConfig(config);
      w.document.body.appendChild(card);

      const hass = {
        user: { id: "u1" },
        states: {
          "camera.yard": {
            state: "idle",
            attributes: { entity_picture: "/api/camera_proxy/camera.yard?token=abc" },
          },
          "camera.side_gate": {
            state: "idle",
            attributes: { entity_picture: "/local/gate.jpg" },
          },
        },
        callService: () => Promise.resolve(),
        callWS: () => Promise.resolve({}),
        connection,
      };
      card.hass = hass;
      await waitRender();

      const pushTpl = (key, result) => {
        const rec = subs.find((s) => s.msg && s.msg.template === config.templates[key]);
        assert.ok(rec, "found template sub for " + key);
        rec.cb({ result });
      };

      pushTpl("p1_title", "Coyote <b>Pair</b>");
      pushTpl("p1_cap", "Trotting down driveway");
      pushTpl("p1_sub", "Today 7:41 AM");
      pushTpl("p1_show_pic", "true");
      pushTpl("p2_title", "Back Patio");
      pushTpl("p2_cap", "");
      pushTpl("p3_title", "Side Gate");
      pushTpl("p3_show", "false");
      await waitRender();

      const sr = card.shadowRoot;
      const grid = sr.querySelector(".photos");
      assert.ok(grid, "photos grid rendered");
      assert.strictEqual(grid.style.getPropertyValue("--cols"), "4", "columns=4 sets --cols to 4");
      assert.strictEqual(grid.style.getPropertyValue("--cols-sm"), "2", "columns=4 sets --cols-sm to 2");

      // Item 3 has show_t false -> omitted (only 2 items rendered)
      let photoCards = [...sr.querySelectorAll(".photo")];
      assert.strictEqual(photoCards.length, 2, "item with show_t false is omitted");

      // Item 1: picture URL comes from entity_picture + refresh bucket
      const img1 = photoCards[0].querySelector(".photo-img");
      assert.ok(img1 && !img1.classList.contains("photo-ph"), "item 1 renders photo, not placeholder");
      const bg1 = img1.getAttribute("style") || "";
      assert.ok(
        bg1.includes(`/api/camera_proxy/camera.yard?token=abc&t=${EXPECTED_BUCKET}`),
        "picture URL uses entity_picture with refresh bucket: " + bg1
      );
      assert.ok(bg1.includes("background-size:cover"), "picture uses background-size: cover");

      // Item 1 text lines and escaping
      const title1 = photoCards[0].querySelector(".photo-title");
      assert.strictEqual(txt(title1), "Coyote <b>Pair</b>", "title text escaped and rendered");
      assert.strictEqual(title1.querySelector("b b"), null, "<b> in title is not rendered as a tag");
      const icon1 = title1.querySelector("ha-icon");
      assert.ok(icon1, "title icon rendered");
      assert.strictEqual(icon1.getAttribute("icon"), "mdi:paw");
      assert.ok((icon1.getAttribute("style") || "").includes("var(--warn)"), "amber tone maps to --warn");
      assert.strictEqual(txt(photoCards[0].querySelector(".photo-cap")), "Trotting down driveway");
      assert.strictEqual(txt(photoCards[0].querySelector(".photo-sub")), "Today 7:41 AM");

      // Item 2: missing entity -> placeholder with centered icon; empty caption omitted
      const img2 = photoCards[1].querySelector(".photo-img");
      assert.ok(img2 && img2.classList.contains("photo-ph"), "missing entity renders placeholder");
      assert.strictEqual(img2.style.backgroundImage, "", "placeholder has no background-image");
      assert.strictEqual(img2.querySelector("ha-icon").getAttribute("icon"), "mdi:camera-off");
      assert.strictEqual(photoCards[1].querySelector(".photo-cap"), null, "empty caption line is omitted");
      assert.strictEqual(photoCards[1].querySelector(".photo-sub"), null, "missing sub line is omitted");

      // Default tap on item 1 dispatches hass-more-info for camera.yard
      img1.click();
      assert.strictEqual(moreInfoEvents.length, 1, "clicking photo dispatches hass-more-info");
      assert.deepEqual(moreInfoEvents[0], { entityId: "camera.yard" });

      // Custom tap on item 2 navigates
      img2.click();
      assert.deepEqual(pushCalls, ["/captures"], "custom item.tap overrides default tap");

      // Flip photo_show_t to false -> item 1 switches to placeholder with no picture
      pushTpl("p1_show_pic", "false");
      await waitRender();
      photoCards = [...sr.querySelectorAll(".photo")];
      const img1Ph = photoCards[0].querySelector(".photo-img");
      assert.ok(img1Ph && img1Ph.classList.contains("photo-ph"), "photo_show_t false draws placeholder");
      assert.strictEqual(img1Ph.style.backgroundImage, "", "placeholder has no picture when photo_show_t false");
      assert.strictEqual(img1Ph.querySelector("ha-icon").getAttribute("icon"), "mdi:paw");

      // Flip item 3 show_t to true -> 3rd item appears with queryless entity_picture
      pushTpl("p3_show", "true");
      await waitRender();
      photoCards = [...sr.querySelectorAll(".photo")];
      assert.strictEqual(photoCards.length, 3, "item appears when show_t flips true");
      const bg3 = photoCards[2].querySelector(".photo-img").getAttribute("style") || "";
      assert.ok(
        bg3.includes(`/local/gate.jpg?t=${EXPECTED_BUCKET}`),
        "queryless entity_picture gets ?t= bucket: " + bg3
      );

      card.remove();
    }

    // -------------------------------------------------------------------------
    // 2. Embedded card section: single creation, hass updates, header update,
    //    show_t toggle without destruction, throwing setConfig, whenDefined.
    // -------------------------------------------------------------------------
    {
      const { connection, subs } = makeConn();
      fakeCreated.length = 0;
      const embeddedCfg = { type: "custom:fake-embed-card", limit: 5, tag: "demo" };
      const delayedCfg = { type: "custom:late-embed-card", mode: "async" };

      const config = {
        templates: {
          card_more: "{{ states('sensor.card_more') }}",
          card_show: "{{ states('binary_sensor.card_show') }}",
        },
        sections: [
          {
            type: "card",
            title: "Embedded Widget",
            more_t: "card_more",
            show_t: "card_show",
            card: embeddedCfg,
          },
          {
            type: "card",
            title: "Broken Widget",
            card: { type: "custom:broken-embed-card", bad: true },
          },
          {
            type: "card",
            title: "Late Widget",
            card: delayedCfg,
          },
        ],
      };

      const card = w.document.createElement("home-card");
      card.setConfig(config);
      w.document.body.appendChild(card);

      const hass1 = {
        user: { id: "u1" },
        states: { "sensor.a": { state: "1", attributes: {} } },
        callService: () => Promise.resolve(),
        callWS: () => Promise.resolve({}),
        connection,
      };
      card.hass = hass1;
      await waitRender();

      const pushTpl = (key, result) => {
        const rec = subs.find((s) => s.msg && s.msg.template === config.templates[key]);
        assert.ok(rec, "found template sub for " + key);
        rec.cb({ result });
      };

      pushTpl("card_show", "true");
      pushTpl("card_more", "3 Items");
      await waitRender();

      const sr = card.shadowRoot;
      const embedEl = sr.querySelector("fake-embed-card");
      assert.ok(embedEl, "embedded fake-embed-card created and mounted");
      assert.strictEqual(fakeCreated.length, 1, "embedded element created once");
      assert.ok(embedEl.closest(".embed"), "embedded card is inside .embed wrapper");
      assert.strictEqual(embedEl.configs.length, 1, "setConfig called once");
      assert.deepEqual(embedEl.configs[0], embeddedCfg, "setConfig received the card config");
      assert.strictEqual(embedEl.hassList.length, 1, "embedded card received hass1");
      assert.strictEqual(embedEl.hassList[0], hass1, "embedded card got exact hass1 object");

      // Second hass assignment keeps the exact same DOM node and passes hass2
      const hass2 = { ...hass1, states: { "sensor.a": { state: "2", attributes: {} } } };
      card.hass = hass2;
      await waitRender();

      const embedElAfter = sr.querySelector("fake-embed-card");
      assert.strictEqual(embedElAfter, embedEl, "same node identity kept across second hass assignment");
      assert.strictEqual(fakeCreated.length, 1, "still only created once");
      assert.strictEqual(embedEl.hassList.length, 2, "embedded card received hass2");
      assert.strictEqual(embedEl.hassList[1], hass2, "embedded card got exact hass2 object");

      // Updating section header text updates only the header, keeping same embedded element
      pushTpl("card_more", "7 Items");
      await waitRender();
      assert.strictEqual(sr.querySelector("fake-embed-card"), embedEl, "same node after header update");
      const firstCardHead = sr.querySelector("section.card .embed-head h2 .more");
      assert.strictEqual(txt(firstCardHead), "7 Items", "header text updated");

      // show_t false hides section without destroying the element
      pushTpl("card_show", "false");
      await waitRender();
      assert.strictEqual(sr.querySelector("fake-embed-card"), null, "hidden card section removed from DOM");

      pushTpl("card_show", "true");
      await waitRender();
      assert.strictEqual(sr.querySelector("fake-embed-card"), embedEl, "re-shown card section keeps exact same node");

      // Throwing setConfig shows "Couldn't Load Card"
      const brokenSec = [...sr.querySelectorAll("section.card")].find((s) =>
        txt(s.querySelector("h2")).startsWith("Broken Widget")
      );
      assert.ok(brokenSec, "Broken Widget section rendered");
      assert.strictEqual(txt(brokenSec.querySelector(".embed")), "Couldn't Load Card", "throwing setConfig shows Couldn't Load Card");

      // Late custom element defined after mount uses customElements.whenDefined
      assert.strictEqual(sr.querySelector("late-embed-card"), null, "undefined custom element waits before creating");
      class LateEmbedCard extends w.HTMLElement {
        constructor() {
          super();
          this.configs = [];
          this.hassList = [];
        }
        setConfig(cfg) { this.configs.push(cfg); }
        set hass(h) { this.hassList.push(h); }
      }
      w.customElements.define("late-embed-card", LateEmbedCard);
      await waitRender();
      const lateEl = sr.querySelector("late-embed-card");
      assert.ok(lateEl, "late-embed-card mounted once defined");
      assert.deepEqual(lateEl.configs[0], delayedCfg, "late card received its config");
      assert.strictEqual(lateEl.hassList[lateEl.hassList.length - 1], hass2, "late card received current hass");

      // Verify .embed CSS variables are defined in stylesheet
      const cssText = sr.querySelector("style").textContent;
      for (const v of [
        "--ha-card-background",
        "--card-background-color",
        "--ha-card-border-width",
        "--ha-card-box-shadow",
        "--primary-text-color",
        "--secondary-text-color",
        "--divider-color",
        "--primary-background-color",
        "--secondary-background-color",
        "--primary-color",
      ]) {
        assert.ok(cssText.includes(v), `stylesheet sets ${v} for .embed`);
      }

      card.remove();
    }

    console.log("test31 ok");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
