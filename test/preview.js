// Generates self-contained light and dark preview HTML files in test/preview/
// using the built dist bundle and 100% synthetic sample data.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const bundlePath = path.join(root, "dist", "ha-animal-room-cards.js");
const outDir = path.join(__dirname, "preview");

if (!fs.existsSync(bundlePath)) {
  console.error("Missing dist/ha-animal-room-cards.js. Run `npm run build` first.");
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
const bundleCode = fs.readFileSync(bundlePath, "utf8").replace(/<\/script>/gi, "<\\/script>");

const now = new Date();
const isoAt = (dayOffset, hh, mm) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hh, mm, 0).toISOString();
const ymdAt = (dayOffset) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const syntheticBrief = {
  v: 1,
  written: isoAt(0, 5, 52),
  updated: isoAt(0, 11, 46),
  shape: "Steady day with afternoon pickup, one urgent bill, and a frozen feeder box out for delivery.",
  categories: ["Groceries", "Household", "Animals", "Auto", "Dining"],
  sections: [
    {
      key: "weather",
      title: "Weather",
      stats: [
        { label: "High", value: "68°F (20°C)" },
        { label: "Low", value: "47°F (8°C)" },
      ],
      lines: [
        { text: "Partly sunny with a light afternoon breeze, dry all day" },
      ],
    },
    {
      key: "ask",
      title: "Ask Me",
      lines: [
        {
          id: "syn-ask-1",
          text: "Northside Market $64.20 — auto-categorized as Household",
          flag: "warn",
          actions: [
            { kind: "ask_ok", label: "Looks Right" },
            { kind: "recat", label: "Recategorize" },
          ],
        },
      ],
    },
    {
      key: "due",
      title: "Due",
      lines: [
        {
          id: "syn-due-1",
          text: "City Power $124 — due today",
          flag: "urgent",
          actions: [{ kind: "paid", label: "Mark Paid", value: "124" }],
        },
        {
          id: "syn-due-queued",
          text: "Fiber Internet $70 — queued from earlier",
          actions: [{ kind: "paid", label: "Mark Paid", value: "70" }],
        },
      ],
    },
    {
      key: "stale",
      title: "Stale",
      lines: [
        {
          id: "syn-stale-1",
          text: "Schedule annual tire rotation (6 days old)",
          actions: [
            { kind: "stale_keep", label: "Keep" },
            { kind: "stale_tomorrow", label: "Tomorrow" },
            { kind: "stale_delete", label: "Delete" },
          ],
        },
      ],
    },
    {
      key: "suggestion",
      title: "Suggestions",
      lines: [
        {
          id: "syn-sugg-1",
          text: "Combine hardware store stop with afternoon pickup — saves 20 minutes",
          actions: [
            { kind: "sugg_yes", label: "Yes" },
            { kind: "sugg_no", label: "Skip" },
          ],
        },
      ],
    },
    {
      key: "leave",
      title: "Leave",
      lines: [
        { text: "Leave by 3:27 for Pine Creek soccer pickup on Oak Ave (light traffic)" },
      ],
    },
    {
      key: "today",
      title: "Today",
      lines: [
        { text: "Recycling bins to curb before noon", done: "✓ Fixed in chat" },
        { text: "9:30 am — Dentist checkup at Meadow Dental" },
        { time: "1:30–2:45 pm", text: "Project review call" },
        { text: "4:00 pm — Library book return" },
        { text: "6:15 pm — Dinner prep", done: true },
      ],
    },
    {
      key: "money",
      title: "Money",
      stats: [
        { label: "Spent MTD", value: "$1,420" },
        { label: "Bills Left", value: "$315" },
        { label: "Checking", value: "$4,890" },
      ],
      lines: [
        { text: "Groceries tracking 8% under monthly target" },
        {
          id: "syn-mon-recat",
          text: "Maple Hardware $38.45 — Misc",
          actions: [
            { kind: "recat", label: "Recategorize" },
            { kind: "ask_ok", label: "Looks Right" },
          ],
        },
      ],
    },
    {
      key: "purchases",
      title: "Purchases",
      lines: [
        {
          id: "syn-pur-1",
          text: "Corner Bakery $14.75 — Dining",
          actions: [{ kind: "recat", label: "Recategorize" }],
        },
        {
          id: "syn-pur-2",
          text: "Valley Feed Supply $42.00 — Animals",
          actions: [{ kind: "recat", label: "Recategorize" }],
        },
      ],
    },
    {
      key: "mail",
      title: "Mail & Packages",
      lines: [
        { text: "Northwind Feeders — 25 pack mice", status: "out_for_delivery", badge: "frozen" },
        { text: "Sunridge Bugs — 500 crickets", status: "in_transit", badge: "live" },
        { text: "Cedar Craft Co — shelf brackets", status: "awaiting_tracking" },
        { text: "Summit Books — paperback order", status: "delivered" },
        { text: "Mail: nothing important" },
      ],
    },
    {
      key: "handling",
      title: "No Handling",
      lines: [
        { text: "Bramble (fed Mon, ok 7:40 pm), Ember (fed Mon, ok 4:15 pm), Moss (in blue)" },
      ],
    },
    {
      key: "animals",
      title: "Animals",
      lines: [
        { text: "Fish room water change due Thursday (3 tanks)" },
        { text: "Isopod misting check completed", done: true },
      ],
    },
    {
      key: "enclosures",
      title: "Enclosures",
      lines: [
        { text: "Bramble cool side 74.0°F (23.3°C) — slightly low", flag: "warn" },
        { text: "Ember warm hide 88.5°F (31.4°C) — on target" },
      ],
    },
    {
      key: "overnight",
      title: "Overnight",
      lines: [{ text: "All doors locked; porch motion once at 2:10 am" }],
    },
    {
      key: "kitty",
      title: "Kitty",
      lines: [{ text: "Feeder dispensed 2 meals; water fountain full" }],
    },
    {
      key: "truck",
      title: "Truck",
      lines: [{ text: "Battery 82%, 245 mi range, plugged in overnight" }],
    },
    {
      key: "peak",
      title: "Peak",
      lines: [{ text: "Utility peak window 4:00–7:00 pm; pre-cool set" }],
    },
    {
      key: "ha",
      title: "HA",
      lines: [{ text: "All sensors online; backup ran at 3:00 am" }],
    },
    {
      key: "school",
      title: "School",
      lines: [
        { text: "Pine Creek science fair permission slip due Friday" },
        { text: "Early release next Wednesday at 1:15 pm" },
      ],
    },
    {
      key: "needs",
      title: "Needs You",
      lines: [
        { text: "Sign dental intake form before 9:30 am checkup", flag: "warn" },
      ],
    },
    {
      key: "heads",
      title: "Heads Up",
      lines: [
        { text: "Cold front arrives Thursday night, lows near 39°F (4°C)" },
      ],
    },
    {
      key: "garden",
      title: "Garden",
      lines: [
        { text: "Drip line Zone 2 ran 18 min at 5:30 am" },
      ],
    },
    {
      key: "inbox",
      title: "Inbox",
      lines: [
        { text: "3 unread newsletters archived; 1 shipping notice parsed" },
      ],
    },
    {
      key: "applied",
      title: "Applied from the Page",
      lines: [
        { text: "Marked Water Utility paid and kept dentist task from yesterday's taps" },
      ],
    },
  ],
};

const syntheticWeekly = {
  v: 1,
  written: isoAt(-2, 7, 15),
  updated: isoAt(-1, 14, 30),
  shape: "Midweek school pickup shift and two annual renewals to review.",
  categories: ["Subscriptions", "Household", "School"],
  sections: [
    {
      key: "flagged",
      title: "Flagged",
      lines: [
        {
          id: "syn-w-1",
          text: "Vehicle registration renewal $135 — due Friday",
          flag: "urgent",
          actions: [{ kind: "paid", label: "Mark Paid", value: "135" }],
        },
      ],
    },
    {
      key: "week",
      title: "Week Ahead",
      lines: [
        { text: "Cooler Thursday–Friday with highs near 61°F (16°C)" },
      ],
    },
    {
      key: "renewals",
      title: "Renewals",
      lines: [
        {
          id: "syn-w-2",
          text: "Cloud backup plan $48/yr renews Dec 15 — keep?",
          actions: [
            { kind: "sugg_yes", label: "Yes" },
            { kind: "sugg_no", label: "Skip" },
          ],
        },
      ],
    },
  ],
};

const syntheticReplies = [
  {
    uid: "rep-1",
    summary: "Fiber Internet $70 · Mark Paid",
    status: "needs_action",
    description: JSON.stringify({ kind: "paid", ref: "syn-due-queued", value: "70", ts: isoAt(0, 6, 10) }),
  },
];

const THEMES = {
  light: {
    pageBg: "#fafafa",
    vars: {
      "--ha-card-background": "#ffffff",
      "--card-background-color": "#ffffff",
      "--secondary-background-color": "#f3f5f8",
      "--primary-text-color": "#212121",
      "--secondary-text-color": "#616161",
      "--divider-color": "rgba(0, 0, 0, 0.12)",
      "--primary-color": "#03a9f4",
      "--error-color": "#db4437",
      "--warning-color": "#f57c00",
      "--success-color": "#2e7d32",
      "--ha-card-border-radius": "12px",
    },
  },
  dark: {
    pageBg: "#111111",
    vars: {
      "--ha-card-background": "#1c1c1e",
      "--card-background-color": "#1c1c1e",
      "--secondary-background-color": "#26282c",
      "--primary-text-color": "#f1f3f4",
      "--secondary-text-color": "#9aa0a6",
      "--divider-color": "rgba(255, 255, 255, 0.14)",
      "--primary-color": "#4fc3f7",
      "--error-color": "#ef5350",
      "--warning-color": "#ffb74d",
      "--success-color": "#66bb6a",
      "--ha-card-border-radius": "12px",
    },
  },
};

let briefData = syntheticBrief;
let weeklyData = syntheticWeekly;
let repliesData = syntheticReplies;

if (process.env.BRIEF_JSON) {
  const loaded = JSON.parse(fs.readFileSync(process.env.BRIEF_JSON, "utf8"));
  briefData = loaded && loaded.Brief ? loaded.Brief : null;
  weeklyData = loaded && loaded.Weekly ? loaded.Weekly : null;
  repliesData = loaded && Array.isArray(loaded.Replies) ? loaded.Replies : [];
}

const morningBriefItems = [];
if (briefData) morningBriefItems.push({ uid: "b1", summary: "Brief", description: JSON.stringify(briefData) });
if (weeklyData) morningBriefItems.push({ uid: "w1", summary: "Weekly", description: JSON.stringify(weeklyData) });

function renderHtml(themeName, theme) {
  const varsCss = Object.entries(theme.vars).map(([k, v]) => `  ${k}: ${v};`).join("\n");
  const dataJson = JSON.stringify({
    "todo.morning_brief": morningBriefItems,
    "todo.brief_replies": repliesData,
  }).replace(/<\/script>/gi, "<\\/script>");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Morning Brief Preview (${themeName})</title>
<style>
:root {
${varsCss}
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 16px;
  background: ${theme.pageBg};
  color: var(--primary-text-color);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
#mount {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
}
#toast {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 16px;
  border-radius: 8px;
  background: var(--primary-text-color);
  color: var(--ha-card-background);
  font-size: 0.9em;
  display: none;
  z-index: 99;
}
</style>
</head>
<body>
<div id="mount"></div>
<div id="toast"></div>
<script>
if (!customElements.get("ha-card")) {
  customElements.define("ha-card", class extends HTMLElement {});
}
if (!customElements.get("ha-icon")) {
  customElements.define("ha-icon", class extends HTMLElement {
    connectedCallback() {
      this.style.display = "inline-block";
      this.style.width = "10px";
      this.style.height = "10px";
      this.style.borderRadius = "50%";
      this.style.background = "currentColor";
      this.style.opacity = "0.65";
      this.setAttribute("aria-hidden", "true");
    }
  });
}
</script>
<script>
${bundleCode}
</script>
<script>
const PREVIEW_DATA = ${dataJson};
const fakeHass = {
  connection: {
    subscribeMessage(cb, msg) {
      setTimeout(() => cb({ items: PREVIEW_DATA[msg.entity_id] || [] }), 0);
      return Promise.resolve(() => {});
    },
    async sendMessagePromise(m) {
      console.log("brief_reply", m);
      return { response: { ok: true } };
    },
  },
};
const toastEl = document.getElementById("toast");
let toastTimer = null;
document.body.addEventListener("hass-notification", (e) => {
  toastEl.textContent = e.detail && e.detail.message ? e.detail.message : "";
  toastEl.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.display = "none"; }, 3000);
});
const card = document.createElement("morning-brief-card");
card.style.width = "100%";
card.setConfig({});
document.getElementById("mount").appendChild(card);
card.hass = fakeHass;
</script>
</body>
</html>
`;
}

const syntheticPackages = [
  {
    uid: "pkg-1",
    summary: "Sunridge Bugs — 500 Crickets",
    status: "needs_action",
    description: [
      "Out for Delivery · FedEx …9012",
      "Status: Out for Delivery",
      "Carrier: FedEx",
      "Tracking: 123456789012",
      `ETA: ${ymdAt(0)}`,
      "Live: yes",
      `Updated: ${ymdAt(0)} 08:15`,
    ].join("\n"),
  },
  {
    uid: "pkg-2",
    summary: "Meadow Terrariums — Live Moss Starter Kit",
    status: "needs_action",
    description: [
      "Status: In Transit",
      "Carrier: UPS",
      "Tracking: 1Z999AA10123456784",
      `ETA: ${ymdAt(1)}`,
      "Live: live plants",
      `Updated: ${ymdAt(0)} 06:40`,
    ].join("\n"),
  },
  {
    uid: "pkg-3",
    summary: "Northwind Feeders — Ceramic Heat Emitter",
    status: "needs_action",
    description: [
      "Status: Weather delay",
      "Carrier: USPS",
      "Tracking: 9400111899223456783291",
      `ETA: ${ymdAt(-2)}`,
      "Live: no",
      `Updated: ${ymdAt(0)} 07:05`,
    ].join("\n"),
  },
  {
    uid: "pkg-4",
    summary: "Cedar Craft Co — Brass Shelf Brackets (Set of 4)",
    status: "needs_action",
    description: [
      "Status: Shipped",
      "Carrier: DHL",
      "Tracking: 7788990011",
      `ETA: ${ymdAt(3)}`,
    ].join("\n"),
  },
  {
    uid: "pkg-5",
    summary: "Digital Hygrometer Probe Replacement Pack",
    status: "needs_action",
    description: [
      "Status: Processing",
      "Seller: Amazon",
      "Order: 111-2222222-3333333",
      `ETA: ${ymdAt(10)}`,
    ].join("\n"),
  },
  {
    uid: "pkg-6",
    summary: "Handmade Terrarium Driftwood Piece",
    status: "needs_action",
    description: "Status: Order placed",
  },
  {
    uid: "pkg-unknown",
    summary: "Unknown USPS Package",
    status: "needs_action",
    description: [
      "Status: In Transit",
      "Carrier: USPS",
      "Shipper: Shopify",
      "Tracking: 9400111899223456784412",
      `ETA: ${ymdAt(2)}`,
      "Suggest: pkg-6 | Handmade Terrarium Driftwood Piece",
    ].join("\n"),
  },
  {
    uid: "pkg-7",
    summary: "Summit Books — Field Guide to Mosses",
    status: "completed",
    description: [
      "Status: Delivered (confirmed)",
      "Carrier: USPS",
      "Tracking: 9200190123456789012345",
      `ETA: ${ymdAt(0)}`,
      `Updated: ${ymdAt(0)} 10:42`,
    ].join("\n"),
  },
  {
    uid: "pkg-8",
    summary: "Old Completed Package (Should Be Hidden)",
    status: "completed",
    description: `Status: Delivered\nUpdated: ${ymdAt(-3)} 14:00`,
  },
];

let packagesData = syntheticPackages;
if (process.env.PACKAGES_JSON) {
  const loadedPkg = JSON.parse(fs.readFileSync(process.env.PACKAGES_JSON, "utf8"));
  packagesData = loadedPkg && Array.isArray(loadedPkg.items) ? loadedPkg.items : [];
}

function renderPackagesHtml(themeName, theme) {
  const varsCss = Object.entries(theme.vars).map(([k, v]) => `  ${k}: ${v};`).join("\n");
  const dataJson = JSON.stringify(packagesData).replace(/<\/script>/gi, "<\\/script>");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Packages Card Preview (${themeName})</title>
<style>
:root {
${varsCss}
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 16px;
  background: ${theme.pageBg};
  color: var(--primary-text-color);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
#mount {
  width: 100%;
  margin: 0 auto;
}
#toast {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 16px;
  border-radius: 8px;
  background: var(--primary-text-color);
  color: var(--ha-card-background);
  font-size: 0.9em;
  display: none;
  z-index: 99;
}
</style>
</head>
<body>
<div id="mount"></div>
<div id="toast"></div>
<script>
if (!customElements.get("ha-card")) {
  customElements.define("ha-card", class extends HTMLElement {});
}
if (!customElements.get("ha-icon")) {
  customElements.define("ha-icon", class extends HTMLElement {
    connectedCallback() {
      this.style.display = "inline-block";
      this.style.width = "18px";
      this.style.height = "18px";
      this.style.borderRadius = "4px";
      this.style.background = "currentColor";
      this.style.opacity = "0.55";
      this.setAttribute("aria-hidden", "true");
    }
  });
}
</script>
<script>
${bundleCode}
</script>
<script>
let PREVIEW_ITEMS = ${dataJson};
let subCb = null;
const fakeHass = {
  states: {
    "todo.packages": { state: String(PREVIEW_ITEMS.length), last_updated: new Date().toISOString(), last_changed: new Date().toISOString() },
  },
  connection: {
    subscribeMessage(cb, msg) {
      subCb = cb;
      setTimeout(() => cb({ items: PREVIEW_ITEMS }), 0);
      return Promise.resolve(() => { subCb = null; });
    },
    async sendMessagePromise(m) {
      if (m && m.type === "todo/item/list") return { items: PREVIEW_ITEMS };
      if (m && m.type === "call_service" && m.domain === "script" && m.service === "package_link") {
        const fromUid = m.service_data && m.service_data.from_uid;
        const toUid = m.service_data && m.service_data.to_uid;
        const fromItem = PREVIEW_ITEMS.find((it) => it.uid === fromUid);
        const toItem = PREVIEW_ITEMS.find((it) => it.uid === toUid);
        if (!fromItem || !toItem) {
          return { response: { ok: false, error: "Package not found" } };
        }
        PREVIEW_ITEMS = PREVIEW_ITEMS.filter((it) => it.uid !== fromUid);
        if (subCb) subCb({ items: PREVIEW_ITEMS });
        return { response: { ok: true, summary: "Linked into " + toItem.summary } };
      }
      return {};
    },
  },
  async callService(domain, service, data) {
    if (domain === "todo" && service === "update_item" && data && data.rename) {
      PREVIEW_ITEMS = PREVIEW_ITEMS.map((it) => it.uid === data.item ? { ...it, summary: data.rename } : it);
      if (subCb) subCb({ items: PREVIEW_ITEMS });
    }
  },
};
const toastEl = document.getElementById("toast");
let toastTimer = null;
document.body.addEventListener("hass-notification", (e) => {
  toastEl.textContent = e.detail && e.detail.message ? e.detail.message : "";
  toastEl.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.display = "none"; }, 3000);
});
const card = document.createElement("packages-card");
card.style.width = "100%";
card.setConfig({ title: "Packages" });
document.getElementById("mount").appendChild(card);
card.hass = fakeHass;
</script>
</body>
</html>
`;
}

function renderAskBoxHtml(themeName, theme) {
  const varsCss = Object.entries(theme.vars).map(([k, v]) => `  ${k}: ${v};`).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ask Box Preview (${themeName})</title>
<style>
:root {
${varsCss}
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 16px;
  background: ${theme.pageBg};
  color: var(--primary-text-color);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
#mount {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
}
#toast {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 16px;
  border-radius: 8px;
  background: var(--primary-text-color);
  color: var(--ha-card-background);
  font-size: 0.9em;
  display: none;
  z-index: 99;
}
</style>
</head>
<body>
<div id="mount"></div>
<div id="toast"></div>
<script>
if (!customElements.get("ha-card")) {
  customElements.define("ha-card", class extends HTMLElement {});
}
</script>
<script>
${bundleCode}
</script>
<script>
let turn = 0;
const fakeHass = {
  user: { name: "Alex" },
  states: {
    "todo.for_claude": { state: "2" },
  },
  async callService(domain, service, data) {
    await new Promise((r) => setTimeout(r, 1500));
    turn++;
    const q = String((data && data.text) || "").toLowerCase();
    let reply = "All systems look steady today.\\nNo urgent alerts are open.";
    if (q.includes("package")) {
      reply = "2 packages on the way:\\n• Sunridge Bugs — Out for Delivery today\\n• Cedar Craft Co — Arriving Friday";
    } else if (q.includes("snake")) {
      reply = "Bramble and Ember are both on schedule.\\nWarm hides are within target at 88.5°F (31.4°C).";
    } else if (q.includes("truck")) {
      reply = "Truck battery is at 82% with 245 mi (394 km) range, plugged in.";
    } else if (q.includes("coming")) {
      reply = "Today: dentist at 9:30 am, project review at 1:30 pm, and soccer pickup at 3:27 pm.";
    }
    return {
      response: {
        ok: true,
        reply,
        conversation_id: "preview-conv-" + turn,
      },
    };
  },
};
const toastEl = document.getElementById("toast");
let toastTimer = null;
document.body.addEventListener("hass-notification", (e) => {
  toastEl.textContent = e.detail && e.detail.message ? e.detail.message : "";
  toastEl.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.display = "none"; }, 3000);
});
const card = document.createElement("ask-box-card");
card.style.width = "100%";
card.setConfig({});
document.getElementById("mount").appendChild(card);
card.hass = fakeHass;
</script>
</body>
</html>
`;
}

for (const [name, theme] of Object.entries(THEMES)) {
  const outPath = path.join(outDir, `out-${name}.html`);
  fs.writeFileSync(outPath, renderHtml(name, theme), "utf8");
  console.log(`wrote ${path.relative(root, outPath)}`);

  const pkgPath = path.join(outDir, `packages-${name}.html`);
  fs.writeFileSync(pkgPath, renderPackagesHtml(name, theme), "utf8");
  console.log(`wrote ${path.relative(root, pkgPath)}`);

  const askPath = path.join(outDir, `askbox-${name}.html`);
  fs.writeFileSync(askPath, renderAskBoxHtml(name, theme), "utf8");
  console.log(`wrote ${path.relative(root, askPath)}`);
}
