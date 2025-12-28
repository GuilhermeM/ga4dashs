/**
 * States Feature
 * CONTRACT: Dimension=region, Metrics=totalUsers,totalRevenue,transactions,averagePurchaseRevenue,bounceRate,averageSessionDuration
 */

import { createTableFeature } from "../core/tableFeature.js";
import * as ga4 from "../core/ga4.js";

export default createTableFeature({
  id: "states",
  title: "Análise por estado",
  subtitle: 'Dimension: <span class="pill">region</span> (State/Region)',
  theadClass: "thead-green",

  columns: [
    { key: "region", label: "State (Region)", align: "left", format: "text" },
    { key: "users", label: "Users", align: "right", format: "int" },
    { key: "pctUsers", label: "Users %", align: "right", format: "pct" },
    { key: "revenue", label: "Rev.", align: "right", format: "money" },
    { key: "pctRevenue", label: "% Rev.", align: "right", format: "pct" },
    { key: "transactions", label: "Transact.", align: "right", format: "int" },
    { key: "avgPurchaseRevenue", label: "AOV", align: "right", format: "money" },
    { key: "bounceRate", label: "Bounce", align: "right", format: "pct" },
    { key: "avgSessionDuration", label: "Avg. Sess. Dur.", align: "right", format: "duration" },
  ],

  async fetchData({ propertyId, api }) {
    const totalsReport = await ga4.runReport(api.accessToken, api.dateRange, propertyId, {
      metrics: [
        { name: "totalUsers" }, { name: "totalRevenue" }, { name: "transactions" },
        { name: "averagePurchaseRevenue" }, { name: "bounceRate" }, { name: "averageSessionDuration" },
      ],
    });

    const totals = {
      users: ga4.getSingleMetricValue(totalsReport, 0),
      revenue: ga4.getSingleMetricValue(totalsReport, 1),
      transactions: ga4.getSingleMetricValue(totalsReport, 2),
      avgPurchaseRevenue: ga4.getSingleMetricValue(totalsReport, 3),
      bounceRate: ga4.getSingleMetricValue(totalsReport, 4),
      avgSessionDuration: ga4.getSingleMetricValue(totalsReport, 5),
    };

    const report = await ga4.runReport(api.accessToken, api.dateRange, propertyId, {
      dimensions: [{ name: "region" }],
      metrics: [
        { name: "totalUsers" }, { name: "totalRevenue" }, { name: "transactions" },
        { name: "averagePurchaseRevenue" }, { name: "bounceRate" }, { name: "averageSessionDuration" },
      ],
      orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
      limit: "15",
    });

    const rows = (report.rows || []).map((row) => {
      const region = ga4.pickDimVal(row, 0, "(not set)");
      const users = ga4.safeNumber(row.metricValues?.[0]?.value);
      const revenue = ga4.safeNumber(row.metricValues?.[1]?.value);
      const transactions = ga4.safeNumber(row.metricValues?.[2]?.value);
      const avgPurchaseRevenue = ga4.safeNumber(row.metricValues?.[3]?.value);
      const bounceRate = ga4.safeNumber(row.metricValues?.[4]?.value);
      const avgSessionDuration = ga4.safeNumber(row.metricValues?.[5]?.value);

      return {
        region,
        users,
        pctUsers: totals.users > 0 ? users / totals.users : 0,
        revenue,
        pctRevenue: totals.revenue > 0 ? revenue / totals.revenue : 0,
        transactions,
        avgPurchaseRevenue,
        bounceRate,
        avgSessionDuration,
      };
    });

    return { rows, totals };
  },

  rowMap: (row) => row,

  totalMap: (totals) => ({
    region: "Totals",
    users: totals.users,
    pctUsers: totals.users > 0 ? 1 : 0,
    revenue: totals.revenue,
    pctRevenue: totals.revenue > 0 ? 1 : 0,
    transactions: totals.transactions,
    avgPurchaseRevenue: totals.avgPurchaseRevenue,
    bounceRate: totals.bounceRate,
    avgSessionDuration: totals.avgSessionDuration,
  }),

  csvHeaders: [
    "region", "total_users", "pct_total_users", "total_revenue", "pct_total_revenue",
    "transactions", "avg_purchase_revenue", "bounce_rate", "avg_session_duration_seconds"
  ],

  csvRow: (row) => [
    row.region,
    Math.round(row.users),
    +((row.pctUsers * 100).toFixed(2)),
    +(Number(row.revenue).toFixed(2)),
    +((row.pctRevenue * 100).toFixed(2)),
    Math.round(row.transactions),
    +(Number(row.avgPurchaseRevenue).toFixed(2)),
    +((row.bounceRate * 100).toFixed(2)),
    +(Number(row.avgSessionDuration).toFixed(2)),
  ],
});
