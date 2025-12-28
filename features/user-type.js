/**
 * User Type Feature (New vs Returning Visitors)
 *
 * CONTRACT:
 * - Dimension: newVsReturning
 * - Metrics: totalUsers, sessions, totalRevenue, transactions
 * - OrderBy: sessions desc
 * - Formulas:
 *   - pctSessions = sessions / totals.sessions
 *   - pctRevenue = revenue / totals.revenue
 *   - ecvr = transactions / sessions
 *   - rpv = revenue / sessions
 *   - aov = revenue / transactions
 */

import { createTableFeature } from "../core/tableFeature.js";
import { runReport, getSingleMetricValue, pickDimVal, safeNumber } from "../core/ga4.js";

export default createTableFeature({
  id: "user-type",
  title: "User Type Analysis (New vs Returning)",
  subtitle: 'Dimension: <span class="pill">newVsReturning</span> • Comparison of new and returning visitors',
  theadClass: "thead-green",

  columns: [
    { key: "label", label: "User Type", align: "left", format: "text" },
    { key: "users", label: "Users", align: "right", format: "int" },
    { key: "sessions", label: "Sessions", align: "right", format: "int" },
    { key: "pctSessions", label: "% Sessions", align: "right", format: "pct" },
    { key: "revenue", label: "Rev.", align: "right", format: "money" },
    { key: "pctRevenue", label: "% Rev.", align: "right", format: "pct" },
    { key: "aov", label: "AOV", align: "right", format: "money" },
    { key: "ecvr", label: "eCVR", align: "right", format: "pct" },
    { key: "rpv", label: "RPV", align: "right", format: "money" },
  ],

  async fetchData({ propertyId, api }) {
    // Fetch totals
    const totalsReport = await runReport(api.accessToken, api.dateRange, propertyId, {
      metrics: [
        { name: "totalUsers" },
        { name: "sessions" },
        { name: "totalRevenue" },
      ],
    });

    const totals = {
      users: getSingleMetricValue(totalsReport, 0),
      sessions: getSingleMetricValue(totalsReport, 1),
      revenue: getSingleMetricValue(totalsReport, 2),
    };

    // Fetch user type data
    const report = await runReport(api.accessToken, api.dateRange, propertyId, {
      dimensions: [{ name: "newVsReturning" }],
      metrics: [
        { name: "totalUsers" },
        { name: "sessions" },
        { name: "totalRevenue" },
        { name: "transactions" },
      ],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
    });

    const rows = (report.rows || []).map((row) => {
      const label = pickDimVal(row, 0, "(not set)");
      const users = safeNumber(row.metricValues?.[0]?.value);
      const sessions = safeNumber(row.metricValues?.[1]?.value);
      const revenue = safeNumber(row.metricValues?.[2]?.value);
      const transactions = safeNumber(row.metricValues?.[3]?.value);

      return {
        label,
        users,
        sessions,
        pctSessions: totals.sessions > 0 ? sessions / totals.sessions : 0,
        revenue,
        pctRevenue: totals.revenue > 0 ? revenue / totals.revenue : 0,
        aov: transactions > 0 ? revenue / transactions : 0,
        ecvr: sessions > 0 ? transactions / sessions : 0,
        rpv: sessions > 0 ? revenue / sessions : 0,
      };
    });

    return { rows, totals };
  },

  rowMap: (row) => row,

  totalMap: (totals) => ({
    label: "Totals",
    users: totals.users,
    sessions: totals.sessions,
    pctSessions: totals.sessions > 0 ? 1 : 0,
    revenue: totals.revenue,
    pctRevenue: totals.revenue > 0 ? 1 : 0,
    aov: "—",
    ecvr: "—",
    rpv: "—",
  }),

  csvHeaders: [
    "user_type",
    "users",
    "sessions",
    "pct_sessions",
    "revenue",
    "pct_revenue",
    "aov",
    "ecvr_percent",
    "rpv",
  ],

  csvRow: (row) => [
    row.label,
    Math.round(row.users),
    Math.round(row.sessions),
    +((row.pctSessions * 100).toFixed(2)),
    +row.revenue.toFixed(2),
    +((row.pctRevenue * 100).toFixed(2)),
    +row.aov.toFixed(2),
    +((row.ecvr * 100).toFixed(2)),
    +row.rpv.toFixed(2),
  ],
});
