/**
 * GA4 API Core
 * Handles all Google Analytics Data API communication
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

export function getSingleMetricValue(reportJson, metricIndex) {
  const v =
    reportJson?.rows?.[0]?.metricValues?.[metricIndex]?.value;
  return v ? Number(v) : 0;
}

export function pickDimVal(row, idx, fallback = "(not set)") {
  const v = row?.dimensionValues?.[idx]?.value;
  return (v || fallback).trim();
}

export function safeNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

// Dimension filters helpers
export function makeStringFilter(fieldName, matchType, value) {
  return {
    filter: {
      fieldName,
      stringFilter: { matchType, value, caseSensitive: false },
    },
  };
}

export function orGroup(expressions) {
  return { orGroup: { expressions } };
}

export function notExpression(expr) {
  return { notExpression: expr };
}

// Fallback for item dimensions (activeUsers vs itemViewEvents)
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
