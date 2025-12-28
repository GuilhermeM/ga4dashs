# GA4 Funnel Analysis - Setup Guide

## Overview

This dashboard now includes 3 funnel analysis pages that track conversion through different entry points:

1. **Funnel Home** (`funnel-home.html`) - Home → Collection → Product → Cart → Checkout → Purchase
2. **Funnel Collection** (`funnel-collection.html`) - Collection → Product → Cart → Checkout → Purchase
3. **Funnel Product** (`funnel-productpage.html`) - Product → Cart → Checkout → Purchase

All funnels are also aggregated in `index.html` for a consolidated view.

## No Configuration Required!

The funnel analysis works **out of the box** without any domain configuration. The Home step uses `pagePath` exactly matching "/" which works for any website automatically.

## How Funnel Steps Work

### Step Definitions:

Each funnel step uses filters to identify user actions:

- **Home**: `pagePath` exactly equals "/" (homepage only, no query params)
- **Collection**: Any page containing "/collection" in the URL
- **Product**: Any page containing "/product" in the URL
- **Cart**: Either `add_to_cart` event OR page containing "/cart"
- **Checkout**: Either `begin_checkout` event OR page containing "/checkout"
- **Purchase**: Either `purchase` event OR `in_app_purchase` event

### Funnel Settings:

- **Type**: Closed funnel (users must complete all steps in order)
- **Window**: 7 days (configurable in `parent.html` line 1195: `WITHIN_DURATION_SECONDS`)
- **Step Matching**: Indirectly followed by (users can skip pages between steps)

## API Requirements

These funnels use the **GA4 Data API v1alpha Funnel Report endpoint**:

```
https://analyticsdata.googleapis.com/v1alpha/properties/{propertyId}:runFunnelReport
```

### Prerequisites:

1. **GA4 Property** with data collection enabled
2. **Google Analytics Data API v1alpha** access
3. **OAuth 2.0** authentication (already configured in this dashboard)

### Troubleshooting:

If you see errors like:

- **"Funnel Report API (v1alpha) não disponível"**: The v1alpha API may not be enabled for your property. Check with Google Analytics support.
- **"INVALID_ARGUMENT"**: Check that your filters match your actual page URLs and event names.
- **"PERMISSION_DENIED"**: Verify OAuth scopes include `analytics.readonly`.

## Customizing Funnel Steps

To modify the funnel steps (e.g., different URL patterns), edit `parent.html`:

### Example: Changing Collection URL Pattern

Find the Collection step definition (around line 1268) and modify the value:

```javascript
{
  name: "Collection",
  filterExpression: {
    filter: {
      fieldName: "pageLocation",
      stringFilter: {
        matchType: "CONTAINS",
        value: "/collections", // Changed from "/collection" to "/collections"
        caseSensitive: false
      }
    }
  }
}
```

### Example: Changing Funnel Duration

To change from 7 days to 1 day, edit line 1195:

```javascript
const WITHIN_DURATION_SECONDS = 86400; // 1 day (was 604800 = 7 days)
```

## Metrics Displayed

Each funnel shows:

- **Active Users**: Number of users who reached this step
- **Completion Rate**: Percentage of initial users who reached this step
- **Abandonments**: Users who left at this step
- **Abandonment Rate**: Percentage of users who abandoned at this step

Summary metrics:

- **Total Users (Entry)**: Users entering the funnel at step 1
- **Purchases (Exit)**: Users who completed the funnel
- **Overall CVR**: Conversion rate from entry to purchase

## CSV Export

Each funnel analysis includes a CSV export button that downloads:

- All funnel steps
- User counts per step
- Completion and abandonment rates
- Filename format: `funnel_{type}_{propertyId}_{timestamp}.csv`

## Integration with Dashboard

### Individual Pages:

- `funnel-home.html` - Standalone page for home funnel
- `funnel-collection.html` - Standalone page for collection funnel
- `funnel-productpage.html` - Standalone page for product funnel

### Consolidated View:

- `index.html` - All funnels displayed together with other analytics

All pages use the same OAuth flow and date range selector as other dashboard analyses.

## Common Issues

### 1. Empty Funnel Data

**Cause**: No users matched the filter criteria
**Solution**: Verify your URL patterns match your actual site structure

### 2. Homepage with Query Parameters

**Cause**: Your homepage has query parameters (e.g., `/?utm_source=google`)
**Solution**: These are excluded by design. Use `pageLocation` with CONTAINS "/" if you need to include them

### 3. Events Not Tracking

**Cause**: GA4 events (`add_to_cart`, `begin_checkout`, `purchase`) not firing
**Solution**: Check your GA4 implementation and verify events in GA4 DebugView

### 4. Homepage Not Tracking

**Cause**: Your homepage uses a different path structure
**Solution**: The default uses `pagePath = "/"`. Check your actual `pagePath` values in GA4 reports.

## Advanced: URL Pattern Matching

### Home Step

Uses `pagePath` with EXACT match for "/":

```javascript
{
  fieldName: "pagePath",
  stringFilter: { matchType: "EXACT", value: "/" }
}
```

This matches **only** the homepage without query parameters:
- ✅ Matches: `/` (clean homepage)
- ❌ Excludes: `/?utm_source=google` (has query params)
- ❌ Excludes: `/about` (different path)

**Why pagePath instead of pageLocation?**
- `pagePath` = just the path part (e.g., "/", "/products")
- `pageLocation` = full URL with domain and query params
- Using `pagePath` makes it domain-agnostic and cleaner

### Other Steps

Use `pageLocation` with `CONTAINS` matching for flexibility:
- Works across all domains
- Matches anywhere in the URL
- More forgiving for different URL structures

## Support

For issues specific to:

- **Funnel logic/calculations**: Check this README and parent.html implementation
- **GA4 API errors**: Consult [GA4 Data API documentation](https://developers.google.com/analytics/devguides/reporting/data/v1)
- **OAuth/authentication**: Check parent.html OAuth configuration
- **Dashboard functionality**: See main README.md

---

**Last Updated**: December 2024
**Version**: 1.0
**Requires**: GA4 Data API v1alpha access
