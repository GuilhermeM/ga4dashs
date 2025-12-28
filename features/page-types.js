/**
 * Page Types Feature
 * CONTRACT: Uses pageLocation filters to categorize pages
 */

import { createTableFeature } from "../core/tableFeature.js";
import * as ga4 from "../core/ga4.js";

const FIELD = "landingPagePlusQueryString";

const filters = {
  homepage: ga4.makeStringFilter(FIELD, "EXACT", "/"),
  collection: ga4.orGroup([
    ga4.makeStringFilter(FIELD, "CONTAINS", "/collection"),
    ga4.makeStringFilter(FIELD, "CONTAINS", "/collections"),
  ]),
  product: ga4.orGroup([
    ga4.makeStringFilter(FIELD, "CONTAINS", "/prodcuts"),
    ga4.makeStringFilter(FIELD, "CONTAINS", "/products"),
  ]),
  cart: ga4.orGroup([
    ga4.makeStringFilter(FIELD, "CONTAINS", "/cart"),
    ga4.makeStringFilter("eventName", "EXACT", "add_to_cart"),
  ]),
  checkout: ga4.orGroup([
    ga4.makeStringFilter(FIELD, "CONTAINS", "/checkout"),
    ga4.makeStringFilter("eventName", "EXACT", "begin_checkout"),
  ]),
};

export default createTableFeature({
  id: "page-types",
  title: "Análise por tipo de página",
  subtitle: 'Dimension filters em <span class="pill">pageLocation</span> + clusters por evento',
  theadClass: "thead-green",

  columns: [
    { key: "label", label: "Tipo de página", align: "left", format: "text" },
    { key: "sessions", label: "Sessions", align: "right", format: "int" },
    { key: "pctSessions", label: "% Sessions", align: "right", format: "pct" },
    { key: "bounceRate", label: "Bounce", align: "right", format: "pct" },
    { key: "avgSessionDuration", label: "Avg. Sess. Dur.", align: "right", format: "duration" },
  ],

  async fetchData({ propertyId, api }) {
    async function fetchRow(label, filterExpr) {
      const report = await ga4.runReport(api.accessToken, api.dateRange, propertyId, {
        metrics: [
          { name: "sessions" },
          { name: "bounceRate" },
          { name: "averageSessionDuration" },
        ],
        dimensionFilter: filterExpr || undefined,
      });

      return {
        label,
        sessions: ga4.getSingleMetricValue(report, 0),
        bounceRate: ga4.getSingleMetricValue(report, 1),
        avgSessionDuration: ga4.getSingleMetricValue(report, 2),
      };
    }

    const totals = await fetchRow("Totals", null);
    const rowsRaw = await Promise.all([
      fetchRow("Homepage", filters.homepage),
      fetchRow("Collection", filters.collection),
      fetchRow("Product", filters.product),
      fetchRow("Cart", filters.cart),
      fetchRow("Checkout", filters.checkout),
    ]);

    const rows = rowsRaw.map((r) => ({
      ...r,
      pctSessions: totals.sessions > 0 ? r.sessions / totals.sessions : 0,
    }));

    return {
      rows,
      totals: { ...totals, pctSessions: totals.sessions > 0 ? 1 : 0 },
    };
  },

  rowMap: (row) => row,

  totalMap: (totals) => ({
    label: "Totals",
    sessions: totals.sessions,
    pctSessions: totals.pctSessions,
    bounceRate: totals.bounceRate,
    avgSessionDuration: totals.avgSessionDuration,
  }),

  csvHeaders: [
    "page_type", "total_sessions", "sessions_share_percent",
    "bounce_rate_percent", "avg_session_duration_seconds"
  ],

  csvRow: (row) => [
    row.label,
    Math.round(row.sessions),
    +((row.pctSessions * 100).toFixed(2)),
    +((row.bounceRate * 100).toFixed(2)),
    +(Number(row.avgSessionDuration).toFixed(2)),
  ],
});
