// background.js - Manifest V3 Service Worker for Patchopt E-Way Bill Assistant v2.3.0
// Reliable MV3 messaging with timeout guards, single-shot dynamic injection, and scoped data isolation.

console.log("⚡ Patchopt E-Way Bill Assistant background worker v2.3.0 initialized.");

let trackedPortal = {
  tabId: null,
  windowId: null,
  url: null,
  state: "PORTAL_NOT_OPEN",
  lastSeen: 0,
  details: null
};

const storageReadyPromise = new Promise((resolve) => {
  try {
    chrome.storage.local.get(["trackedPortal"], (res) => {
      if (!chrome.runtime.lastError && res && res.trackedPortal) {
        trackedPortal = { ...trackedPortal, ...res.trackedPortal };
      }
      resolve();
    });
  } catch (_) {
    resolve();
  }
});

function isPortalUrl(url) {
  if (!url || typeof url !== "string") return false;
  const u = url.toLowerCase();
  return (
    u.includes("ewaybillgst.gov.in") ||
    u.includes("ewaybill.nic.in") ||
    u.includes("ewaybill2.nic.in") ||
    u.includes("mis.ewaybillgst.gov.in")
  );
}

function isBillingUrl(url) {
  if (!url || typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "billing.patchopt.com" ||
      host.endsWith(".patchopt.com") ||
      host === "patchopt.com" ||
      host === "localhost" ||
      host === "127.0.0.1"
    );
  } catch (_) {
    return false;
  }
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

function sendMessageToTabRaw(tabId, message, timeoutMs = 4500) {
  return new Promise((resolve) => {
    if (!tabId) {
      resolve({ ok: false, error: "INVALID_TAB_ID" });
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ ok: false, error: "TAB_TIMEOUT", message: "Portal tab timed out responding." });
      }
    }, timeoutMs);

    try {
      chrome.tabs.sendMessage(tabId, message, (response) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);

        const lastErr = chrome.runtime.lastError;
        if (lastErr) {
          resolve({
            ok: false,
            error: lastErr.message || "TAB_COMM_ERROR",
            missingReceiver:
              (lastErr.message || "").includes("Receiving end does not exist") ||
              (lastErr.message || "").includes("Could not establish connection")
          });
          return;
        }

        resolve({ ok: true, response });
      });
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ ok: false, error: err?.message || "TAB_SEND_THROW" });
      }
    }
  });
}

async function ensureContentScriptInjected(tabId) {
  if (!tabId) return false;

  // Verify tab exists and points to a valid portal URL before injecting or messaging
  let tab;
  try {
    tab = await chrome.tabs.get(tabId);
  } catch (_) {
    return false;
  }

  const url = tab?.url || tab?.pendingUrl || "";
  if (!tab || tab.discarded || !isPortalUrl(url)) {
    return false;
  }

  const ping = await sendMessageToTabRaw(tabId, { type: "PING_ASSISTANT" }, 1500);
  if (ping.ok && ping.response && ping.response.pong) {
    return true;
  }

  // Only inject once if receiver did not exist
  try {
    if (chrome.scripting) {
      await chrome.scripting.insertCSS({
        target: { tabId, allFrames: false },
        files: ["content.css"]
      }).catch(() => {});

      await chrome.scripting.executeScript({
        target: { tabId, allFrames: false },
        files: ["portal-alert-hook.js"],
        world: "MAIN"
      }).catch(() => {});

      await chrome.scripting.executeScript({
        target: { tabId, allFrames: false },
        files: ["content.js"]
      });

      // Allow freshly injected listener to attach before returning
      await new Promise((r) => setTimeout(r, 200));
      const verifyPing = await sendMessageToTabRaw(tabId, { type: "PING_ASSISTANT" }, 1500);
      return Boolean(verifyPing.ok && verifyPing.response && verifyPing.response.pong);
    }
  } catch (injErr) {
    console.warn("Dynamic portal script injection failed:", injErr?.message || injErr);
  }

  return false;
}

async function sendToPortalTabReliably(tabId, message, timeoutMs = 6000) {
  const firstTry = await sendMessageToTabRaw(tabId, message, timeoutMs);
  if (firstTry.ok) return firstTry;

  if (firstTry.missingReceiver) {
    const injected = await ensureContentScriptInjected(tabId);
    if (injected) {
      return sendMessageToTabRaw(tabId, message, timeoutMs);
    }
  }
  return firstTry;
}

function broadcastToBillingTabs(message) {
  try {
    chrome.tabs.query({}, (tabs) => {
      if (chrome.runtime.lastError || !Array.isArray(tabs)) return;
      for (const tab of tabs) {
        const url = tab.url || tab.pendingUrl || "";
        if (tab.id && !tab.discarded && isBillingUrl(url)) {
          sendMessageToTabRaw(tab.id, message, 2000).catch(() => {});
        }
      }
    });
  } catch (_) {}
}

// Multi-layered Portal Tab Detector (normal tabs AND standalone chrome popups)
async function findPortalTab() {
  await storageReadyPromise;

  // Check 1: Tracked tab ID
  if (trackedPortal.tabId) {
    try {
      const tab = await chrome.tabs.get(trackedPortal.tabId);
      const url = tab?.url || tab?.pendingUrl || "";
      if (tab && !tab.discarded && isPortalUrl(url)) {
        return tab;
      }
    } catch (_) {
      trackedPortal.tabId = null;
    }
  }

  // Check 2: All Chrome windows including popup windows
  try {
    const windows = await chrome.windows.getAll({ populate: true, windowTypes: ["normal", "popup"] });
    for (const win of windows) {
      if (!win.tabs) continue;
      for (const tab of win.tabs) {
        const url = tab.url || tab.pendingUrl || "";
        if (!tab.discarded && isPortalUrl(url)) {
          trackedPortal.tabId = tab.id;
          trackedPortal.windowId = win.id;
          trackedPortal.url = url;
          trackedPortal.lastSeen = Date.now();
          chrome.storage.local.set({ trackedPortal });
          return tab;
        }
      }
    }
  } catch (_) {}

  // Check 3: Direct URL match query
  try {
    const tabs = await chrome.tabs.query({
      url: [
        "*://ewaybillgst.gov.in/*",
        "*://*.ewaybillgst.gov.in/*",
        "*://*.nic.in/*"
      ]
    });
    if (tabs && tabs.length > 0) {
      const tab = tabs[0];
      if (tab && !tab.discarded) {
        trackedPortal.tabId = tab.id;
        trackedPortal.windowId = tab.windowId;
        trackedPortal.url = tab.url || tab.pendingUrl || "";
        trackedPortal.lastSeen = Date.now();
        chrome.storage.local.set({ trackedPortal });
        return tab;
      }
    }
  } catch (_) {}

  return null;
}

function focusPortalWindow(windowId, tabId) {
  try {
    if (windowId) {
      chrome.windows.update(windowId, { focused: true }).catch(() => {});
    }
    if (tabId) {
      chrome.tabs.update(tabId, { active: true }).catch(() => {});
    }
  } catch (_) {}
}

// ----------------------------------------------------------------------
// MESSAGE ROUTING WITH SAFE ASYNC RESPONSE GUARANTEE
// ----------------------------------------------------------------------

function runAsyncHandler(sendResponse, fn) {
  let responded = false;
  const safeRespond = (payload) => {
    if (responded) return;
    responded = true;
    try {
      sendResponse(payload);
    } catch (_) {}
  };

  Promise.resolve()
    .then(() => fn(safeRespond))
    .catch((err) => {
      safeRespond({
        success: false,
        reason: "INTERNAL_ERROR",
        message: err?.message || "Unexpected background worker error."
      });
    });

  return true;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== "string") return false;

  // 1. Portal content script registration & heartbeat
  if (message.type === "PORTAL_TAB_REGISTERED" || message.type === "PORTAL_HEARTBEAT") {
    if (sender && sender.tab && isPortalUrl(sender.tab.url || message.url || "")) {
      trackedPortal.tabId = sender.tab.id;
      trackedPortal.windowId = sender.tab.windowId;
      trackedPortal.url = sender.tab.url || message.url || trackedPortal.url;
      trackedPortal.state = message.state || trackedPortal.state;
      trackedPortal.lastSeen = Date.now();
      trackedPortal.details = message.details || trackedPortal.details;
      chrome.storage.local.set({ trackedPortal });

      if (message.type === "PORTAL_TAB_REGISTERED") {
        broadcastToBillingTabs({
          type: "PATCHOPT_PORTAL_STATE_UPDATE",
          data: {
            state: trackedPortal.state,
            tabId: sender.tab.id,
            windowId: sender.tab.windowId,
            url: trackedPortal.url
          }
        });
      }
    }
    sendResponse({ registered: true, tabId: sender?.tab?.id || null });
    return false;
  }

  // 2. Real-time active invoice sync from billing app
  if (message.type === "ACTIVE_INVOICE_UPDATED") {
    return runAsyncHandler(sendResponse, async (respond) => {
      const sanitized = sanitizeInvoicePayload(message.payload);
      if (!sanitized || !sanitized.docNo) {
        respond({
          success: false,
          reason: "INVALID_PAYLOAD",
          message: "Invoice payload is missing Document Number."
        });
        return;
      }

      await new Promise((resolve) => {
        chrome.storage.local.set(
          { activeEwayBill: sanitized, timestamp: Date.now() },
          () => resolve()
        );
      });

      const tab = await findPortalTab();
      let portalUpdated = false;
      if (tab && tab.id) {
        const delivery = await sendToPortalTabReliably(
          tab.id,
          {
            type: "TRANSFER_INVOICE_PAYLOAD",
            payload: sanitized,
            source: "Billing App Auto-Sync"
          },
          4000
        );
        portalUpdated = Boolean(delivery.ok && delivery.response?.success);
      }

      respond({
        success: true,
        docNo: sanitized.docNo,
        portalFound: Boolean(tab),
        portalUpdated
      });
    });
  }

  // 3. Clear active invoice
  if (message.type === "CLEAR_ACTIVE_INVOICE") {
    return runAsyncHandler(sendResponse, async (respond) => {
      await new Promise((resolve) => {
        chrome.storage.local.remove(["activeEwayBill", "timestamp"], () => resolve());
      });
      const tab = await findPortalTab();
      if (tab && tab.id) {
        await sendToPortalTabReliably(tab.id, { type: "CLEAR_ACTIVE_INVOICE" }, 2000);
      }
      respond({ success: true });
    });
  }

  // 4. Portal assistant requesting active invoice on load
  if (message.type === "REQUEST_ACTIVE_INVOICE" || message.type === "GET_ACTIVE_BILL") {
    return runAsyncHandler(sendResponse, async (respond) => {
      chrome.storage.local.get(["activeEwayBill", "timestamp"], (res) => {
        if (chrome.runtime.lastError) {
          respond({ success: false, payload: null });
          return;
        }
        respond({
          success: Boolean(res?.activeEwayBill),
          payload: res?.activeEwayBill || null,
          activeEwayBill: res?.activeEwayBill || null,
          timestamp: res?.timestamp || null
        });
      });
    });
  }

  // 5. Portal page state changes
  if (message.type === "PORTAL_PAGE_STATE_CHANGED") {
    if (sender && sender.tab && isPortalUrl(sender.tab.url || message.url || "")) {
      trackedPortal.tabId = sender.tab.id;
      trackedPortal.windowId = sender.tab.windowId;
      trackedPortal.url = sender.tab.url || message.url || trackedPortal.url;
      trackedPortal.state = message.state || trackedPortal.state;
      trackedPortal.lastSeen = Date.now();
      chrome.storage.local.set({ trackedPortal });
    }
    broadcastToBillingTabs({
      type: "PATCHOPT_PORTAL_STATE_UPDATE",
      data: {
        ...message,
        tabId: sender?.tab?.id || trackedPortal.tabId,
        windowId: sender?.tab?.windowId || trackedPortal.windowId
      }
    });
    sendResponse({ received: true });
    return false;
  }

  // 6. App notified that portal popup was opened
  if (message.type === "PORTAL_OPENED_FROM_APP") {
    return runAsyncHandler(sendResponse, async (respond) => {
      await new Promise((r) => setTimeout(r, 600));
      const tab = await findPortalTab();
      if (!tab || !tab.id) {
        respond({ portalOpen: false, state: "PORTAL_NOT_OPEN" });
        return;
      }

      const res = await sendToPortalTabReliably(tab.id, { type: "QUERY_PAGE_STATE" }, 3500);
      const state = res.ok && res.response?.pageState?.state
        ? res.response.pageState.state
        : "PORTAL_LOGIN_PAGE";

      trackedPortal.state = state;
      trackedPortal.lastSeen = Date.now();
      chrome.storage.local.set({ trackedPortal });

      const updateData = {
        state,
        tabId: tab.id,
        windowId: tab.windowId,
        url: tab.url || tab.pendingUrl || ""
      };
      broadcastToBillingTabs({ type: "PATCHOPT_PORTAL_STATE_UPDATE", data: updateData });
      respond({ portalOpen: true, ...updateData });
    });
  }

  // 7. Explicit status query from billing app or popup
  if (message.type === "CHECK_PORTAL_STATUS") {
    return runAsyncHandler(sendResponse, async (respond) => {
      const tab = await findPortalTab();
      if (!tab || !tab.id) {
        trackedPortal.state = "PORTAL_NOT_OPEN";
        respond({
          portalOpen: false,
          state: "PORTAL_NOT_OPEN",
          message: "Official GST Portal is not open. Click 'Open Official Portal' first."
        });
        return;
      }

      const res = await sendToPortalTabReliably(tab.id, { type: "QUERY_PAGE_STATE" }, 3500);
      if (res.ok && res.response && res.response.pageState) {
        trackedPortal.state = res.response.pageState.state;
        trackedPortal.lastSeen = Date.now();
        chrome.storage.local.set({ trackedPortal });
        respond({
          portalOpen: true,
          tabId: tab.id,
          windowId: tab.windowId,
          url: tab.url,
          state: res.response.pageState.state,
          pageState: res.response.pageState
        });
      } else {
        respond({
          portalOpen: true,
          tabId: tab.id,
          windowId: tab.windowId,
          url: tab.url,
          state: trackedPortal.state && trackedPortal.state !== "PORTAL_NOT_OPEN"
            ? trackedPortal.state
            : "PORTAL_LOGIN_PAGE",
          reason: res.error || "STANDBY"
        });
      }
    });
  }

  // 8. Trigger verified Auto-Fill from billing app or extension popup
  if (message.type === "TRIGGER_PORTAL_AUTOFILL") {
    return runAsyncHandler(sendResponse, async (respond) => {
      let payload = sanitizeInvoicePayload(message.payload);
      if (!payload || !payload.docNo) {
        const stored = await new Promise((resolve) => {
          chrome.storage.local.get(["activeEwayBill"], (res) => resolve(res?.activeEwayBill || null));
        });
        payload = sanitizeInvoicePayload(stored);
      }

      if (!payload || !payload.docNo) {
        respond({
          success: false,
          reason: "INVOICE_NOT_SELECTED",
          state: "INVOICE_NOT_SELECTED",
          message: "Select Invoice in Billing Application first before auto-filling."
        });
        return;
      }

      chrome.storage.local.set({ activeEwayBill: payload, timestamp: Date.now() });

      const tab = await findPortalTab();
      if (!tab || !tab.id) {
        respond({
          success: false,
          reason: "PORTAL_NOT_OPEN",
          state: "PORTAL_NOT_OPEN",
          message: "Official GST Portal is not open. Click 'Open Official Portal' first."
        });
        return;
      }

      focusPortalWindow(tab.windowId, tab.id);

      const delivery = await sendToPortalTabReliably(
        tab.id,
        {
          type: "EXECUTE_AUTOFILL",
          payload
        },
        11000
      );

      if (!delivery.ok || !delivery.response) {
        respond({
          success: false,
          reason: "CONNECTION_ERROR",
          state: "CONNECTION_ERROR",
          message:
            delivery.message ||
            "Portal tab is open but did not respond. Please ensure the portal page finished loading and refresh if needed."
        });
        return;
      }

      respond(delivery.response);
    });
  }

  // 9. Relay completion and EBN capture to billing tabs
  if (message.type === "PORTAL_AUTOFILL_COMPLETED") {
    broadcastToBillingTabs({
      type: "PATCHOPT_AUTOFILL_RESULT",
      result: {
        success: Boolean(message.success ?? true),
        reason: message.reason || "FORM_FILLED",
        audit: message.audit,
        validation: message.validation
      }
    });
    sendResponse({ received: true });
    return false;
  }

  if (message.type === "EBN_CAPTURED") {
    chrome.storage.local.set({ lastGeneratedEbn: message.data });
    broadcastToBillingTabs({
      type: "PATCHOPT_EBN_CAPTURED",
      data: message.data
    });
    sendResponse({ success: true });
    return false;
  }

  return false;
});

// Track portal navigations cleanly (Login -> OTP -> Dashboard -> Generate New)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const url = tab?.url || tab?.pendingUrl || "";
  if (!isPortalUrl(url)) return;

  trackedPortal.tabId = tabId;
  trackedPortal.windowId = tab.windowId;
  trackedPortal.url = url;
  trackedPortal.lastSeen = Date.now();
  chrome.storage.local.set({ trackedPortal });

  if (changeInfo.status === "complete") {
    sendToPortalTabReliably(tabId, { type: "QUERY_PAGE_STATE" }, 3000).then((res) => {
      if (res.ok && res.response?.pageState) {
        trackedPortal.state = res.response.pageState.state;
        chrome.storage.local.set({ trackedPortal });
        broadcastToBillingTabs({
          type: "PATCHOPT_PORTAL_STATE_UPDATE",
          data: {
            state: res.response.pageState.state,
            loginError: res.response.pageState.loginError || null,
            tabId,
            windowId: tab.windowId,
            url
          }
        });
      }
    });
  }
});

// Tab / Window closed cleanup
chrome.tabs.onRemoved.addListener((tabId) => {
  if (trackedPortal.tabId === tabId) {
    trackedPortal.tabId = null;
    trackedPortal.state = "PORTAL_NOT_OPEN";
    chrome.storage.local.set({ trackedPortal });
    broadcastToBillingTabs({
      type: "PATCHOPT_PORTAL_STATE_UPDATE",
      data: { state: "PORTAL_NOT_OPEN" }
    });
  }
});

chrome.windows.onRemoved.addListener((windowId) => {
  if (trackedPortal.windowId === windowId) {
    trackedPortal.tabId = null;
    trackedPortal.windowId = null;
    trackedPortal.state = "PORTAL_NOT_OPEN";
    chrome.storage.local.set({ trackedPortal });
    broadcastToBillingTabs({
      type: "PATCHOPT_PORTAL_STATE_UPDATE",
      data: { state: "PORTAL_NOT_OPEN" }
    });
  }
});
