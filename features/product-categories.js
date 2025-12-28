/**
 * Product Categories Feature
 *
 * CONTRACT:
 * - Dimension: itemCategory
 * - Metrics: activeUsers (fallback: itemViewEvents), itemRevenue,
 *            itemsAddedToCart, itemsCheckedOut, itemsPurchased,
 *            bounceRate, avgSessionDuration (show "—" if incompatible)
 * - OrderBy: itemRevenue desc
 * - Limit: 15
 * - Formulas:
 *   - pctUsers = users / totals.users
 *   - pctRevenue = revenue / totals.revenue
 *   - cvr = itemsPurchased / users
 *   - aov = revenue / itemsPurchased
 *   - rpu = revenue / users
 * - Note: bounceRate and avgSessionDuration are typically incompatible
 *   with item dimensions, so we show "—" placeholder
 */

import { createTableFeature } from "../core/tableFeature.js";
import * as ga4 from "../core/ga4.js";

export default createTableFeature({
  id: "product-categories",
  title: "Product Category Analysis",
  subtitle: 'Dimension: <span class="pill">itemCategory</span> • Users: tenta <span class="pill">activeUsers</span> e faz fallback para <span class="pill">itemViewEvents</span>',
  theadClass: "thead-green",

  columns: [
    { key: "label", label: "Product Category", align: "left", format: "text" },
    { key: "users", label: "Users", align: "right", format: "int" },
    { key: "pctUsers", label: "Users %", align: "right", format: "pct" },
    { key: "bounceRate", label: "Bounce", align: "right", format: "pct" },
    { key: "avgSessionDuration", label: "Avg. Sess. Dur.", align: "right", format: "duration" },
    { key: "revenue", label: "Rev.", align: "right", format: "money" },
    { key: "pctRevenue", label: "% Rev.", align: "right", format: "pct" },
    { key: "addToCarts", label: "ATC", align: "right", format: "int" },
    { key: "beginCheckouts", label: "Checkout", align: "right", format: "int" },
    { key: "itemsPurchased", label: "Items Purchased", align: "right", format: "int" },
    { key: "cvr", label: "CVR", align: "right", format: "pct" },
    { key: "aov", label: "AOV", align: "right", format: "money" },
    { key: "rpu", label: "RPU", align: "right", format: "money" },
  ],

  async fetchData({ propertyId, api }) {
    const { usersMetric, report } = await ga4.runItemReportWithFallback(
      api.accessToken,
      api.dateRange,
      propertyId,
      { dimensionName: "itemCategory", limit: 15 }
    );

    // Fetch totals
    const totalsReport = await ga4.runReport(api.accessToken, api.dateRange, propertyId, {
      metrics: [{ name: usersMetric }, { name: "itemRevenue" }],
    });

    const totals = {
      users: ga4.getSingleMetricValue(totalsReport, 0),
      revenue: ga4.getSingleMetricValue(totalsReport, 1),
    };

    // Map rows (bounceRate and avgSessionDuration are incompatible with item dimensions)
    const rows = (report.rows || []).map((row) => {
      const label = ga4.pickDimVal(row, 0, "(not set)");
      const users = ga4.safeNumber(row.metricValues?.[0]?.value);
      const revenue = ga4.safeNumber(row.metricValues?.[1]?.value);
      const addToCarts = ga4.safeNumber(row.metricValues?.[2]?.value);
      const beginCheckouts = ga4.safeNumber(row.metricValues?.[3]?.value);
      const itemsPurchased = ga4.safeNumber(row.metricValues?.[4]?.value);

      return {
        label,
        users,
        pctUsers: totals.users > 0 ? users / totals.users : 0,
        bounceRate: "—",
        avgSessionDuration: "—",
        revenue,
        pctRevenue: totals.revenue > 0 ? revenue / totals.revenue : 0,
        addToCarts,
        beginCheckouts,
        itemsPurchased,
        cvr: users > 0 ? itemsPurchased / users : 0,
        aov: itemsPurchased > 0 ? revenue / itemsPurchased : 0,
        rpu: users > 0 ? revenue / users : 0,
      };
    });

    return { rows, totals, usersMetric };
  },

  rowMap: (row) => row,

  totalMap: (totals) => ({
    label: "Totals",
    users: totals.users,
    pctUsers: totals.users > 0 ? 1 : 0,
    bounceRate: "—",
    avgSessionDuration: "—",
    revenue: totals.revenue,
    pctRevenue: totals.revenue > 0 ? 1 : 0,
    addToCarts: "—",
    beginCheckouts: "—",
    itemsPurchased: "—",
    cvr: "—",
    aov: "—",
    rpu: "—",
  }),

  csvHeaders: [
    "product_category",
    "users",
    "pct_users",
    "bounce_rate",
    "avg_session_duration",
    "revenue",
    "pct_revenue",
    "add_to_carts",
    "begin_checkouts",
    "items_purchased",
    "cvr_percent",
    "aov",
    "rpu",
  ],

  csvRow: (row) => [
    row.label,
    Math.round(row.users),
    +((row.pctUsers * 100).toFixed(2)),
    row.bounceRate,
    row.avgSessionDuration,
    +(Number(row.revenue).toFixed(2)),
    +((row.pctRevenue * 100).toFixed(2)),
    Math.round(row.addToCarts),
    Math.round(row.beginCheckouts),
    Math.round(row.itemsPurchased),
    +((row.cvr * 100).toFixed(2)),
    +(Number(row.aov).toFixed(2)),
    +(Number(row.rpu).toFixed(2)),
  ],
});
