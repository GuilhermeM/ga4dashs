/**
 * GA4 Dashboard - Main Bootstrap
 * Manages auth, property selection, date range, and feature loading
 */

import * as fmt from "./core/fmt.js";

// Import features
import productCategoriesFeature from "./features/product-categories.js";
import productsFeature from "./features/products.js";
import channelsFeature from "./features/channels.js";
import statesFeature from "./features/states.js";
import countriesFeature from "./features/countries.js";
import pageTypesFeature from "./features/page-types.js";
import userTypeFeature from "./features/user-type.js";
import mdeFeature from "./features/mde.js";
import weekdayFeature from "./features/weekday.js";

// Config
const CLIENT_ID = "458615975852-a3dqiafvnvqec91ojq10975uomcmrlcn.apps.googleusercontent.com";
const SCOPES = "https://www.googleapis.com/auth/analytics.readonly";

// Features registry
const FEATURES = [
  mdeFeature,
  userTypeFeature,
  weekdayFeature,
  channelsFeature,
  pageTypesFeature,
  statesFeature,
  countriesFeature,
  productCategoriesFeature,
  productsFeature,
];

// Global state
const state = {
  accessToken: null,
  properties: [],
  currentPropertyId: null,
  dateRange: { startDate: "", endDate: "" },
  tokenClient: null,
};

// Initialize GIS
function initGoogleIdentityServices() {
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

// List all GA4 properties
async function listAllProperties(accessToken) {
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

// Set default date range (last 30 days)
function setDefaultDateRange() {
  const end = new Date();
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 29);

  state.dateRange = {
    startDate: fmt.toISODate(start),
    endDate: fmt.toISODate(end),
  };

  document.getElementById("startDateInput").value = state.dateRange.startDate;
  document.getElementById("endDateInput").value = state.dateRange.endDate;
}

// Update UI with date range
function updateDateRangeUI() {
  document.getElementById("rangeTag").textContent = `${state.dateRange.startDate} → ${state.dateRange.endDate}`;
  document.getElementById("startPill").textContent = state.dateRange.startDate;
  document.getElementById("endPill").textContent = state.dateRange.endDate;
}

// Set status message
function setStatus(msg, isError = false) {
  const statusBox = document.getElementById("statusBox");
  statusBox.textContent = msg;
  statusBox.classList.toggle("danger", isError);
}

// Render features
function renderFeatures() {
  const mount = document.getElementById("analysisMount");
  mount.innerHTML = "";

  for (const feature of FEATURES) {
    const section = document.createElement("div");
    section.id = `${feature.id}Section`;
    mount.appendChild(section);

    feature.render({ mount: section, root: section });
  }
}

// Load all features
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
      root: document.getElementById(`${feature.id}Section`),
      api,
      ui,
      state: feature.state || {},
    })
  );

  try {
    await Promise.all(loadPromises);
    setStatus("OK. Todas as análises carregadas.");

    // Enable downloads
    for (const feature of FEATURES) {
      if (feature.setDownloadsEnabled) {
        feature.setDownloadsEnabled(true, {
          root: document.getElementById(`${feature.id}Section`),
        });
      }
    }
  } catch (e) {
    console.error(e);
    setStatus(`Erro: ${e.message || e}`, true);
  }
}

// Handle property change
async function onPropertyChange() {
  const propertyId = document.getElementById("propertySelect").value;
  document.getElementById("propertyIdPill").textContent = `properties/${propertyId}`;
  state.currentPropertyId = propertyId;

  await loadFeatures();
}

// Handle date range change
function onDateRangeChange() {
  const start = document.getElementById("startDateInput").value;
  const end = document.getElementById("endDateInput").value;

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

// Handle authentication
async function handleAuth() {
  await initGoogleIdentityServices();

  state.tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback: async (resp) => {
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

        // Render property select
        const sel = document.getElementById("propertySelect");
        sel.innerHTML = "";
        for (const p of props) {
          const opt = document.createElement("option");
          opt.value = p.propertyId;
          opt.textContent = p.label;
          sel.appendChild(opt);
        }

        document.getElementById("propertyRow").style.display = "flex";
        document.getElementById("applyDateBtn").disabled = false;
        document.getElementById("reconnectBtn").disabled = false;

        sel.selectedIndex = 0;
        await onPropertyChange();
      } catch (e) {
        console.error(e);
        setStatus(`Falha ao listar propriedades: ${e.message || e}`, true);
      }
    },
  });

  document.getElementById("connectBtn").disabled = false;
  document.getElementById("reconnectBtn").disabled = false;
  setStatus("Pronto. Clique em "Conectar ao Google Analytics".");
}

// Initialize app
async function init() {
  setDefaultDateRange();
  updateDateRangeUI();
  renderFeatures();

  // Setup event listeners
  document.getElementById("connectBtn").addEventListener("click", () => {
    if (state.tokenClient) state.tokenClient.requestAccessToken();
  });

  document.getElementById("reconnectBtn").addEventListener("click", () => {
    if (state.tokenClient) state.tokenClient.requestAccessToken({ prompt: "select_account" });
  });

  document.getElementById("applyDateBtn").addEventListener("click", onDateRangeChange);

  document.getElementById("propertySelect").addEventListener("change", onPropertyChange);

  document.getElementById("dlAllPdfBtn").addEventListener("click", () => {
    if (state.currentPropertyId) window.print();
  });

  // Start auth flow
  await handleAuth();
}

// Start app when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
