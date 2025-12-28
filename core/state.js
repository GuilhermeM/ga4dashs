/**
 * Global State
 * Centralized state management
 */

export const state = {
  accessToken: null,
  propertyId: null,
  properties: [],
  dateRange: {
    startDate: "",
    endDate: "",
  },
  tokenClient: null,
  // Last loaded data per feature (for CSV export)
  last: {
    mde: null,
    channels: null,
    pageTypes: null,
    states: null,
    categories: null,
    products: null,
  },
};
