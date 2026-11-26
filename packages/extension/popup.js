// popup.js - Toolbar controller for Patchopt E-Way Bill Assistant v2.3.0

document.addEventListener("DOMContentLoaded", () => {
  const statusBadge = document.getElementById("portal-status-badge");
  const statusText = document.getElementById("portal-status-text");
  const billInfo = document.getElementById("bill-info");
  const autofillBtn = document.getElementById("autofill-btn");
  const openPortalBtn = document.getElementById("open-portal-btn");
  const clearBtn = document.getElementById("clear-btn");
  const feedbackEl = document.getElementById("popup-feedback");

  let activeBill = null;
  let portalState = "PORTAL_NOT_OPEN";

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function showFeedback(text, isError) {
    if (!feedbackEl) return;
    feedbackEl.style.display = "block";
    feedbackEl.textContent = text;
    feedbackEl.style.background = isError ? "#fef2f2" : "#ecfdf5";
    feedbackEl.style.color = isError ? "#b91c1c" : "#047857";
    feedbackEl.style.border = isError ? "1px solid #fecaca" : "1px solid #a7f3d0";
  }

  function sendRuntimeSafe(message) {
    return new Promise((resolve) => {
      if (!chrome?.runtime?.id || !chrome.runtime.sendMessage) {
        resolve({ success: false, error: "Extension unavailable" });
        return;
      }
      try {
        chrome.runtime.sendMessage(message, (response) => {
          if (chrome.runtime.lastError) {
            resolve({ success: false, error: chrome.runtime.lastError.message });
            return;
          }
          resolve(response || { success: false });
        });
      } catch (e) {
        resolve({ success: false, error: e?.message || "Messaging error" });
      }
    });
  }

  function updateButtons() {
    const onForm = portalState === "EWAY_BILL_FORM_READY" || portalState === "GENERATION_FORM" || portalState === "FORM_FILLED";
    autofillBtn.disabled = !(activeBill && activeBill.docNo && onForm);
  }

  function renderPortalStatus(state, message) {
    portalState = state || "PORTAL_NOT_OPEN";
    statusBadge.className = "status-badge";

    switch (portalState) {
      case "EWAY_BILL_FORM_READY":
      case "GENERATION_FORM":
      case "FORM_FILLED":
        statusBadge.classList.add("status-connected");
        statusText.textContent = "Portal Connected — Generation Form Ready";
        break;
      case "AUTHENTICATED":
        statusBadge.classList.add("status-connected");
        statusText.textContent = "Portal Connected (Open Generate New)";
        break;
      case "PORTAL_LOGIN_PAGE":
      case "LOGIN_PAGE":
        statusBadge.classList.add("status-waiting");
        statusText.textContent = "Waiting for User Login (Manual CAPTCHA/OTP)";
        break;
      case "OTP_REQUIRED":
        statusBadge.classList.add("status-waiting");
        statusText.textContent = "Waiting for User Login (Enter Government OTP)";
        break;
      case "AUTH_FAILED":
      case "CAPTCHA_FAILED":
        statusBadge.classList.add("status-error");
        statusText.textContent = message || "Portal Login Notice — Retry Manually";
        break;
      default:
        statusText.textContent = "Portal Not Open — Click Open Official Portal";
        break;
    }
    updateButtons();
  }

  function renderBillInfo(bill) {
    activeBill = bill && bill.docNo ? bill : null;
    if (activeBill) {
      billInfo.innerHTML = `
        <div style="color:#047857;font-weight:700;margin-bottom:4px;">Invoice Data Received</div>
        <div><strong>Invoice:</strong> ${escapeHtml(activeBill.docNo)}</div>
        <div><strong>Date:</strong> ${escapeHtml(activeBill.docDate || "N/A")}</div>
        <div><strong>Buyer:</strong> ${escapeHtml(activeBill.toTrdName || activeBill.toGstin || "N/A")}</div>
        <div><strong>Amount:</strong> ₹${Number(activeBill.totInvValue || 0).toFixed(2)}</div>
        <div><strong>Vehicle:</strong> ${escapeHtml(activeBill.vehicleNo || "N/A")}</div>
      `;
    } else {
      billInfo.innerHTML = `
        <span style="color:#64748b;">
          <strong>Select Invoice in Billing Application</strong><br>
          Open an invoice on billing.patchopt.com to sync all 19 mapped fields automatically.
        </span>
      `;
    }
    updateButtons();
  }

  // Load initial bill and live portal status
  if (chrome?.storage?.local) {
    chrome.storage.local.get(["activeEwayBill"], (res) => {
      if (!chrome.runtime.lastError) {
        renderBillInfo(res?.activeEwayBill || null);
      }
    });
  }

  sendRuntimeSafe({ type: "CHECK_PORTAL_STATUS" }).then((res) => {
    if (res && res.state) {
      renderPortalStatus(res.state, res.pageState?.loginError);
    } else {
      renderPortalStatus("PORTAL_NOT_OPEN");
    }
  });

  autofillBtn.addEventListener("click", async () => {
    autofillBtn.disabled = true;
    autofillBtn.textContent = "Auto-Filling...";
    const res = await sendRuntimeSafe({
      type: "TRIGGER_PORTAL_AUTOFILL",
      payload: activeBill
    });
    autofillBtn.textContent = "Auto-Fill Invoice Details";
    updateButtons();

    if (res && res.success) {
      const v = res.audit?.verified19Count ?? res.verifiedCount ?? 0;
      const t = res.audit?.total19Count ?? 19;
      showFeedback(`Verified ${v}/${t} mapped fields on official portal.`, v < t);
    } else {
      showFeedback(res?.message || "Could not auto-fill portal form.", true);
    }
  });

  openPortalBtn.addEventListener("click", () => {
    chrome.tabs.create({ url: "https://ewaybillgst.gov.in/Login.aspx" });
  });

  clearBtn.addEventListener("click", async () => {
    await sendRuntimeSafe({ type: "CLEAR_ACTIVE_INVOICE" });
    renderBillInfo(null);
    showFeedback("Active invoice payload cleared.", false);
  });
});
