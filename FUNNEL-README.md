# GA4 Funnel Analysis - Setup Guide

## Overview

This dashboard now includes 3 funnel analysis pages that track conversion through different entry points:

1. **Funnel Home** (`funnel-home.html`) - Home → Collection → Product → Cart → Checkout → Purchase
2. **Funnel Collection** (`funnel-collection.html`) - Collection → Product → Cart → Checkout → Purchase
3. **Funnel Product** (`funnel-productpage.html`) - Product → Cart → Checkout → Purchase

All funnels are also aggregated in `index.html` for a consolidated view.

## Important: Configure Your Domain

**CRITICAL**: Before using the funnel reports, you MUST configure your store domain in `parent.html`.

### Steps to Configure:

1. Open `parent.html` in a text editor
2. Find line ~1194 where it says:
   ```javascript
   const STORE_DOMAIN = "yourstore.com"; // Change this to your actual domain
   ```
3. Replace `"yourstore.com"` with your actual Shopify store domain (e.g., `"mystore.myshopify.com"` or `"example.com"`)
4. Save the file

### Example Configuration:

For a Shopify store at `vibecoding.myshopify.com`:

```javascript
const STORE_DOMAIN = "vibecoding.myshopify.com";
```

For a custom domain at `example.com`:

```javascript
const STORE_DOMAIN = "example.com";
```

## How Funnel Steps Work

### Step Definitions:

Each funnel step uses filters to identify user actions:

- **Home**: Exact match on your homepage URL (requires domain config)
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

### 2. Domain Not Matching

**Cause**: `STORE_DOMAIN` in parent.html doesn't match your actual domain
**Solution**: Update `STORE_DOMAIN` to match your site (see configuration above)

### 3. Events Not Tracking

**Cause**: GA4 events (`add_to_cart`, `begin_checkout`, `purchase`) not firing
**Solution**: Check your GA4 implementation and verify events in GA4 DebugView

### 4. HTTP vs HTTPS Mismatch

**Cause**: Home step uses regex that matches both, but your site only uses one
**Solution**: The default regex `^https?://` handles both. If issues persist, check your pageLocation values in GA4 reports.

## Advanced: URL Pattern Matching

The Home step uses a **full regex** pattern:

```javascript
`^https?://(www\\.)?${STORE_DOMAIN.replace(/\./g, "\\.")}/(\\?.*)?$`
```

This matches:
- `http://yourstore.com/`
- `https://yourstore.com/`
- `https://www.yourstore.com/`
- `https://yourstore.com/?utm_source=google`

Other steps use simpler `CONTAINS` matching for flexibility.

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
