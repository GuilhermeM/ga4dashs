/**
 * MDE Feature (Metrics by page type)
 * CONTRACT: Custom dimension filters + transactions/users metrics
 */

import { createTableFeature } from "../core/tableFeature.js";
import * as ga4 from "../core/ga4.js";

const FIELD = "landingPagePlusQueryString";
const WEEKS = 4;

const filters = {
  homepage: ga4.makeStringFilter(FIELD, "EXACT", "/"),
  collection: ga4.makeStringFilter(FIELD, "CONTAINS", "/collections"),
  product: ga4.makeStringFilter(FIELD, "CONTAINS", "/products"),
  checkout: ga4.makeStringFilter(FIELD, "CONTAINS", "/checkout"),
  cart: ga4.makeStringFilter(FIELD, "CONTAINS", "/cart"),
};

function buildOtherFilter() {
  const anyKnown = ga4.orGroup([
    filters.homepage,
    filters.collection,
    filters.product,
    filters.checkout,
    filters.cart,
  ]);
  return ga4.notExpression(anyKnown);
}

export default createTableFeature({
  id: "mde",
  title: "Metrics by page type (select last 4 weeks)",
  theadClass: "thead-green",

  columns: [
    { key: "label", label: "Page type", align: "left", format: "text" },
    { key: "users", label: "Users", align: "right", format: "int" },
    { key: "weeklyUsers", label: "Users Weekly", align: "right", format: "int" },
    { key: "transactions", label: "Transactions", align: "right", format: "int" },
    { key: "weeklyTransactions", label: "Weekly Transactions", align: "right", format: "int" },
    { key: "cvr", label: "CVR%", align: "right", format: "pct" },
  ],

  async fetchData({ propertyId, api }) {
    async function fetchCategoryMetrics(label, filterExpr) {
      const report = await ga4.runReport(api.accessToken, api.dateRange, propertyId, {
        metrics: [{ name: "totalUsers" }, { name: "transactions" }],
        dimensionFilter: filterExpr || undefined,
      });

      const users = ga4.getSingleMetricValue(report, 0);
      const transactions = ga4.getSingleMetricValue(report, 1);

      return {
        label,
        users,
        weeklyUsers: users / WEEKS,
        transactions,
        weeklyTransactions: transactions / WEEKS,
        cvr: users > 0 ? transactions / users : 0,
      };
    }

    const rows = await Promise.all([
      fetchCategoryMetrics("Product", filters.product),
      fetchCategoryMetrics("Homepage", filters.homepage),
      fetchCategoryMetrics("Checkout", filters.checkout),
      fetchCategoryMetrics("Cart", filters.cart),
      fetchCategoryMetrics("Collection", filters.collection),
      fetchCategoryMetrics("Other", buildOtherFilter()),
    ]);

    return { rows, totals: null };
  },

  rowMap: (row) => row,
  totalMap: null,

  csvHeaders: [
    "page_type", "total_users", "weekly_users", "transactions",
    "weekly_transactions", "cvr_percent"
  ],

  csvRow: (row) => [
    row.label,
    Math.round(row.users),
    +(row.weeklyUsers.toFixed(2)),
    Math.round(row.transactions),
    +(row.weeklyTransactions.toFixed(2)),
    +((row.cvr * 100).toFixed(2)),
  ],
});
