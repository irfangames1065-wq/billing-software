// portal-alert-hook.js - External MAIN-world script for official portal alert observation
// Runs as a declared MV3 MAIN-world file (zero inline scripts, full CSP compliance).
(function () {
  if (window.__patchoptPortalAlertHooked) return;
  window.__patchoptPortalAlertHooked = true;

  const origAlert = window.alert;
  if (typeof origAlert !== "function") return;

  window.alert = function (msg) {
    try {
      window.postMessage(
        {
          type: "PATCHOPT_PORTAL_ALERT",
          alertText: String(msg ?? "")
        },
        window.location.origin
      );
    } catch (_) {
      // Ignore postMessage failures cleanly
    }
    return origAlert.apply(this, arguments);
  };
})();
