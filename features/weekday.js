/**
 * Weekday Analysis Feature
 * CONTRACT: Uses dayOfWeek dimension with totalRevenue/totalUsers/transactions metrics
 */

import { createTableFeature } from "../core/tableFeature.js";
import { runReport } from "../src/dataApi.js";
import { state } from "../core/state.js";

export default createTableFeature({
  id: "weekday",
  title: "Weekday Analysis",
  theadClass: "thead-blue",

  columns: [
    { key: "dayName", label: "Day of Week", align: "left", format: "text" },
    { key: "revenue", label: "Revenue", align: "right", format: "money" },
    { key: "pctRevenue", label: "Revenue %", align: "right", format: "pct" },
    { key: "users", label: "Users", align: "right", format: "int" },
    { key: "pctUsers", label: "Users %", align: "right", format: "pct" },
    { key: "tx", label: "Transactions", align: "right", format: "int" },
    { key: "pctTx", label: "Transactions %", align: "right", format: "pct" },
    { key: "ucr", label: "uCVR", align: "right", format: "pct" },
  ],

  async fetchData({ propertyId, api }) {
    const report = await runReport(
      state.accessToken,
      state.dateRange,
      propertyId,
      {
        dimensions: [{ name: "dayOfWeek" }],
        metrics: [
          { name: "totalRevenue" },
          { name: "totalUsers" },
          { name: "transactions" },
        ],
        orderBys: [{ dimension: { dimensionName: "dayOfWeek" } }],
      }
    );

    const rawRows = (report.rows || []).map((r) => {
      const dayOfWeek = Number(r.dimensionValues?.[0]?.value || 0);
      const revenue = Number(r.metricValues?.[0]?.value || 0);
      const users = Number(r.metricValues?.[1]?.value || 0);
      const tx = Number(r.metricValues?.[2]?.value || 0);
      return { dayOfWeek, revenue, users, tx };
    });

    const map = new Map(rawRows.map((r) => [r.dayOfWeek, r]));
    const filled = [];
    for (let d = 0; d < 7; d++) {
      filled.push(
        map.get(d) || { dayOfWeek: d, revenue: 0, users: 0, tx: 0 }
      );
    }

    const totalRevenue = filled.reduce((s, r) => s + r.revenue, 0);
    const totalUsers = filled.reduce((s, r) => s + r.users, 0);
    const totalTx = filled.reduce((s, r) => s + r.tx, 0);

    const dayNames = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    const dayOrder = [1, 2, 3, 4, 5, 6, 0]; // Monday to Sunday

    const rows = dayOrder.map((dayIndex) => {
      const r = filled.find((row) => row.dayOfWeek === dayIndex);
      if (!r) return null;

      return {
        dayOfWeek: r.dayOfWeek,
        dayName: dayNames[r.dayOfWeek],
        revenue: r.revenue,
        users: r.users,
        tx: r.tx,
        pctRevenue: totalRevenue > 0 ? r.revenue / totalRevenue : 0,
        pctUsers: totalUsers > 0 ? r.users / totalUsers : 0,
        pctTx: totalTx > 0 ? r.tx / totalTx : 0,
        ucr: r.users > 0 ? r.tx / r.users : 0,
      };
    }).filter((r) => r !== null);

    return { rows, totals: null };
  },

  rowMap: (row) => row,
  totalMap: null,

  csvHeaders: [
    "day_of_week",
    "revenue",
    "revenue_pct",
    "users",
    "users_pct",
    "transactions",
    "transactions_pct",
    "ucvr",
  ],

  csvRow: (row) => [
    row.dayName,
    +row.revenue.toFixed(2),
    +(row.pctRevenue * 100).toFixed(2),
    Math.round(row.users),
    +(row.pctUsers * 100).toFixed(2),
    Math.round(row.tx),
    +(row.pctTx * 100).toFixed(2),
    +(row.ucr * 100).toFixed(2),
  ],
});
