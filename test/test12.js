const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/ask-box-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));

function makeMockHass({ user = { name: "Alex" }, states = {}, handler } = {}) {
  const calls = [];
  const callService = async (domain, service, data, target, notifyOnError, returnResponse) => {
    const rec = {
      domain,
      service,
      data: JSON.parse(JSON.stringify(data)),
      target,
      notifyOnError,
      returnResponse,
    };
    calls.push(rec);
    if (handler) return handler(rec, calls.length);
    return {
      response: {
        ok: true,
        reply: `Reply #${calls.length}: ${data.text}`,
        conversation_id: `conv-${calls.length}`,
      },
    };
  };
  const makeObj = (nextStates = states, nextUser = user) => ({
    user: nextUser,
    states: nextStates,
    callService,
  });
  return { hass: makeObj(), calls, makeObj };
}

function mountCard(config = {}, mockOpts = {}) {
  const mock = makeMockHass(mockOpts);
  const card = w.document.createElement("ask-box-card");
  card.setConfig(config);
  w.document.body.appendChild(card);
  card.hass = mock.hass;
  return { card, mock };
}

async function run() {
  const mounted = [];

  // =========================================================================
  // 1. Send via button and Enter (not Shift+Enter), exact payload incl. who
  //    & conversation_id lifecycle (first without, next with, after Clear without)
  // =========================================================================
  {
    let seq = 0;
    const { card, mock } = mountCard({}, {
      user: { name: "Morgan" },
      handler: async (rec) => {
        seq++;
        if (seq === 1) return { response: { ok: true, reply: "First reply", conversation_id: "cid-1" } };
        if (seq === 2) return { response: { ok: true, reply: "Second reply", conversation_id: "cid-2" } };
        if (seq === 3) return { response: { ok: true, reply: "Third reply", conversation_id: "" } };
        return { response: { ok: true, reply: `Reply ${seq}`, conversation_id: `cid-${seq}` } };
      },
    });
    mounted.push(card);
    const r = card.shadowRoot;
    const input = r.querySelector(".ask-input");
    const sendBtn = r.querySelector(".send-btn");

    assert.strictEqual(input.placeholder, "Ask Anything…");
    assert.strictEqual(txt(sendBtn), "Send");

    // 1a. Send via button
    input.value = "How are the snakes?";
    sendBtn.click();
    await tick();

    assert.strictEqual(mock.calls.length, 1);
    assert.strictEqual(mock.calls[0].domain, "script");
    assert.strictEqual(mock.calls[0].service, "home_ask");
    assert.deepStrictEqual(mock.calls[0].data, { text: "How are the snakes?", who: "Morgan" });
    assert.strictEqual("conversation_id" in mock.calls[0].data, false, "First call must omit conversation_id");
    assert.strictEqual(mock.calls[0].target, undefined);
    assert.strictEqual(mock.calls[0].notifyOnError, false);
    assert.strictEqual(mock.calls[0].returnResponse, true);
    assert.strictEqual(input.value, "", "Successful send clears text box");

    // 1b. Shift+Enter must NOT send
    input.value = "Line one";
    const shiftEnter = new w.KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true, cancelable: true });
    input.dispatchEvent(shiftEnter);
    await tick();
    assert.strictEqual(mock.calls.length, 1, "Shift+Enter must not trigger send");
    assert.strictEqual(shiftEnter.defaultPrevented, false);

    // 1c. Enter (without Shift) sends with last non-empty conversation_id
    input.value = "Follow up?";
    const plainEnter = new w.KeyboardEvent("keydown", { key: "Enter", shiftKey: false, bubbles: true, cancelable: true });
    input.dispatchEvent(plainEnter);
    await tick();
    assert.strictEqual(plainEnter.defaultPrevented, true);
    assert.strictEqual(mock.calls.length, 2);
    assert.deepStrictEqual(mock.calls[1].data, {
      text: "Follow up?",
      who: "Morgan",
      conversation_id: "cid-1",
    });
    assert.strictEqual(input.value, "", "Successful Enter send clears text box");

    // 1d. Next call uses cid-2; response returns empty conversation_id -> following call omits it
    input.value = "Third question";
    sendBtn.click();
    await tick();
    assert.strictEqual(mock.calls.length, 3);
    assert.deepStrictEqual(mock.calls[2].data, {
      text: "Third question",
      who: "Morgan",
      conversation_id: "cid-2",
    });

    input.value = "Fourth question";
    sendBtn.click();
    await tick();
    assert.strictEqual(mock.calls.length, 4);
    assert.deepStrictEqual(mock.calls[3].data, { text: "Fourth question", who: "Morgan" });
    assert.strictEqual("conversation_id" in mock.calls[3].data, false, "Empty conversation_id clears id for next call");

    // 1e. Keeps only last 3 exchanges, newest first
    const exNodes = [...r.querySelectorAll(".exchange")];
    assert.strictEqual(exNodes.length, 3, "Must keep only last 3 exchanges");
    assert.strictEqual(txt(exNodes[0].querySelector(".ex-q")), "You: Fourth question");
    assert.strictEqual(txt(exNodes[1].querySelector(".ex-q")), "You: Third question");
    assert.strictEqual(txt(exNodes[2].querySelector(".ex-q")), "You: Follow up?");

    // 1f. Clear empties exchanges and resets conversation_id
    const clearBtn = r.querySelector(".clear-btn");
    assert.ok(!r.querySelector(".exchanges-wrap").hidden);
    clearBtn.click();
    await tick();
    assert.strictEqual(r.querySelectorAll(".exchange").length, 0);
    assert.strictEqual(r.querySelector(".exchanges-wrap").hidden, true);

    input.value = "Fresh start";
    sendBtn.click();
    await tick();
    assert.strictEqual(mock.calls.length, 5);
    assert.deepStrictEqual(mock.calls[4].data, { text: "Fresh start", who: "Morgan" });
    assert.strictEqual("conversation_id" in mock.calls[4].data, false, "After Clear must omit conversation_id");
  }

  // =========================================================================
  // 2. Omit who when hass.user or hass.user.name is missing; custom script/placeholder
  // =========================================================================
  {
    const { card, mock } = mountCard(
      { script: "custom_ask", placeholder: "Ask House…" },
      { user: null }
    );
    mounted.push(card);
    const r = card.shadowRoot;
    const input = r.querySelector(".ask-input");
    assert.strictEqual(input.placeholder, "Ask House…");
    input.value = "Status?";
    r.querySelector(".send-btn").click();
    await tick();
    assert.strictEqual(mock.calls.length, 1);
    assert.strictEqual(mock.calls[0].service, "custom_ask");
    assert.deepStrictEqual(mock.calls[0].data, { text: "Status?" });
    assert.strictEqual("who" in mock.calls[0].data, false, "Must omit who when hass.user is missing");
  }

  // =========================================================================
  // 3. Thinking state disables controls, blocks chips, and shows elapsed seconds
  // =========================================================================
  {
    let resolveCall;
    const { card, mock } = mountCard({}, {
      handler: () => new Promise((res) => { resolveCall = res; }),
    });
    mounted.push(card);
    const r = card.shadowRoot;
    const input = r.querySelector(".ask-input");
    const sendBtn = r.querySelector(".send-btn");
    const chips = [...r.querySelectorAll(".chip-btn")];
    const thinking = r.querySelector(".thinking");

    assert.strictEqual(thinking.hidden, true);
    input.value = "Slow query";
    sendBtn.click();
    await tick(10);

    assert.strictEqual(thinking.hidden, false, "Thinking row visible while waiting");
    assert.strictEqual(input.disabled, true, "Input disabled while thinking");
    assert.strictEqual(sendBtn.disabled, true, "Send button disabled while thinking");
    assert.ok(chips.every((c) => c.disabled), "All chips disabled while thinking");
    assert.ok(/Thinking…\s*0\s*s/.test(txt(thinking)), `Expected initial Thinking… 0 s, got "${txt(thinking)}"`);

    // Clicking a chip while busy must not trigger another call
    chips[0].click();
    await tick(10);
    assert.strictEqual(mock.calls.length, 1, "Busy state must ignore chip taps");

    // Wait >1s to verify elapsed-seconds counter advances
    await tick(1100);
    assert.ok(/Thinking…\s*[1-9]\d*\s*s/.test(txt(thinking)), `Expected elapsed seconds >= 1, got "${txt(thinking)}"`);

    resolveCall({ response: { ok: true, reply: "Done waiting.", conversation_id: "c-slow" } });
    await tick(20);

    assert.strictEqual(thinking.hidden, true, "Thinking row hidden after reply");
    assert.strictEqual(input.disabled, false);
    assert.strictEqual(sendBtn.disabled, false);
    assert.ok(chips.every((c) => !c.disabled));
    assert.strictEqual(txt(r.querySelector(".ex-a")), "Done waiting.");
  }

  // =========================================================================
  // 4. Reply rendering, pre-wrap preservation, and HTML escaping (XSS safety)
  // =========================================================================
  {
    const xssQ = `<img src=x onerror="window.__xss=1"> & "quote"`;
    const xssA = `Line 1 <script>window.__xss=2</script>\nLine 2 <b>bold</b>`;
    const { card } = mountCard({}, {
      handler: async () => ({ response: { ok: true, reply: xssA, conversation_id: "c-xss" } }),
    });
    mounted.push(card);
    const r = card.shadowRoot;
    const input = r.querySelector(".ask-input");
    input.value = xssQ;
    r.querySelector(".send-btn").click();
    await tick();

    assert.strictEqual(w.__xss, undefined, "Injected HTML must never execute");
    assert.strictEqual(r.querySelectorAll(".exchange img, .exchange script, .exchange b").length, 0);
    assert.strictEqual(r.querySelector(".ex-q").textContent, `You: ${xssQ}`);
    assert.strictEqual(r.querySelector(".ex-a").textContent, xssA);
    assert.ok(r.querySelector("style").textContent.includes("white-space: pre-wrap"));
  }

  // =========================================================================
  // 5. Errors: ok:false, missing response, and thrown call -> red + Try Again
  //    resends same text with same conversation_id rule; keeps text on failure
  // =========================================================================
  {
    let step = 0;
    const { card, mock } = mountCard({}, {
      user: { name: "Sam" },
      handler: async () => {
        step++;
        if (step === 1) return { response: { ok: true, reply: "Initial ok", conversation_id: "cid-keep" } };
        if (step === 2) return { response: { ok: false, reply: "Backend busy" } };
        if (step === 3) throw new Error("Network down");
        if (step === 4) return {}; // missing response
        return { response: { ok: true, reply: "Recovered!", conversation_id: "cid-new" } };
      },
    });
    mounted.push(card);
    const r = card.shadowRoot;
    const input = r.querySelector(".ask-input");
    const sendBtn = r.querySelector(".send-btn");

    // Establish conversation_id = "cid-keep"
    input.value = "Hello";
    sendBtn.click();
    await tick();
    assert.strictEqual(input.value, "");

    // ok: false
    input.value = "Retry me";
    sendBtn.click();
    await tick();
    assert.strictEqual(input.value, "Retry me", "Must keep typed text on ok:false failure");
    let firstEx = r.querySelector(".exchange");
    assert.ok(firstEx.classList.contains("error"), "ok:false exchange must have error class");
    assert.strictEqual(txt(firstEx.querySelector(".ex-a")), "Backend busy");
    assert.ok(r.querySelector("style").textContent.includes("--error-color"), "Error styling must use --error-color");
    let retryBtn = firstEx.querySelector(".retry-btn");
    assert.ok(retryBtn && txt(retryBtn) === "Try Again");

    // Click Try Again -> throws Error("Network down"), still uses cid-keep
    retryBtn.click();
    await tick();
    assert.strictEqual(mock.calls.length, 3);
    assert.deepStrictEqual(mock.calls[2].data, { text: "Retry me", who: "Sam", conversation_id: "cid-keep" });
    assert.strictEqual(input.value, "Retry me", "Must keep typed text on thrown error");
    firstEx = r.querySelector(".exchange");
    assert.ok(firstEx.classList.contains("error"));
    assert.strictEqual(txt(firstEx.querySelector(".ex-a")), "Network down");

    // Click Try Again -> missing response
    firstEx.querySelector(".retry-btn").click();
    await tick();
    assert.strictEqual(mock.calls.length, 4);
    assert.deepStrictEqual(mock.calls[3].data, { text: "Retry me", who: "Sam", conversation_id: "cid-keep" });
    firstEx = r.querySelector(".exchange");
    assert.ok(firstEx.classList.contains("error"));
    assert.strictEqual(txt(firstEx.querySelector(".ex-a")), "No response received");

    // Click Try Again -> succeeds! Clears input and updates conversation_id
    firstEx.querySelector(".retry-btn").click();
    await tick();
    assert.strictEqual(mock.calls.length, 5);
    assert.deepStrictEqual(mock.calls[4].data, { text: "Retry me", who: "Sam", conversation_id: "cid-keep" });
    assert.strictEqual(input.value, "", "Successful Try Again clears text box");
    firstEx = r.querySelector(".exchange");
    assert.strictEqual(firstEx.classList.contains("error"), false);
    assert.strictEqual(txt(firstEx.querySelector(".ex-a")), "Recovered!");
    assert.strictEqual(firstEx.querySelector(".retry-btn"), null);
  }

  // =========================================================================
  // 6. Client timeout >= 90 s shows "Timed out" with Try Again
  // =========================================================================
  {
    const realSetTimeout = w.setTimeout;
    const realClearTimeout = w.clearTimeout;
    let capturedTimeoutCb = null;
    let capturedDelay = null;
    w.setTimeout = (fn, ms, ...args) => {
      if (ms >= 60000) {
        capturedTimeoutCb = () => fn(...args);
        capturedDelay = ms;
        return 999999;
      }
      return realSetTimeout(fn, ms, ...args);
    };
    w.clearTimeout = (id) => {
      if (id === 999999) return;
      return realClearTimeout(id);
    };

    try {
      const { card } = mountCard({}, {
        handler: () => new Promise(() => {}), // never resolves
      });
      mounted.push(card);
      const r = card.shadowRoot;
      const input = r.querySelector(".ask-input");
      input.value = "Stuck query";
      r.querySelector(".send-btn").click();
      await tick(15);

      assert.ok(capturedDelay >= 90000, `Timeout must be >= 90000 ms, got ${capturedDelay}`);
      assert.strictEqual(typeof capturedTimeoutCb, "function");
      capturedTimeoutCb();
      await tick(15);

      const ex = r.querySelector(".exchange");
      assert.ok(ex && ex.classList.contains("error"));
      assert.strictEqual(txt(ex.querySelector(".ex-a")), "Timed out");
      assert.ok(ex.querySelector(".retry-btn"));
      assert.strictEqual(input.value, "Stuck query", "Timeout must keep typed text");
    } finally {
      w.setTimeout = realSetTimeout;
      w.clearTimeout = realClearTimeout;
    }
  }

  // =========================================================================
  // 7. Chips send their text immediately (default chips + custom chips)
  // =========================================================================
  {
    const { card, mock } = mountCard({}, { user: { name: "Alex" } });
    mounted.push(card);
    const r = card.shadowRoot;
    const chips = [...r.querySelectorAll(".chip-btn")];
    assert.deepStrictEqual(
      chips.map((c) => txt(c)),
      ["What's coming today?", "Packages?", "How are the snakes?", "Truck status"]
    );

    chips[1].click();
    await tick();
    assert.strictEqual(mock.calls.length, 1);
    assert.deepStrictEqual(mock.calls[0].data, { text: "Packages?", who: "Alex" });
    assert.strictEqual(txt(r.querySelector(".ex-q")), "You: Packages?");

    chips[3].click();
    await tick();
    assert.strictEqual(mock.calls.length, 2);
    assert.deepStrictEqual(mock.calls[1].data, {
      text: "Truck status",
      who: "Alex",
      conversation_id: "conv-1",
    });
  }

  // =========================================================================
  // 8. "<n> saved for Claude" singular / plural / hidden (0, unknown, missing)
  //    AND typed text + focus survive hass updates
  // =========================================================================
  {
    const { card, mock } = mountCard({}, {
      states: { "todo.for_claude": { state: "0" } },
    });
    mounted.push(card);
    const r = card.shadowRoot;
    const note = r.querySelector(".claude-note");
    const input = r.querySelector(".ask-input");

    // 0 -> hidden
    assert.strictEqual(note.hidden, true, "0 must hide saved-for-Claude line");

    // Focus input and type text before hass updates
    input.focus();
    input.value = "Draft question still typing";
    input.setSelectionRange(5, 10);

    // 1 -> "1 saved for Claude"
    card.hass = mock.makeObj({ "todo.for_claude": { state: "1" } });
    assert.strictEqual(note.hidden, false);
    assert.strictEqual(txt(note), "1 saved for Claude");
    assert.strictEqual(r.querySelector(".ask-input"), input, "Input DOM node must not be replaced");
    assert.strictEqual(input.value, "Draft question still typing", "Typed text must survive hass update");
    assert.strictEqual(r.activeElement, input, "Focus must survive hass update");

    // 3 -> "3 saved for Claude"
    card.hass = mock.makeObj({ "todo.for_claude": { state: "3" } });
    assert.strictEqual(note.hidden, false);
    assert.strictEqual(txt(note), "3 saved for Claude");
    assert.strictEqual(input.value, "Draft question still typing");
    assert.strictEqual(r.activeElement, input);

    // unknown -> hidden
    card.hass = mock.makeObj({ "todo.for_claude": { state: "unknown" } });
    assert.strictEqual(note.hidden, true, "unknown must hide saved-for-Claude line");

    // missing entity -> hidden
    card.hass = mock.makeObj({});
    assert.strictEqual(note.hidden, true, "missing entity must hide saved-for-Claude line");
    assert.strictEqual(input.value, "Draft question still typing");
    assert.strictEqual(r.activeElement, input);
  }

  mounted.forEach((c) => c.remove());
  console.log("test12 passed (ask-box-card)");
}

run().catch((e) => { console.error(e); process.exit(1); });
