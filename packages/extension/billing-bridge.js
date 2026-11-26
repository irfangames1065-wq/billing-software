// billing-bridge.js - Isolated-world bridge for billing.patchopt.com & localhost
// Zero inline script injection, safe MV3 messaging with error and timeout guards.
(function () {
  if (window.__patchoptBillingBridgeLoaded) return;
  window.__patchoptBillingBridgeLoaded = true;

  const EXTENSION_VERSION = "2.3.0";
  let statusIntervalId = null;

  function isExtensionContextValid() {
    try {
      return Boolean(typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function postToPage(payload) {
    try {
      window.postMessage(payload, window.location.origin);
    } catch (_) {
      try {
        window.postMessage(payload, "*");
      } catch (__) {}
    }
  }

  function markExtensionReady() {
    if (!isExtensionContextValid()) {
      if (statusIntervalId) {
        clearInterval(statusIntervalId);
        statusIntervalId = null;
      }
      return;
    }
    if (document.documentElement) {
      document.documentElement.setAttribute("data-patchopt-extension-installed", "true");
      document.documentElement.setAttribute("data-patchopt-extension-version", EXTENSION_VERSION);
      document.documentElement.setAttribute("data-gen2k-extension-installed", "true");
      document.documentElement.setAttribute("data-gen2k-extension-version", EXTENSION_VERSION);
    }
  }

  function broadcastReadyStatus() {
    if (!isExtensionContextValid()) return;
    markExtensionReady();
    postToPage({
      type: "PATCHOPT_EXTENSION_STATUS",
      installed: true,
      version: EXTENSION_VERSION
    });
    postToPage({
      type: "GEN2K_EXTENSION_STATUS",
      installed: true,
      version: EXTENSION_VERSION
    });
  }

  function sendRuntimeMessageSafe(message, timeoutMs = 6000) {
    return new Promise((resolve) => {
      if (!isExtensionContextValid() || !chrome.runtime.sendMessage) {
        resolve({
          success: false,
          reason: "EXTENSION_DISCONNECTED",
          message: "Extension context was reloaded or disconnected. Please refresh this billing page."
        });
        return;
      }

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({
            success: false,
            reason: "TIMEOUT",
            message: "Extension background worker timed out waiting for a response."
          });
        }
      }, timeoutMs);

      try {
        chrome.runtime.sendMessage(message, (response) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);

          const lastErr = chrome.runtime.lastError;
          if (lastErr) {
            resolve({
              success: false,
              reason: "COMMUNICATION_ERROR",
              message: lastErr.message || "Failed to establish extension communication."
            });
            return;
          }

          if (response === undefined || response === null) {
            resolve({
              success: false,
              reason: "NO_RESPONSE",
              message: "No response received from extension background service."
            });
            return;
          }

          resolve(response);
        });
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({
            success: false,
            reason: "COMMUNICATION_ERROR",
            message: err?.message || "Extension runtime messaging error."
          });
        }
      }
    });
  }

  function sanitizeInvoicePayload(raw) {
    if (!raw || typeof raw !== "object") return null;
    const copy = { ...raw };
    delete copy.password;
    delete copy.username;
    delete copy.captcha;
    delete copy.otp;
    return copy;
  }

  // Register extension->page message listener FIRST
  if (isExtensionContextValid() && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || !message.type) return false;

      if (message.type === "PORTAL_PAGE_STATE_CHANGED" || message.type === "PATCHOPT_PORTAL_STATE_UPDATE") {
        const data = message.data || message;
        postToPage({
          type: "PATCHOPT_PORTAL_STATE_UPDATE",
          data
        });
        sendResponse({ received: true });
        return false;
      }

      if (message.type === "PORTAL_AUTOFILL_COMPLETED" || message.type === "PATCHOPT_AUTOFILL_RESULT") {
        const result = message.result || {
          success: Boolean(message.success ?? true),
          reason: message.reason || "FORM_FILLED",
          audit: message.audit,
          validation: message.validation
        };
        postToPage({
          type: "PATCHOPT_AUTOFILL_RESULT",
          result
        });
        sendResponse({ received: true });
        return false;
      }

      if (message.type === "EBN_CAPTURED" || message.type === "PATCHOPT_EBN_CAPTURED") {
        const data = message.data || message;
        postToPage({
          type: "PATCHOPT_EBN_CAPTURED",
          data
        });
        if (data && data.ebn) {
          postToPage({
            type: "GEN2K_EBN_CAPTURED",
            ebn: data.ebn,
            validUntil: data.validUntil
          });
        }
        sendResponse({ received: true });
        return false;
      }

      return false;
    });
  }

  // Relay storage EBN updates if billing tab missed direct message
  if (isExtensionContextValid() && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.lastGeneratedEbn && changes.lastGeneratedEbn.newValue) {
        postToPage({
          type: "PATCHOPT_EBN_CAPTURED",
          data: changes.lastGeneratedEbn.newValue
        });
      }
    });
  }

  // Listen for messages from the Billing Web App
  window.addEventListener("message", async (event) => {
    if (event.source !== window || !event.data || typeof event.data.type !== "string") return;

    const msgType = event.data.type;

    if (msgType === "PATCHOPT_PING_EXTENSION" || msgType === "GEN2K_QUERY_EXTENSION") {
      broadcastReadyStatus();
      return;
    }

    if (msgType === "PATCHOPT_PORTAL_OPENED_FROM_APP") {
      const res = await sendRuntimeMessageSafe({ type: "PORTAL_OPENED_FROM_APP" }, 4000);
      if (res && res.state) {
        postToPage({
          type: "PATCHOPT_PORTAL_STATE_UPDATE",
          data: res
        });
      }
      return;
    }

    if (msgType === "PATCHOPT_SET_ACTIVE_INVOICE" || msgType === "GEN2K_SET_EWAY_PAYLOAD") {
      const sanitized = sanitizeInvoicePayload(event.data.payload);
      if (!sanitized || !sanitized.docNo) {
        postToPage({
          type: "PATCHOPT_INVOICE_SYNCED",
          success: false,
          reason: "INVALID_PAYLOAD",
          message: "Invoice payload is incomplete (missing Document/Invoice Number)."
        });
        return;
      }

      const res = await sendRuntimeMessageSafe(
        {
          type: "ACTIVE_INVOICE_UPDATED",
          payload: sanitized,
          sourceOrigin: window.location.origin
        },
        5000
      );

      postToPage({
        type: "PATCHOPT_INVOICE_SYNCED",
        success: Boolean(res && res.success),
        docNo: sanitized.docNo,
        portalUpdated: Boolean(res && res.portalUpdated),
        reason: res?.reason,
        message: res?.message
      });
      return;
    }

    if (msgType === "PATCHOPT_CLEAR_ACTIVE_INVOICE") {
      const res = await sendRuntimeMessageSafe({ type: "CLEAR_ACTIVE_INVOICE" }, 3000);
      postToPage({
        type: "PATCHOPT_INVOICE_SYNCED",
        success: Boolean(res && res.success),
        docNo: null,
        cleared: true
      });
      return;
    }

    if (msgType === "PATCHOPT_AUTOFILL_INVOICE") {
      const sanitized = sanitizeInvoicePayload(event.data.payload);
      if (!sanitized || !sanitized.docNo) {
        postToPage({
          type: "PATCHOPT_AUTOFILL_RESULT",
          result: {
            success: false,
            reason: "INVOICE_NOT_SELECTED",
            message: "Select Invoice in Billing Application before clicking Auto-Fill Invoice Details."
          }
        });
        return;
      }

      const response = await sendRuntimeMessageSafe(
        {
          type: "TRIGGER_PORTAL_AUTOFILL",
          payload: sanitized
        },
        12000
      );

      postToPage({
        type: "PATCHOPT_AUTOFILL_RESULT",
        result: response
      });
      return;
    }

    if (msgType === "PATCHOPT_CHECK_PORTAL_STATUS") {
      const response = await sendRuntimeMessageSafe({ type: "CHECK_PORTAL_STATUS" }, 4000);
      postToPage({
        type: "PATCHOPT_PORTAL_STATUS_RESULT",
        result: response
      });
      return;
    }
  });

  // Initial readiness & portal state query
  markExtensionReady();
  broadcastReadyStatus();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      broadcastReadyStatus();
      sendRuntimeMessageSafe({ type: "CHECK_PORTAL_STATUS" }, 4000).then((res) => {
        if (res && res.state) {
          postToPage({
            type: "PATCHOPT_PORTAL_STATUS_RESULT",
            result: res
          });
        }
      });
    });
  } else {
    sendRuntimeMessageSafe({ type: "CHECK_PORTAL_STATUS" }, 4000).then((res) => {
      if (res && res.state) {
        postToPage({
          type: "PATCHOPT_PORTAL_STATUS_RESULT",
          result: res
        });
      }
    });
  }

  statusIntervalId = setInterval(broadcastReadyStatus, 2500);
})();
