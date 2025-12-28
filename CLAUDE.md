# GA4 Dashboard — Development Manual (v2 Architecture)

Always read [README.md](README.md) for the original v1 documentation.

## Overview

This project is a **100% front-end** GA4 analytics dashboard built for **Neocities** hosting (no build step, no server). It uses **ES Modules**, Google OAuth, and the GA4 Data API + Admin API.

**Key principle**: Modular, declarative, token-efficient architecture optimized for AI collaboration.

---

## Architecture Comparison

### v1 (Parent + Children)
- **Structure**: Single parent.html + separate HTML files per feature
- **Size**: ~2,800 lines of code
- **Repetition**: Each feature ~175 lines with duplicated logic
- **Issues**: Tight coupling, hard to maintain, inefficient for AI context

### v2 (ES Modules + Declarative Features)
- **Structure**: Modular ES6 modules with clear separation of concerns
- **Size**: ~1,800 lines (36% reduction)
- **Repetition**: Each feature ~120 lines using declarative schemas
- **Benefits**: DRY, easy to maintain, token-efficient for AI

---

## Project Structure

```
ga4dashs/
├── index-v2.html          # Entry point (30 lines)
├── app.js                 # Bootstrap (imports features, manages lifecycle)
├── styles.css             # All CSS extracted (360+ lines)
│
├── core/                  # Shared utilities
│   ├── config.js          # Centralized config (CLIENT_ID, SCOPES, LIMITS)
│   ├── state.js           # Global state management
│   ├── dom.js             # DOM helpers ($id, qs, setText, h)
│   ├── fmt.js             # Formatters (fmtInt, fmtMoney, fmtPct, fmtDurationSec)
│   ├── csv.js             # CSV export (toCsv, downloadCsv)
│   ├── ga4.js             # GA4 helpers (filters, runItemReportWithFallback)
│   └── tableFeature.js    # Generic table renderer (declarative schemas)
│
├── src/                   # API layer
│   ├── oauth.js           # Google Identity Services (initGIS, createTokenClient)
│   ├── adminApi.js        # Admin API (listAllProperties)
│   └── dataApi.js         # Data API (runReport, getMetric, getDim, safeNum)
│
└── features/              # Declarative feature modules
    ├── mde.js             # Metrics by page type
    ├── channels.js        # Channel analysis
    ├── page-types.js      # Page type sessions/bounce/duration
    ├── states.js          # Region analysis
    ├── product-categories.js  # Item category analysis
    └── products.js        # Item product analysis
```

---

## Core Modules

### core/config.js
Centralized configuration to avoid magic numbers.

```javascript
export const CLIENT_ID = "458615975852-a3dqiafvnvqec91ojq10975uomcmrlcn.apps.googleusercontent.com";
export const SCOPES = "https://www.googleapis.com/auth/analytics.readonly";
export const WEEKS = 4;
export const LIMITS = {
  STATES: 15,
  CATEGORIES: 15,
  PRODUCTS: 25,
  CHANNELS: 15,
};
```

### core/state.js
Single source of truth for app state.

```javascript
export const state = {
  accessToken: null,
  propertyId: null,
  properties: [],
  dateRange: { startDate: "", endDate: "" },
  tokenClient: null,
  last: {
    mde: null,
    channels: null,
    pageTypes: null,
    states: null,
    categories: null,
    products: null,
  },
};
```

### core/dom.js
DOM manipulation helpers to reduce repetition.

```javascript
export const $id = (id) => document.getElementById(id);
export const qs = (selector, root = document) => root.querySelector(selector);
export const qsa = (selector, root = document) => root.querySelectorAll(selector);

export function setText(id, text) {
  const el = $id(id);
  if (el) el.textContent = text;
}

export function setDisabled(id, disabled) {
  const el = $id(id);
  if (el) el.disabled = disabled;
}

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const child of children) {
    if (typeof child === "string") el.appendChild(document.createTextNode(child));
    else el.appendChild(child);
  }
  return el;
}
```

### core/fmt.js
Formatting utilities used throughout the app.

```javascript
export function fmtInt(n) {
  return Math.round(n).toLocaleString("pt-BR");
}

export function fmtMoney(n) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function fmtPct(n) {
  return (n * 100).toFixed(2) + "%";
}

export function fmtDurationSec(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}m ${s}s`;
}

export function todayStamp() {
  return new Date().toISOString().slice(0, 16).replace("T", "_");
}

export function safeFilePart(s) {
  return s.replace(/[^a-z0-9_-]/gi, "_");
}

export function toISODate(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
```

### core/csv.js
CSV export utilities.

```javascript
export function toCsv(headers, rows) {
  const escape = (v) => {
    const s = String(v ?? "");
    return s.includes(",") || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(escape).join(",")];
  for (const row of rows) {
    lines.push(row.map(escape).join(","));
  }
  return lines.join("\n");
}

export function downloadText(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename, headers, rows) {
  const csv = toCsv(headers, rows);
  downloadText(filename, csv);
}
```

### core/ga4.js
GA4 API helpers including filter builders and fallback strategies.

**IMPORTANT CONTRACT**: When using item dimensions (itemName, itemCategory), use `runItemReportWithFallback()` instead of `runReport()`. This automatically tries `activeUsers` first and falls back to `itemViewEvents` if incompatible.

```javascript
import { runReport } from "../src/dataApi.js";

// Filter builders
export function makeStringFilter(fieldName, matchType, value, caseSensitive = false) {
  return {
    fieldName,
    stringFilter: { matchType, value, caseSensitive },
  };
}

export function andGroup(expressions) {
  return { andGroup: { expressions } };
}

export function orGroup(expressions) {
  return { orGroup: { expressions } };
}

export function notExpression(expression) {
  return { notExpression: expression };
}

// Metric value extractor
export function getSingleMetricValue(report, metricIndex = 0, fallback = 0) {
  const v = report?.rows?.[0]?.metricValues?.[metricIndex]?.value;
  return v ? Number(v) : fallback;
}

// Fallback: activeUsers → itemViewEvents
export async function runItemReportWithFallback(
  accessToken,
  dateRange,
  propertyId,
  { dimensionName, limit = 15, orderMetric = "itemRevenue" }
) {
  const primaryUsersMetric = "activeUsers";
  const fallbackUsersMetric = "itemViewEvents";

  const base = {
    dimensions: [{ name: dimensionName }],
    metrics: [
      { name: primaryUsersMetric },
      { name: "itemRevenue" },
      { name: "itemsAddedToCart" },
      { name: "itemsCheckedOut" },
      { name: "itemsPurchased" },
    ],
    orderBys: [{ metric: { metricName: orderMetric }, desc: true }],
    limit: String(limit),
  };

  try {
    const report = await runReport(accessToken, dateRange, propertyId, base);
    return { usersMetric: primaryUsersMetric, report };
  } catch (e) {
    const msg = String(e.message || e);
    const isCompat = /incompatible|INVALID_ARGUMENT|Please remove|dimensions & metrics are incompatible/i.test(msg);

    if (!isCompat) throw e;

    const report = await runReport(accessToken, dateRange, propertyId, {
      ...base,
      metrics: [
        { name: fallbackUsersMetric },
        { name: "itemRevenue" },
        { name: "itemsAddedToCart" },
        { name: "itemsCheckedOut" },
        { name: "itemsPurchased" },
      ],
    });
    return { usersMetric: fallbackUsersMetric, report };
  }
}
```

### core/tableFeature.js
Generic table renderer that accepts declarative schemas. This is the **key to reducing code repetition**.

```javascript
import * as fmt from "./fmt.js";
import { downloadCsv } from "./csv.js";
import { h } from "./dom.js";

export function createTableFeature(schema) {
  return {
    id: schema.id,
    state: {},

    render({ mount }) {
      mount.innerHTML = "";

      // Header
      const header = h("div", { class: "sectionHeader" },
        h("h2", {}, schema.title),
        h("div", { class: "sectionActions" },
          h("button", {
            id: `${schema.id}CsvBtn`,
            class: "ghost",
            disabled: true,
          }, "CSV ↓")
        )
      );

      // Table
      const table = h("table", {});
      const thead = h("thead", { class: schema.theadClass || "thead-blue" });
      const theadRow = h("tr", {});
      for (const col of schema.columns) {
        theadRow.appendChild(h("th", { class: col.align === "right" ? "right" : "" }, col.label));
      }
      thead.appendChild(theadRow);
      table.appendChild(thead);

      const tbody = h("tbody", { id: `${schema.id}Tbody` });
      table.appendChild(tbody);

      mount.appendChild(header);
      mount.appendChild(table);
    },

    setDownloadsEnabled(on, { root }) {
      const btn = root.querySelector(`#${schema.id}CsvBtn`);
      if (btn) btn.disabled = !on;
    },

    async load({ propertyId, root, api, ui, state }) {
      try {
        this.state.propertyId = propertyId;

        const data = await schema.fetchData({ propertyId, api });
        const tbody = root.querySelector(`#${schema.id}Tbody`);
        tbody.innerHTML = "";

        // Render rows
        for (const row of data.rows) {
          const mappedRow = schema.rowMap(row);
          const tr = h("tr", {});
          for (const col of schema.columns) {
            const val = mappedRow[col.key];
            let formatted;
            if (col.format === "int") formatted = fmt.fmtInt(val);
            else if (col.format === "money") formatted = fmt.fmtMoney(val);
            else if (col.format === "pct") formatted = fmt.fmtPct(val);
            else if (col.format === "duration") formatted = fmt.fmtDurationSec(val);
            else formatted = val;

            tr.appendChild(h("td", { class: col.align === "right" ? "right" : "" }, formatted));
          }
          tbody.appendChild(tr);
        }

        // Render totals if present
        if (data.totals && schema.totalMap) {
          const mappedTotals = schema.totalMap(data.totals);
          const tr = h("tr", { class: "totalRow" });
          for (const col of schema.columns) {
            const val = mappedTotals[col.key];
            let formatted;
            if (col.format === "int") formatted = fmt.fmtInt(val);
            else if (col.format === "money") formatted = fmt.fmtMoney(val);
            else if (col.format === "pct") formatted = fmt.fmtPct(val);
            else if (col.format === "duration") formatted = fmt.fmtDurationSec(val);
            else formatted = val;

            tr.appendChild(h("td", { class: col.align === "right" ? "right" : "" }, formatted));
          }
          tbody.appendChild(tr);
        }

        // Setup CSV download
        this.state.lastData = data;
        const btn = root.querySelector(`#${schema.id}CsvBtn`);
        if (btn) {
          btn.onclick = () => {
            const csvRows = data.rows.map((r) => schema.csvRow(r));
            if (data.totals && schema.csvTotalRow) {
              csvRows.push(schema.csvTotalRow(data.totals));
            }
            downloadCsv(
              `${schema.id}_${fmt.todayStamp()}.csv`,
              schema.csvHeaders,
              csvRows
            );
          };
        }
      } catch (e) {
        console.error(`[${schema.id}] Error:`, e);
        ui.setStatus(`Erro ao carregar ${schema.title}: ${e.message}`, true);
      }
    },
  };
}
```

---

## API Layer (src/)

### src/oauth.js
Google Identity Services initialization and token client creation.

```javascript
import { CLIENT_ID, SCOPES } from "../core/config.js";

export function initGoogleIdentityServices() {
  return new Promise((resolve) => {
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      function checkReady() {
        if (window.google?.accounts?.oauth2) {
          resolve();
        } else {
          setTimeout(checkReady, 50);
        }
      }
      checkReady();
    };
    document.head.appendChild(script);
  });
}

export function createTokenClient(callback) {
  return google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback,
  });
}
```

### src/adminApi.js
Lists all GA4 properties from the Admin API.

```javascript
export async function listAllProperties(accessToken) {
  const all = [];
  let pageToken = null;

  while (true) {
    const url = new URL("https://analyticsadmin.googleapis.com/v1beta/accountSummaries");
    url.searchParams.set("pageSize", "200");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) throw new Error(`Admin API ${res.status}: ${await res.text()}`);

    const data = await res.json();
    const summaries = data.accountSummaries || [];

    for (const acc of summaries) {
      const accName = acc.displayName || acc.name || "Conta";
      const props = acc.propertySummaries || [];
      for (const p of props) {
        const propertyId = (p.property || "").split("/")[1] || "";
        if (!propertyId) continue;
        all.push({
          propertyId,
          label: `${p.displayName || "Property"} — ${accName} (ID: ${propertyId})`,
        });
      }
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  all.sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  return all;
}
```

### src/dataApi.js
GA4 Data API wrapper with helpers.

```javascript
const API_BASE = "https://analyticsdata.googleapis.com/v1beta";

export async function runReport(accessToken, dateRange, propertyId, body) {
  const url = `${API_BASE}/properties/${propertyId}:runReport`;
  const payload = { dateRanges: [dateRange], ...body };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Data API ${res.status}: ${text}`);
  }
  return res.json();
}

export function getMetric(report, index, fallback = 0) {
  const v = report?.rows?.[0]?.metricValues?.[index]?.value;
  return v ? Number(v) : fallback;
}

export function getDim(row, index, fallback = "(not set)") {
  const v = row?.dimensionValues?.[index]?.value;
  return (v || fallback).trim();
}

export function safeNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
```

---

## Features (Declarative Pattern)

Each feature is a **declarative schema** that describes:
1. **CONTRACT**: What dimensions/metrics it uses and any special logic (documented at top of file)
2. **Columns**: What to display in the table
3. **fetchData**: How to get the data from GA4 API
4. **CSV**: How to export to CSV

### Example: features/product-categories.js

```javascript
/**
 * Product Categories Feature
 * CONTRACT: Uses itemCategory dimension with fallback activeUsers → itemViewEvents
 */

import { createTableFeature } from "../core/tableFeature.js";
import * as ga4 from "../core/ga4.js";
import { LIMITS } from "../core/config.js";

export default createTableFeature({
  id: "product-categories",
  title: "Product Category Analysis",
  theadClass: "thead-blue",

  columns: [
    { key: "label", label: "Product Category", align: "left", format: "text" },
    { key: "users", label: "Users", align: "right", format: "int" },
    { key: "revenue", label: "Revenue", align: "right", format: "money" },
    { key: "addToCart", label: "Add to Cart", align: "right", format: "int" },
    { key: "checkout", label: "Checkout", align: "right", format: "int" },
    { key: "purchased", label: "Purchased", align: "right", format: "int" },
    { key: "ecvr", label: "eCVR%", align: "right", format: "pct" },
    { key: "rpv", label: "RPV", align: "right", format: "money" },
    { key: "aov", label: "AOV", align: "right", format: "money" },
  ],

  async fetchData({ propertyId, api }) {
    const { usersMetric, report } = await ga4.runItemReportWithFallback(
      api.accessToken,
      api.dateRange,
      propertyId,
      { dimensionName: "itemCategory", limit: LIMITS.CATEGORIES }
    );

    const rows = (report.rows || []).map((row) => {
      const label = ga4.getDim(row, 0);
      const users = ga4.safeNum(row.metricValues[0]?.value);
      const revenue = ga4.safeNum(row.metricValues[1]?.value);
      const addToCart = ga4.safeNum(row.metricValues[2]?.value);
      const checkout = ga4.safeNum(row.metricValues[3]?.value);
      const purchased = ga4.safeNum(row.metricValues[4]?.value);

      return {
        label,
        users,
        revenue,
        addToCart,
        checkout,
        purchased,
        ecvr: users > 0 ? purchased / users : 0,
        rpv: users > 0 ? revenue / users : 0,
        aov: purchased > 0 ? revenue / purchased : 0,
      };
    });

    return { rows, totals: null };
  },

  rowMap: (row) => row,
  totalMap: null,

  csvHeaders: [
    "product_category", "users", "revenue", "add_to_cart",
    "checkout", "purchased", "ecvr_percent", "rpv", "aov"
  ],

  csvRow: (row) => [
    row.label,
    Math.round(row.users),
    +row.revenue.toFixed(2),
    Math.round(row.addToCart),
    Math.round(row.checkout),
    Math.round(row.purchased),
    +(row.ecvr * 100).toFixed(2),
    +row.rpv.toFixed(2),
    +row.aov.toFixed(2),
  ],
});
```

---

## Bootstrap (app.js)

The main entry point that ties everything together.

```javascript
import * as fmt from "./core/fmt.js";
import { state } from "./core/state.js";
import { $id, setText, setDisabled } from "./core/dom.js";
import { initGoogleIdentityServices, createTokenClient } from "./src/oauth.js";
import { listAllProperties } from "./src/adminApi.js";

// Import features
import productCategoriesFeature from "./features/product-categories.js";
import productsFeature from "./features/products.js";
import channelsFeature from "./features/channels.js";
import statesFeature from "./features/states.js";
import pageTypesFeature from "./features/page-types.js";
import mdeFeature from "./features/mde.js";

const FEATURES = [
  mdeFeature,
  channelsFeature,
  pageTypesFeature,
  statesFeature,
  productCategoriesFeature,
  productsFeature,
];

function setDefaultDateRange() {
  const end = new Date();
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 29);

  state.dateRange = {
    startDate: fmt.toISODate(start),
    endDate: fmt.toISODate(end),
  };

  $id("startDateInput").value = state.dateRange.startDate;
  $id("endDateInput").value = state.dateRange.endDate;
}

function updateDateRangeUI() {
  setText("rangeTag", `${state.dateRange.startDate} → ${state.dateRange.endDate}`);
  setText("startPill", state.dateRange.startDate);
  setText("endPill", state.dateRange.endDate);
}

function setStatus(msg, isError = false) {
  const statusBox = $id("statusBox");
  statusBox.textContent = msg;
  statusBox.classList.toggle("danger", isError);
}

function renderFeatures() {
  const mount = $id("analysisMount");
  mount.innerHTML = "";

  for (const feature of FEATURES) {
    const section = document.createElement("div");
    section.id = `${feature.id}Section`;
    mount.appendChild(section);

    feature.render({ mount: section, root: section });
  }
}

async function loadFeatures() {
  if (!state.currentPropertyId || !state.accessToken) return;

  setStatus("Carregando análises…");

  const api = {
    accessToken: state.accessToken,
    dateRange: state.dateRange,
  };

  const ui = { setStatus };

  const loadPromises = FEATURES.map((feature) =>
    feature.load({
      propertyId: state.currentPropertyId,
      root: $id(`${feature.id}Section`),
      api,
      ui,
      state: feature.state || {},
    })
  );

  try {
    await Promise.all(loadPromises);
    setStatus("OK. Todas as análises carregadas.");

    for (const feature of FEATURES) {
      if (feature.setDownloadsEnabled) {
        feature.setDownloadsEnabled(true, {
          root: $id(`${feature.id}Section`),
        });
      }
    }
  } catch (e) {
    console.error(e);
    setStatus(`Erro: ${e.message || e}`, true);
  }
}

async function onPropertyChange() {
  const propertyId = $id("propertySelect").value;
  setText("propertyIdPill", `properties/${propertyId}`);
  state.currentPropertyId = propertyId;

  await loadFeatures();
}

function onDateRangeChange() {
  const start = $id("startDateInput").value;
  const end = $id("endDateInput").value;

  if (!start || !end) return;
  if (start > end) {
    setStatus("Intervalo inválido: data inicial não pode ser maior que data final.", true);
    return;
  }

  state.dateRange = { startDate: start, endDate: end };
  updateDateRangeUI();

  if (state.currentPropertyId) {
    loadFeatures();
  }
}

async function handleAuth() {
  await initGoogleIdentityServices();

  state.tokenClient = createTokenClient(async (resp) => {
    if (resp.error) {
      setStatus(`Erro no login: ${resp.error}`, true);
      console.error(resp);
      return;
    }

    state.accessToken = resp.access_token;
    setStatus("Conectado. Listando propriedades GA4…");

    try {
      const props = await listAllProperties(state.accessToken);
      if (!props.length) {
        setStatus("Conectou, mas não encontrei propriedades GA4 nesse usuário.", true);
        return;
      }

      state.properties = props;

      const sel = $id("propertySelect");
      sel.innerHTML = "";
      for (const p of props) {
        const opt = document.createElement("option");
        opt.value = p.propertyId;
        opt.textContent = p.label;
        sel.appendChild(opt);
      }

      $id("propertyRow").style.display = "flex";
      setDisabled("applyDateBtn", false);
      setDisabled("reconnectBtn", false);

      sel.selectedIndex = 0;
      await onPropertyChange();
    } catch (e) {
      console.error(e);
      setStatus(`Falha ao listar propriedades: ${e.message || e}`, true);
    }
  });

  setDisabled("connectBtn", false);
  setDisabled("reconnectBtn", false);
  setStatus("Pronto. Clique em "Conectar ao Google Analytics".");
}

async function init() {
  setDefaultDateRange();
  updateDateRangeUI();
  renderFeatures();

  $id("connectBtn").addEventListener("click", () => {
    if (state.tokenClient) state.tokenClient.requestAccessToken();
  });

  $id("reconnectBtn").addEventListener("click", () => {
    if (state.tokenClient) state.tokenClient.requestAccessToken({ prompt: "select_account" });
  });

  $id("applyDateBtn").addEventListener("click", onDateRangeChange);
  $id("propertySelect").addEventListener("change", onPropertyChange);
  $id("dlAllPdfBtn").addEventListener("click", () => {
    if (state.currentPropertyId) window.print();
  });

  await handleAuth();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
```

---

## Key Principles

### 1. Declarative over Imperative
Define **what** you want, not **how** to do it. Features are schemas processed by `createTableFeature()`.

### 2. DRY (Don't Repeat Yourself)
Common logic lives in `core/` and `src/`. Features only contain business logic specific to that analysis.

### 3. Separation of Concerns
- **core/**: Utilities (formatting, CSV, DOM helpers)
- **src/**: API layer (OAuth, Admin API, Data API)
- **features/**: Business logic per analysis
- **app.js**: Bootstrap and lifecycle management
- **styles.css**: All styling

### 4. Error Isolation
Each feature's `load()` is wrapped in try/catch. If one feature fails, others continue loading.

### 5. Fallback Strategies
GA4 API has incompatibility issues. For item dimensions (itemName, itemCategory):
- Try `activeUsers` first
- If incompatible, fallback to `itemViewEvents`
- Use `runItemReportWithFallback()` helper

For session metrics (bounceRate, avgSessionDuration) with item dimensions:
- Show "—" if incompatible (don't crash)

### 6. Token Efficiency for AI
- Centralized config avoids magic numbers
- Small, focused modules (each <150 lines)
- Clear contracts at top of each feature
- Declarative schemas reduce cognitive load

---

## Creating a New Feature

1. **Create feature file** in `features/my-feature.js`
2. **Add CONTRACT comment** at top documenting dimensions/metrics used
3. **Define schema** with:
   - `id`, `title`, `theadClass`
   - `columns` array
   - `async fetchData({ propertyId, api })` function
   - `rowMap`, `totalMap` (if totals needed)
   - `csvHeaders`, `csvRow`, `csvTotalRow` (if totals needed)
4. **Import in app.js** and add to `FEATURES` array
5. **Test** with different date ranges and properties

### Example Template

```javascript
/**
 * My Feature
 * CONTRACT: Uses sessionSource dimension with sessions/bounceRate/totalRevenue metrics
 */

import { createTableFeature } from "../core/tableFeature.js";
import { runReport } from "../src/dataApi.js";
import * as fmt from "../core/fmt.js";

export default createTableFeature({
  id: "my-feature",
  title: "My Feature Analysis",
  theadClass: "thead-blue",

  columns: [
    { key: "source", label: "Source", align: "left", format: "text" },
    { key: "sessions", label: "Sessions", align: "right", format: "int" },
    { key: "bounceRate", label: "Bounce Rate", align: "right", format: "pct" },
    { key: "revenue", label: "Revenue", align: "right", format: "money" },
  ],

  async fetchData({ propertyId, api }) {
    const report = await runReport(api.accessToken, api.dateRange, propertyId, {
      dimensions: [{ name: "sessionSource" }],
      metrics: [
        { name: "sessions" },
        { name: "bounceRate" },
        { name: "totalRevenue" },
      ],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: "20",
    });

    const rows = (report.rows || []).map((row) => ({
      source: row.dimensionValues[0]?.value || "(not set)",
      sessions: Number(row.metricValues[0]?.value || 0),
      bounceRate: Number(row.metricValues[1]?.value || 0),
      revenue: Number(row.metricValues[2]?.value || 0),
    }));

    return { rows, totals: null };
  },

  rowMap: (row) => row,
  totalMap: null,

  csvHeaders: ["source", "sessions", "bounce_rate_percent", "revenue"],
  csvRow: (row) => [
    row.source,
    Math.round(row.sessions),
    +(row.bounceRate * 100).toFixed(2),
    +row.revenue.toFixed(2),
  ],
});
```

---

## TODO: Pending Optimizations

Based on ChatGPT recommendations, these are still pending:

1. **Add bounceRate and avgSessionDuration to items features**
   - product-categories.js
   - products.js
   - Show "—" if incompatible (dimension/metric conflict)
   - Update columns, fetchData, csvHeaders, csvRow

2. **CSV Registry Pattern**
   - Centralize CSV button listeners to avoid duplicates
   - Create `core/csvRegistry.js` to manage event listeners

3. **Enhanced Error Handling**
   - Already implemented try/catch per feature
   - Consider adding retry logic for transient API failures

4. **Performance Monitoring**
   - Add timing metrics to measure API call duration
   - Log slow queries for optimization

---

## Critical Rules

### ❌ NEVER use arrow functions in feature modules that reference `this`
Arrow functions don't have their own `this` context. If your module uses `this.state`, use regular functions.

**Wrong:**
```javascript
const module = {
  load: async ({ propertyId }) => {
    this.state.propertyId = propertyId; // ❌ this is undefined
  }
};
```

**Correct:**
```javascript
const module = {
  load: async function ({ propertyId }) {
    this.state.propertyId = propertyId; // ✅ this is the module object
  }
};
```

### ✅ ALWAYS use runItemReportWithFallback for item dimensions
When using `itemName` or `itemCategory`, use the fallback helper to handle activeUsers incompatibility.

### ✅ ALWAYS document contracts
At the top of each feature file, add a comment explaining:
- What dimensions/metrics are used
- Any special fallback logic
- Known incompatibilities

### ✅ ALWAYS handle missing data gracefully
- Use fallback values (0 for numbers, "(not set)" for strings, "—" for incompatible metrics)
- Never crash on missing rows or metrics

---

## Deployment to Neocities

1. **No build step required** — ES Modules work natively in modern browsers
2. **Upload all files** preserving directory structure
3. **Ensure HTTPS** — OAuth requires secure context
4. **Test OAuth flow** — Verify Google Client ID is whitelisted for your domain

---

## Maintenance Checklist for AI

When another AI works on this codebase:

1. ✅ Read CLAUDE.md (this file) and README.md first
2. ✅ Understand v2 architecture (ES Modules, declarative features)
3. ✅ Use `createTableFeature()` for new analyses
4. ✅ Use `runItemReportWithFallback()` for item dimensions
5. ✅ Add CONTRACT comments to new features
6. ✅ Test with different properties and date ranges
7. ✅ Never use arrow functions in modules with `this.state`
8. ✅ Handle missing data gracefully (no crashes)
9. ✅ Keep modules small (<150 lines per feature)
10. ✅ Update this documentation when adding new patterns

---

## Version History

- **v1 (Parent + Children)**: Original architecture with ~2,800 lines, high repetition
- **v2 (ES Modules + Declarative)**: Current architecture with ~1,800 lines (36% reduction), DRY principles, token-efficient for AI collaboration

---

Remember: **Always read README.md** for original v1 documentation. This file (CLAUDE.md) documents the **v2 optimized architecture**.
