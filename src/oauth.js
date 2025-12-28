/**
 * Google Identity Services (OAuth)
 * Handles Google OAuth authentication
 */

import { CLIENT_ID, SCOPES } from "../core/config.js";

export function initGoogleIdentityServices() {
  return new Promise((resolve) => {
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      function checkReady() {
        if (window.google?.accounts?.oauth2) {
          resolve();
        } else {
          setTimeout(checkReady, 50);
        }
      }
      checkReady();
    };
    document.head.appendChild(script);
  });
}

export function createTokenClient(callback) {
  return google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback,
  });
}
