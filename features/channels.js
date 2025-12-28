/**
 * Channels Feature
 *
 * CONTRACT:
 * - Dimension: sessionDefaultChannelGroup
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
import * as ga4 from "../core/ga4.js";

export default createTableFeature({
  id: "channels",
  title: "Channel Analysis",
  subtitle: 'Dimension: <span class="pill">sessionDefaultChannelGroup</span>',
  theadClass: "thead-blue",

  columns: [
    { key: "channel", label: "Channel", align: "left", format: "text" },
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
    const totalsReport = await ga4.runReport(api.accessToken, api.dateRange, propertyId, {
      metrics: [
        { name: "sessions" },
        { name: "bounceRate" },
        { name: "averageSessionDuration" },
        { name: "totalRevenue" },
        { name: "transactions" },
      ],
    });

    const sessions = ga4.getSingleMetricValue(totalsReport, 0);
    const bounceRate = ga4.getSingleMetricValue(totalsReport, 1);
    const avgSessionDuration = ga4.getSingleMetricValue(totalsReport, 2);
    const revenue = ga4.getSingleMetricValue(totalsReport, 3);
    const transactions = ga4.getSingleMetricValue(totalsReport, 4);

    const totals = {
      sessions,
      bounceRate,
      avgSessionDuration,
      revenue,
      transactions,
      ecvr: sessions > 0 ? transactions / sessions : 0,
      rpv: sessions > 0 ? revenue / sessions : 0,
      aov: transactions > 0 ? revenue / transactions : 0,
    };

    // Fetch by channel
    const report = await ga4.runReport(api.accessToken, api.dateRange, propertyId, {
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: [
        { name: "sessions" },
        { name: "bounceRate" },
        { name: "averageSessionDuration" },
        { name: "totalRevenue" },
        { name: "transactions" },
      ],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: "15",
    });

    const rows = (report.rows || []).map((row) => {
      const channel = ga4.pickDimVal(row, 0, "(not set)");
      const s = ga4.safeNumber(row.metricValues?.[0]?.value);
      const br = ga4.safeNumber(row.metricValues?.[1]?.value);
      const asd = ga4.safeNumber(row.metricValues?.[2]?.value);
      const rev = ga4.safeNumber(row.metricValues?.[3]?.value);
      const tx = ga4.safeNumber(row.metricValues?.[4]?.value);

      return {
        channel,
        sessions: s,
        pctSessions: totals.sessions > 0 ? s / totals.sessions : 0,
        bounceRate: br,
        avgSessionDuration: asd,
        revenue: rev,
        pctRevenue: totals.revenue > 0 ? rev / totals.revenue : 0,
        ecvr: s > 0 ? tx / s : 0,
        rpv: s > 0 ? rev / s : 0,
        aov: tx > 0 ? rev / tx : 0,
      };
    });

    return { rows, totals };
  },

  rowMap: (row) => row,

  totalMap: (totals) => ({
    channel: "Totals",
    sessions: totals.sessions,
    pctSessions: totals.sessions > 0 ? 1 : 0,
    bounceRate: totals.bounceRate,
    avgSessionDuration: totals.avgSessionDuration,
    revenue: totals.revenue,
    pctRevenue: totals.revenue > 0 ? 1 : 0,
    ecvr: totals.ecvr,
    rpv: totals.rpv,
    aov: totals.aov,
  }),

  csvHeaders: [
    "channel", "sessions", "pct_sessions", "bounce_rate", "avg_session_duration_seconds",
    "revenue", "pct_revenue", "ecvr_percent", "rpv", "aov"
  ],

  csvRow: (row) => [
    row.channel,
    Math.round(row.sessions),
    +((row.pctSessions * 100).toFixed(2)),
    +((row.bounceRate * 100).toFixed(2)),
    +(Number(row.avgSessionDuration).toFixed(2)),
    +(Number(row.revenue).toFixed(2)),
    +((row.pctRevenue * 100).toFixed(2)),
    +((row.ecvr * 100).toFixed(2)),
    +(Number(row.rpv).toFixed(2)),
    +(Number(row.aov).toFixed(2)),
  ],
});
