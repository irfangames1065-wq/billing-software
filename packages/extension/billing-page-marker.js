// billing-page-marker.js - External MAIN-world marker for billing.patchopt.com & localhost
// Exposes extension presence cleanly without inline script injection.
(function () {
  try {
    window.__PATCHOPT_EXTENSION_INSTALLED__ = true;
    window.__PATCHOPT_EXTENSION_VERSION__ = "2.3.0";
  } catch (_) {}
})();
