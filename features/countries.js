/**
 * Countries Feature
 *
 * CONTRACT:
 * - Dimension: country
 * - Metrics: sessions, bounceRate, averageSessionDuration, totalRevenue, transactions
 * - OrderBy: sessions desc
 * - Limit: 15
 * - Formulas:
 *   - pctSessions = sessions / totals.sessions
 *   - pctRevenue = revenue / totals.revenue
 *   - ecvr = transactions / sessions
 *   - rpv = revenue / sessions
 *   - aov = revenue / transactions
 */

import { createTableFeature } from "../core/tableFeature.js";
import { runReport, getSingleMetricValue, pickDimVal, safeNumber } from "../core/ga4.js";
import { LIMITS } from "../core/config.js";

export default createTableFeature({
  id: "countries",
  title: "Country Analysis",
  subtitle: 'Dimension: <span class="pill">country</span> • Top countries by sessions',
  theadClass: "thead-blue",

  columns: [
    { key: "label", label: "Country", align: "left", format: "text" },
    { key: "sessions", label: "Sessions", align: "right", format: "int" },
    { key: "pctSessions", label: "% Sessions", align: "right", format: "pct" },
    { key: "bounceRate", label: "Bounce", align: "right", format: "pct" },
    { key: "avgSessionDuration", label: "Avg. Sess. Dur.", align: "right", format: "duration" },
    { key: "revenue", label: "Rev.", align: "right", format: "money" },
    { key: "pctRevenue", label: "% Rev.", align: "right", format: "pct" },
    { key: "ecvr", label: "eCVR", align: "right", format: "pct" },
    { key: "rpv", label: "RPV", align: "right", format: "money" },
    { key: "aov", label: "AOV", align: "right", format: "money" },
  ],

  async fetchData({ propertyId, api }) {
    // Fetch totals
    const totalsReport = await runReport(api.accessToken, api.dateRange, propertyId, {
      metrics: [
        { name: "sessions" },
        { name: "totalRevenue" },
      ],
    });

    const totals = {
      sessions: getSingleMetricValue(totalsReport, 0),
      revenue: getSingleMetricValue(totalsReport, 1),
    };

    // Fetch country data
    const report = await runReport(api.accessToken, api.dateRange, propertyId, {
      dimensions: [{ name: "country" }],
      metrics: [
        { name: "sessions" },
        { name: "bounceRate" },
        { name: "averageSessionDuration" },
        { name: "totalRevenue" },
        { name: "transactions" },
      ],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: String(LIMITS.STATES || 15),
    });

    const rows = (report.rows || []).map((row) => {
      const label = pickDimVal(row, 0, "(not set)");
      const sessions = safeNumber(row.metricValues?.[0]?.value);
      const bounceRate = safeNumber(row.metricValues?.[1]?.value);
      const avgSessionDuration = safeNumber(row.metricValues?.[2]?.value);
      const revenue = safeNumber(row.metricValues?.[3]?.value);
      const transactions = safeNumber(row.metricValues?.[4]?.value);

      return {
        label,
        sessions,
        pctSessions: totals.sessions > 0 ? sessions / totals.sessions : 0,
        bounceRate,
        avgSessionDuration,
        revenue,
        pctRevenue: totals.revenue > 0 ? revenue / totals.revenue : 0,
        ecvr: sessions > 0 ? transactions / sessions : 0,
        rpv: sessions > 0 ? revenue / sessions : 0,
        aov: transactions > 0 ? revenue / transactions : 0,
      };
    });

    return { rows, totals };
  },

  rowMap: (row) => row,

  totalMap: (totals) => ({
    label: "Totals",
    sessions: totals.sessions,
    pctSessions: totals.sessions > 0 ? 1 : 0,
    bounceRate: "—",
    avgSessionDuration: "—",
    revenue: totals.revenue,
    pctRevenue: totals.revenue > 0 ? 1 : 0,
    ecvr: "—",
    rpv: "—",
    aov: "—",
  }),

  csvHeaders: [
    "country",
    "sessions",
    "pct_sessions",
    "bounce_rate_percent",
    "avg_session_duration_sec",
    "revenue",
    "pct_revenue",
    "ecvr_percent",
    "rpv",
    "aov",
  ],

  csvRow: (row) => [
    row.label,
    Math.round(row.sessions),
    +((row.pctSessions * 100).toFixed(2)),
    +((row.bounceRate * 100).toFixed(2)),
    +row.avgSessionDuration.toFixed(2),
    +row.revenue.toFixed(2),
    +((row.pctRevenue * 100).toFixed(2)),
    +((row.ecvr * 100).toFixed(2)),
    +row.rpv.toFixed(2),
    +row.aov.toFixed(2),
  ],
});
