/**
 * GA4 Admin API
 * Lists all accessible GA4 properties
 */

export async function listAllProperties(accessToken) {
  const all = [];
  let pageToken = null;

  while (true) {
    const url = new URL("https://analyticsadmin.googleapis.com/v1beta/accountSummaries");
    url.searchParams.set("pageSize", "200");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) throw new Error(`Admin API ${res.status}: ${await res.text()}`);

    const data = await res.json();
    const summaries = data.accountSummaries || [];

    for (const acc of summaries) {
      const accName = acc.displayName || acc.name || "Conta";
      const props = acc.propertySummaries || [];
      for (const p of props) {
        const propertyId = (p.property || "").split("/")[1] || "";
        if (!propertyId) continue;
        all.push({
          propertyId,
          label: `${p.displayName || "Property"} — ${accName} (ID: ${propertyId})`,
        });
      }
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  all.sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  return all;
}
