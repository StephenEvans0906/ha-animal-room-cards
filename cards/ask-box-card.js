// Ask Box card for Home Assistant: lightweight question/reply box backed by
// script.home_ask and optional todo.for_claude count. Matches HA's default light/dark theme.
(() => {
const DEFAULT_SCRIPT = "home_ask";
const DEFAULT_EXAMPLES = [
  "What's coming today?",
  "Packages?",
  "How are the snakes?",
  "Truck status",
];
const DEFAULT_FOR_CLAUDE = "todo.for_claude";
const DEFAULT_PLACEHOLDER = "Ask Anything…";
const MAX_EXCHANGES = 3;
const TIMEOUT_MS = 90000;
const MAX_TEXTAREA_PX = 112;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

class AskBoxCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    if (this._initialized) {
      this._syncConfig();
      this._syncClaudeLine();
    }
  }

  getCardSize() {
    const count = (this._exchanges && this._exchanges.length) || 0;
    return Math.max(2, 2 + count * 2);
  }

  _scriptName() {
    const raw = this._config && typeof this._config.script === "string"
      ? this._config.script.trim()
      : "";
    return raw || DEFAULT_SCRIPT;
  }

  _examples() {
    if (this._config && Array.isArray(this._config.examples)) {
      return this._config.examples
        .map((x) => (typeof x === "string" ? x.trim() : ""))
        .filter(Boolean);
    }
    return DEFAULT_EXAMPLES.slice();
  }

  _forClaudeEntity() {
    if (this._config && "for_claude_entity" in this._config) {
      const raw = this._config.for_claude_entity;
      return typeof raw === "string" ? raw.trim() : "";
    }
    return DEFAULT_FOR_CLAUDE;
  }

  _placeholder() {
    const raw = this._config && typeof this._config.placeholder === "string"
      ? this._config.placeholder.trim()
      : "";
    return raw || DEFAULT_PLACEHOLDER;
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) {
      this._init();
    } else {
      this._syncClaudeLine();
    }
  }

  disconnectedCallback() {
    this._stopTimers();
  }

  _init() {
    this._initialized = true;
    this._busy = false;
    this._conversationId = "";
    this._exchanges = [];
    this._exSeq = 0;
    this._reqSeq = 0;
    this._elapsedSec = 0;
    this._tickTimer = null;
    this._timeoutTimer = null;
    this._lastClaudeText = null;

    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
<ha-card>
  <div class="ask-row">
    <textarea class="ask-input" rows="1" aria-label="Ask a question"></textarea>
    <button class="send-btn" type="button">Send</button>
  </div>
  <div class="chips" hidden></div>
  <div class="claude-note" hidden></div>
  <div class="thinking" role="status" aria-live="polite" hidden>
    <span class="thinking-dot" aria-hidden="true"></span>
    <span class="thinking-text">Thinking… 0 s</span>
  </div>
  <div class="exchanges-wrap" hidden>
    <div class="exchanges-bar">
      <button class="clear-btn" type="button">Clear</button>
    </div>
    <div class="exchanges"></div>
  </div>
</ha-card>`;

    this._inputEl = this.shadowRoot.querySelector(".ask-input");
    this._sendBtn = this.shadowRoot.querySelector(".send-btn");
    this._chipsEl = this.shadowRoot.querySelector(".chips");
    this._claudeEl = this.shadowRoot.querySelector(".claude-note");
    this._thinkingEl = this.shadowRoot.querySelector(".thinking");
    this._thinkingTextEl = this.shadowRoot.querySelector(".thinking-text");
    this._exWrapEl = this.shadowRoot.querySelector(".exchanges-wrap");
    this._exListEl = this.shadowRoot.querySelector(".exchanges");
    this._clearBtn = this.shadowRoot.querySelector(".clear-btn");

    this._inputEl.addEventListener("input", () => this._autoSize());
    this._inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        this._sendFromInput();
      }
    });
    this._sendBtn.addEventListener("click", () => this._sendFromInput());
    this._clearBtn.addEventListener("click", () => this._clear());

    this._chipsEl.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest(".chip-btn") : null;
      if (!btn || btn.disabled || this._busy) return;
      const idx = Number(btn.dataset.chipIdx);
      const examples = this._examples();
      if (Number.isInteger(idx) && idx >= 0 && idx < examples.length) {
        this._send(examples[idx]);
      }
    });

    this._exListEl.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest(".retry-btn") : null;
      if (!btn || btn.disabled || this._busy) return;
      const id = Number(btn.dataset.retryId);
      const ex = this._exchanges.find((x) => x.id === id);
      if (ex) {
        this._send(ex.question, { retryId: ex.id });
      }
    });

    this._syncConfig();
    this._syncClaudeLine();
    this._syncBusy();
    this._renderExchanges();
  }

  _toast(message) {
    this.dispatchEvent(
      new CustomEvent("hass-notification", {
        detail: { message, duration: 4000 },
        bubbles: true,
        composed: true,
      })
    );
  }

  _autoSize() {
    const el = this._inputEl;
    if (!el) return;
    el.style.height = "auto";
    if (el.scrollHeight > 0) {
      el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_PX)}px`;
    } else {
      el.style.height = "";
    }
  }

  _syncConfig() {
    if (!this._initialized) return;
    this._inputEl.placeholder = this._placeholder();
    const examples = this._examples();
    if (!examples.length) {
      this._chipsEl.innerHTML = "";
      this._chipsEl.hidden = true;
    } else {
      this._chipsEl.innerHTML = examples
        .map((label, i) =>
          `<button class="chip-btn" type="button" data-chip-idx="${i}" ${this._busy ? "disabled" : ""}>${esc(label)}</button>`
        )
        .join("");
      this._chipsEl.hidden = false;
    }
  }

  _forClaudeCount() {
    const entity = this._forClaudeEntity();
    if (!entity || !this._hass || !this._hass.states) return 0;
    const st = this._hass.states[entity];
    if (!st || st.state === undefined || st.state === null) return 0;
    const raw = String(st.state).trim();
    if (!raw) return 0;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.floor(n);
  }

  _syncClaudeLine() {
    if (!this._initialized) return;
    const n = this._forClaudeCount();
    const text = n > 0 ? `${n} saved for Claude` : "";
    if (text === this._lastClaudeText) return;
    this._lastClaudeText = text;
    if (text) {
      this._claudeEl.textContent = text;
      this._claudeEl.hidden = false;
    } else {
      this._claudeEl.textContent = "";
      this._claudeEl.hidden = true;
    }
  }

  _syncBusy() {
    if (!this._initialized) return;
    const busy = this._busy;
    this._inputEl.disabled = busy;
    this._sendBtn.disabled = busy;
    this._clearBtn.disabled = busy;
    this._chipsEl.querySelectorAll(".chip-btn").forEach((b) => { b.disabled = busy; });
    this._exListEl.querySelectorAll(".retry-btn").forEach((b) => { b.disabled = busy; });
    this._thinkingEl.hidden = !busy;
    if (busy) {
      this._thinkingTextEl.textContent = `Thinking… ${this._elapsedSec} s`;
    }
  }

  _renderExchanges() {
    if (!this._initialized) return;
    if (!this._exchanges.length) {
      this._exWrapEl.hidden = true;
      this._exListEl.innerHTML = "";
      return;
    }
    this._exWrapEl.hidden = false;
    this._exListEl.innerHTML = this._exchanges
      .map((ex) => {
        const cls = ex.error ? "exchange error" : "exchange";
        const retryHtml = ex.error
          ? `<div class="ex-actions"><button class="retry-btn" type="button" data-retry-id="${ex.id}" ${this._busy ? "disabled" : ""}>Try Again</button></div>`
          : "";
        return `<div class="${cls}"><div class="ex-q">You: ${esc(ex.question)}</div><div class="ex-a">${esc(ex.reply)}</div>${retryHtml}</div>`;
      })
      .join("");
  }

  _stopTimers() {
    if (this._tickTimer) {
      clearInterval(this._tickTimer);
      this._tickTimer = null;
    }
    if (this._timeoutTimer) {
      clearTimeout(this._timeoutTimer);
      this._timeoutTimer = null;
    }
  }

  _sendFromInput() {
    if (this._busy || !this._inputEl) return;
    const text = this._inputEl.value.trim();
    if (!text) {
      this._toast("Type a question first");
      return;
    }
    this._send(text);
  }

  _recordExchange(question, reply, error, retryId) {
    const list = retryId
      ? this._exchanges.filter((x) => x.id !== retryId)
      : this._exchanges.slice();
    list.unshift({
      id: ++this._exSeq,
      question,
      reply,
      error: !!error,
    });
    this._exchanges = list.slice(0, MAX_EXCHANGES);
  }

  async _send(rawText, opts = {}) {
    if (this._busy) return;
    const text = String(rawText ?? "").trim();
    if (!text) return;

    const reqId = ++this._reqSeq;
    const retryId = opts.retryId || null;
    const payload = { text };
    const who = this._hass && this._hass.user && typeof this._hass.user.name === "string"
      ? this._hass.user.name.trim()
      : "";
    if (who) payload.who = who;
    if (this._conversationId) payload.conversation_id = this._conversationId;

    this._busy = true;
    this._elapsedSec = 0;
    const startMs = Date.now();
    this._syncBusy();

    this._stopTimers();
    this._tickTimer = setInterval(() => {
      const byClock = Math.floor((Date.now() - startMs) / 1000);
      this._elapsedSec = Math.max(this._elapsedSec + 1, byClock);
      if (this._thinkingTextEl) {
        this._thinkingTextEl.textContent = `Thinking… ${this._elapsedSec} s`;
      }
    }, 1000);

    const timeoutPromise = new Promise((_, reject) => {
      this._timeoutTimer = setTimeout(() => {
        const err = new Error("Timed out");
        err.isTimeout = true;
        reject(err);
      }, TIMEOUT_MS);
    });

    const scriptName = this._scriptName();
    const callPromise = Promise.resolve().then(() => {
      if (!this._hass || typeof this._hass.callService !== "function") {
        throw new Error("Home Assistant service unavailable");
      }
      return this._hass.callService("script", scriptName, payload, undefined, false, true);
    });
    callPromise.catch(() => {});

    try {
      const res = await Promise.race([callPromise, timeoutPromise]);
      if (reqId !== this._reqSeq) return;
      const out = res && typeof res === "object" ? res.response : null;
      if (!out || typeof out !== "object") {
        this._recordExchange(text, "No response received", true, retryId);
      } else if (out.ok === true) {
        const reply = out.reply != null ? String(out.reply) : "";
        const cid = typeof out.conversation_id === "string" ? out.conversation_id.trim() : "";
        this._conversationId = cid;
        this._recordExchange(text, reply, false, retryId);
        if (this._inputEl) {
          this._inputEl.value = "";
          this._autoSize();
        }
      } else {
        const errText = (out.reply != null && String(out.reply).trim())
          ? String(out.reply)
          : (out.error != null && String(out.error).trim())
            ? String(out.error)
            : "Request failed";
        this._recordExchange(text, errText, true, retryId);
      }
    } catch (e) {
      if (reqId !== this._reqSeq) return;
      const errText = (e && e.message) ? String(e.message) : String(e || "Request failed");
      this._recordExchange(text, errText, true, retryId);
    } finally {
      if (reqId === this._reqSeq) {
        this._stopTimers();
        this._busy = false;
        this._syncBusy();
        this._renderExchanges();
      }
    }
  }

  _clear() {
    if (this._busy) return;
    this._exchanges = [];
    this._conversationId = "";
    this._renderExchanges();
    this._toast("Cleared");
  }
}

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
}
ha-card {
  display: block;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  border-radius: var(--ha-card-border-radius, 12px);
  padding: 12px 14px;
  box-sizing: border-box;
}
.ask-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.ask-input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 44px;
  max-height: 112px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--secondary-background-color, #f5f5f5);
  color: var(--primary-text-color, #212121);
  font: inherit;
  font-size: 0.95em;
  line-height: 1.4;
  resize: none;
  overflow-y: auto;
  box-sizing: border-box;
}
.ask-input::placeholder {
  color: var(--secondary-text-color, #727272);
}
.ask-input:focus {
  outline: none;
  border-color: var(--primary-color, #03a9f4);
}
.ask-input:disabled {
  opacity: 0.6;
}
.send-btn {
  flex: 0 0 auto;
  min-height: 44px;
  min-width: 44px;
  padding: 10px 16px;
  border-radius: 10px;
  border: 1px solid var(--primary-color, #03a9f4);
  background: var(--primary-color, #03a9f4);
  color: var(--text-primary-color, #fff);
  font: inherit;
  font-size: 0.92em;
  font-weight: 600;
  cursor: pointer;
  box-sizing: border-box;
  touch-action: manipulation;
}
.send-btn:focus-visible,
.chip-btn:focus-visible,
.clear-btn:focus-visible,
.retry-btn:focus-visible {
  outline: 2px solid var(--primary-color, #03a9f4);
  outline-offset: 2px;
}
.send-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.chips[hidden] {
  display: none;
}
.chip-btn {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--secondary-background-color, #f5f5f5);
  color: var(--primary-text-color, #212121);
  font: inherit;
  font-size: 0.86em;
  font-weight: 500;
  line-height: 1.25;
  cursor: pointer;
  box-sizing: border-box;
  touch-action: manipulation;
  transition: border-color 0.15s ease;
}
.chip-btn:hover:not(:disabled) {
  border-color: var(--primary-color, #03a9f4);
}
.chip-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.claude-note {
  margin-top: 8px;
  font-size: 0.82em;
  color: var(--secondary-text-color, #727272);
  line-height: 1.3;
}
.claude-note[hidden] {
  display: none;
}
.thinking {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--secondary-background-color, #f5f5f5);
  color: var(--secondary-text-color, #727272);
  font-size: 0.9em;
}
.thinking[hidden] {
  display: none;
}
.thinking-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--primary-color, #03a9f4);
  flex: 0 0 auto;
  animation: ask-pulse 1.2s ease-in-out infinite;
}
@keyframes ask-pulse {
  0%, 100% { opacity: 0.3; transform: scale(0.85); }
  50% { opacity: 1; transform: scale(1.1); }
}
@media (prefers-reduced-motion: reduce) {
  .thinking-dot { animation: none; opacity: 0.8; }
}
.exchanges-wrap {
  margin-top: 10px;
  border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  padding-top: 4px;
}
.exchanges-wrap[hidden] {
  display: none;
}
.exchanges-bar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 4px;
}
.clear-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  min-width: 44px;
  padding: 8px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--secondary-text-color, #727272);
  font: inherit;
  font-size: 0.84em;
  font-weight: 600;
  cursor: pointer;
  box-sizing: border-box;
  touch-action: manipulation;
}
.clear-btn:hover:not(:disabled) {
  color: var(--primary-color, #03a9f4);
}
.clear-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.exchanges {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.exchange {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--secondary-background-color, #f5f5f5);
}
.exchange.error {
  border-color: var(--error-color, #db4437);
}
.ex-q {
  font-size: 0.85em;
  color: var(--secondary-text-color, #727272);
  margin-bottom: 4px;
  word-break: break-word;
}
.ex-a {
  font-size: 0.94em;
  line-height: 1.45;
  color: var(--primary-text-color, #212121);
  white-space: pre-wrap;
  word-break: break-word;
}
.exchange.error .ex-a {
  color: var(--error-color, #db4437);
}
.ex-actions {
  margin-top: 8px;
}
.retry-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  min-width: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--error-color, #db4437);
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--error-color, #db4437);
  font: inherit;
  font-size: 0.86em;
  font-weight: 600;
  cursor: pointer;
  box-sizing: border-box;
  touch-action: manipulation;
}
.retry-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
`;

if (!customElements.get("ask-box-card")) customElements.define("ask-box-card", AskBoxCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ask-box-card",
  name: "Ask Box",
  description: "Ask questions via a Home Assistant script and view recent replies",
});
})();
