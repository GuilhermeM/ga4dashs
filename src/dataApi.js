/**
 * GA4 Data API
 * Handles runReport and data fetching
 */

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

// Fallback para itens: activeUsers → itemViewEvents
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
