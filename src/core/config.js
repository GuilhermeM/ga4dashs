export const CLIENT_ID = "458615975852-a3dqiafvnvqec91ojq10975uomcmrlcn.apps.googleusercontent.com";
export const SCOPES = "https://www.googleapis.com/auth/analytics.readonly";
export let DATE_RANGE = { startDate: "30daysAgo", endDate: "yesterday" };
export const WEEKS = 4;

export function setDateRange(newDateRange) {
  DATE_RANGE = newDateRange;
}
