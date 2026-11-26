// content.js - Patchopt E-Way Bill Assistant v2.3.0
// Injected on https://ewaybillgst.gov.in/* (and *.nic.in/*)
// Zero inline script injection, strict initialization order, reliable MV3 messaging, 19-field verified auto-fill.

(function () {
  "use strict";

  // Prevent duplicate injection in the same frame
  if (window.__patchoptAssistantInjected) return;
  window.__patchoptAssistantInjected = true;

  const isTopFrame = window === window.top;
  console.log("⚡ Patchopt E-Way Bill Assistant v2.3.0 loaded on official portal.");

  // ==========================================
  // 0. TOP-LEVEL STATE DECLARATIONS (NO TDZ)
  // ==========================================
  let lastCapturedPortalAlert = null;
  let lastReportedState = null;
  let currentBillData = null;
  let lastAuditResults = null;
  let pageDetectionState = null;
  let lastTransferredDocNo = null;
  let lastTransferredTotal = null;
  let isAutoFilling = false;
  let heartbeatIntervalId = null;
  let userModifiedListenerAttached = false;

  // ==========================================
  // 0.5 SAFE RUNTIME & UTILITY HELPERS
  // ==========================================
  function isExtensionContextValid() {
    try {
      return Boolean(typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function sendRuntimeSafe(message, callback) {
    if (!isExtensionContextValid() || !chrome.runtime.sendMessage) {
      if (heartbeatIntervalId) {
        clearInterval(heartbeatIntervalId);
        heartbeatIntervalId = null;
      }
      if (typeof callback === "function") callback(null);
      return;
    }

    try {
      chrome.runtime.sendMessage(message, (response) => {
        const lastErr = chrome.runtime.lastError;
        if (lastErr) {
          if (typeof callback === "function") callback(null, lastErr);
          return;
        }
        if (typeof callback === "function") callback(response || null, null);
      });
    } catch (err) {
      if (typeof callback === "function") callback(null, err);
    }
  }

  function escapeHtml(str) {
    if (str === undefined || str === null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatDateDisplay(dStr) {
    if (!dStr) return "N/A";
    try {
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(String(dStr).trim())) return String(dStr).trim();
      const d = new Date(dStr);
      if (isNaN(d.getTime())) return String(dStr);
      return d.toLocaleDateString("en-GB");
    } catch (_) {
      return String(dStr);
    }
  }

  function formatDateDmy(rawDate) {
    if (!rawDate) return "";
    const s = String(rawDate).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
    const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    }
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = d.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    }
    return s;
  }

  function waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function isElementVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden" && el.offsetParent !== null;
  }

  // Listen to MAIN-world portal-alert-hook.js messages (zero inline scripts)
  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data) return;
    if (event.data.type === "PATCHOPT_PORTAL_ALERT") {
      lastCapturedPortalAlert = event.data.alertText || null;
      console.warn("⚠️ Official portal alert observed:", lastCapturedPortalAlert);
      updatePageState();
    }
  });

  // ==========================================
  // 1. REGISTER EXTENSION LISTENERS FIRST
  // ==========================================
  if (isExtensionContextValid() && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message.type !== "string") return false;

      // Empty non-generation iframes defer to the main frame / frame owning the form
      const currentDetection = detectPageState();
      if (!isTopFrame && !currentDetection.isGenerationForm && !currentDetection.isLoginPage) {
        return false;
      }

      if (message.type === "PING_ASSISTANT") {
        sendResponse({
          pong: true,
          state: currentDetection.state,
          pageState: currentDetection
        });
        return false;
      }

      if (message.type === "QUERY_PAGE_STATE") {
        sendResponse({
          pageState: currentDetection
        });
        return false;
      }

      if (message.type === "CLEAR_ACTIVE_INVOICE") {
        currentBillData = null;
        lastTransferredDocNo = null;
        lastTransferredTotal = null;
        renderNoInvoiceState();
        updatePageState();
        sendResponse({ success: true });
        return false;
      }

      if (message.type === "TRANSFER_INVOICE_PAYLOAD") {
        setTransferStatus("RECEIVING_DATA", "Receiving invoice data from billing application...");
        setTimeout(() => {
          try {
            const applied = applyValidatedPayload(
              message.payload,
              message.source || "Billing App Auto-Sync",
              { skipStorageWrite: true }
            );
            sendResponse({ success: applied });
          } catch (err) {
            sendResponse({ success: false, message: err?.message || "Failed to apply payload." });
          }
        }, 80);
        return true;
      }

      if (message.type === "EXECUTE_AUTOFILL") {
        if (currentDetection.isLoginPage || currentDetection.state === "PORTAL_LOGIN_PAGE") {
          sendResponse({
            success: false,
            reason: "PORTAL_LOGIN_PAGE",
            state: "PORTAL_LOGIN_PAGE",
            message:
              "Waiting for User Login. Please enter your credentials, CAPTCHA, and OTP on the official portal, then open e-Waybill -> Generate New."
          });
          return false;
        }

        if (currentDetection.isOtpPage || currentDetection.state === "OTP_REQUIRED") {
          sendResponse({
            success: false,
            reason: "OTP_REQUIRED",
            state: "OTP_REQUIRED",
            message:
              "Official portal requires Government OTP verification. Complete OTP manually, then open e-Waybill -> Generate New."
          });
          return false;
        }

        if (!currentDetection.isGenerationForm && currentDetection.state !== "EWAY_BILL_FORM_READY") {
          sendResponse({
            success: false,
            reason: "NOT_ON_FORM",
            state: currentDetection.state,
            message:
              "Portal Connected, but not on the Generate E-Way Bill form. Open e-Waybill -> Generate New and click Auto-Fill Invoice Details again."
          });
          return false;
        }

        const candidate = message.payload || currentBillData;
        const val = validateTransferPayload(candidate);
        if (!val.valid) {
          sendResponse({
            success: false,
            reason: "INVOICE_NOT_SELECTED",
            state: "INVOICE_NOT_SELECTED",
            message: "Select Invoice in Billing Application first (" + val.errors.join(", ") + ")."
          });
          return false;
        }

        applyValidatedPayload(val.sanitized, "Billing Application Direct Trigger");

        performVerifiedAutoFill(val.sanitized, { forceOverwrite: Boolean(message.forceOverwrite) })
          .then((audit) => {
            const all19Passed = audit && audit.verified19Count >= audit.total19Count;
            sendResponse({
              success: Boolean(audit && audit.verified19Count > 0),
              partial: Boolean(audit && !all19Passed),
              reason: all19Passed ? "FORM_FILLED" : "PARTIAL_FILL",
              state: all19Passed ? "FORM_FILLED" : "PARTIAL_FAILURE",
              verifiedCount: audit?.verified19Count || 0,
              totalCount: audit?.total19Count || 19,
              failedFields: audit?.failedFields || [],
              audit,
              validation: audit?.validation,
              message: all19Passed
                ? `Auto-Fill completed (${audit.verified19Count}/${audit.total19Count} fields verified). Solve CAPTCHA and review before submitting.`
                : `Partially filled (${audit?.verified19Count || 0}/${audit?.total19Count || 19}). ${(audit?.failedFields || []).map((f) => `${f.name}: ${f.reason}`).slice(0, 3).join("; ")}`
            });
          })
          .catch((err) => {
            sendResponse({
              success: false,
              reason: "AUTOFILL_ERROR",
              message: err?.message || "Unexpected error during auto-fill."
            });
          });

        return true;
      }

      return false;
    });
  }

  // Real-time storage sync listener
  if (isExtensionContextValid() && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.activeEwayBill) return;
      if (changes.activeEwayBill.newValue) {
        applyValidatedPayload(changes.activeEwayBill.newValue, "Extension Storage Sync", { skipStorageWrite: true });
      } else {
        currentBillData = null;
        lastTransferredDocNo = null;
        lastTransferredTotal = null;
        renderNoInvoiceState();
        updatePageState();
      }
    });
  }

  // ==========================================
  // 2. LOGIN PAGE HELPER (NO CREDENTIAL COLLECTION OR AUTO-FILL)
  // ==========================================
  function categorizeLoginError(rawError) {
    if (!rawError || typeof rawError !== "string") return null;
    const msg = rawError.trim();
    const lower = msg.toLowerCase();

    if (lower.includes("captcha")) {
      return {
        state: "CAPTCHA_FAILED",
        error: msg,
        detail: "Official portal reported CAPTCHA validation failure. Enter the new CAPTCHA manually."
      };
    }
    if (lower.includes("blocked")) {
      return {
        state: "USER_BLOCKED",
        error: msg,
        detail: "User account is temporarily blocked on the official GST portal."
      };
    }
    if (lower.includes("credential") || lower.includes("password") || lower.includes("user")) {
      return {
        state: "AUTH_FAILED",
        error: msg,
        detail: `Official portal rejected credentials (${msg}). Check your GST username and password manually.`
      };
    }
    return {
      state: "AUTH_FAILED",
      error: msg,
      detail: msg
    };
  }

  function handleLoginFieldIntegration() {
    const pathname = window.location.pathname.toLowerCase();
    const usernameInput = document.querySelector(
      "#txt_username, input[name='txt_username'], #txtUserName, input[name='txtUserName']"
    );
    const passwordInput = document.querySelector(
      "#txt_password, input[name='txt_password'], #txtPassword, input[name='txtPassword'], input[type='password']"
    );
    const captchaInput = document.querySelector(
      "#txtCaptcha, #txt_captcha, input[name='txtCaptcha'], input[name='txt_captcha'], input[placeholder*='captcha' i]"
    );
    const loginBtn = document.querySelector(
      "#btnLogin, #btn_login, input[name='btnLogin'], input[name='btn_login'], input[type='submit'][value*='Login' i]"
    );

    const isLogin =
      pathname.endsWith("/login.aspx") || Boolean(usernameInput || passwordInput);
    if (!isLogin || (!usernameInput && !passwordInput)) return;

    // Never read, store, collect, or autofill passwords or usernames from extension storage!
    // Only guard against accidental leading/trailing spaces on manual username entry.
    if (usernameInput && !usernameInput.__whitespaceHooked) {
      usernameInput.__whitespaceHooked = true;
      usernameInput.addEventListener("blur", () => {
        if (usernameInput.value && usernameInput.value !== usernameInput.value.trim()) {
          usernameInput.value = usernameInput.value.trim();
          usernameInput.dispatchEvent(new Event("input", { bubbles: true }));
          usernameInput.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    }

    if (loginBtn && !loginBtn.__loginHooked) {
      loginBtn.__loginHooked = true;
      loginBtn.addEventListener(
        "click",
        () => {
          lastCapturedPortalAlert = null;
          if (usernameInput && usernameInput.value !== usernameInput.value.trim()) {
            usernameInput.value = usernameInput.value.trim();
          }
          if (captchaInput && !captchaInput.value.trim()) {
            captchaInput.focus();
          }
          sendRuntimeSafe({
            type: "PORTAL_PAGE_STATE_CHANGED",
            state: "VERIFYING_CREDENTIALS",
            loginError: null,
            detail: "Waiting for official GST portal login response..."
          });
        },
        true
      );
    }
  }

  // ==========================================
  // 3. PORTAL PAGE STATE MACHINE
  // ==========================================
  function detectPageState() {
    const url = window.location.href.toLowerCase();
    const pathname = window.location.pathname.toLowerCase();
    const bodyText = document.body ? document.body.innerText || "" : "";

    const hasPasswordInput = Boolean(
      document.querySelector(
        "input[type='password'], input[name*='Password' i], input[id*='Password' i], input[name*='txtPassword' i], #txt_password"
      )
    );
    const hasUsernameInput = Boolean(
      document.querySelector(
        "input[name*='username' i], input[name*='txt_username' i], input[id*='txtUserName' i], #txt_username"
      )
    );
    const hasLoginButton = Boolean(
      document.querySelector(
        "input[type='submit'][value*='Login' i], button[id*='btnLogin' i], input[name*='btn_login' i], #btnLogin"
      )
    );
    const hasLoginText =
      bodyText.includes("E - Waybill System") && (hasPasswordInput || hasUsernameInput);
    const isLoginPage =
      hasPasswordInput ||
      (hasUsernameInput && hasLoginButton) ||
      pathname.endsWith("/login.aspx") ||
      hasLoginText;

    const hasOtpInput = Boolean(
      document.querySelector(
        "input[name*='otp' i], input[id*='otp' i], #txt_otp, #txtOtp, input[placeholder*='otp' i]"
      )
    );
    const hasOtpText = Boolean(
      bodyText.match(/(enter\s*otp|one\s*time\s*password|two\s*factor|otp\s*sent|verify\s*otp)/i)
    );
    const isOtpPage = (hasOtpInput || hasOtpText) && !hasPasswordInput && !hasLoginButton;

    let loginError = lastCapturedPortalAlert || null;
    let categorized = null;
    if (isLoginPage) {
      if (!loginError) {
        const errorElements = document.querySelectorAll(
          "#lbl_msg, #lblMsg, #lblError, .alert, .error, span[id*='lblError' i], span[id*='lbl_msg' i], div[id*='err' i], span[id*='lblMsg' i], font[color='red'], font[color='Red']"
        );
        for (const el of errorElements) {
          const txt = el.innerText ? el.innerText.trim() : "";
          if (txt.length > 3 && !txt.includes("New Registration")) {
            loginError = txt;
            break;
          }
        }
      }
      if (!loginError) {
        const match = bodyText.match(
          /(Invalid Login Credentials[^\r\n.]*|Invalid Captcha[^\r\n.]*|User is blocked[^\r\n.]*|Invalid User[^\r\n.]*|Invalid entry in Username[^\r\n.]*)/i
        );
        if (match) loginError = match[0];
      }
      if (loginError) {
        categorized = categorizeLoginError(loginError);
      }
    }

    const isSessionExpired = Boolean(
      bodyText.match(/(session\s*(?:has\s*)?expired|session\s*time-?out|please\s*login\s*again)/i)
    );

    const hasDocNo = Boolean(
      document.querySelector(
        "#ctl00_MainContent_txtDocNo, #ctl00_ContentPlaceHolder1_txtDocNo, input[id$='txtDocNo'], input[name$='txtDocNo'], input[id*='DocNo' i]"
      )
    );
    const hasDocDate = Boolean(
      document.querySelector(
        "#ctl00_MainContent_txtDocDate, #ctl00_ContentPlaceHolder1_txtDocDate, input[id$='txtDocDate'], input[name$='txtDocDate'], input[id*='DocDate' i]"
      )
    );
    const hasGvItems = Boolean(
      document.querySelector("[id*='gvItemDetails'], table[id*='ItemDetails'], input[id*='ProductName' i]")
    );
    const hasSupplyRadio = Boolean(
      document.querySelector("input[name*='rblSupply' i], input[id*='rblSupply' i]")
    );
    const isGenerationPath = pathname.includes("billgeneration");
    const isGenerationForm =
      (hasDocNo || (hasDocDate && hasSupplyRadio) || hasGvItems || isGenerationPath) &&
      !isLoginPage &&
      !isOtpPage;

    const ebnMatch =
      bodyText.match(/E-?Way\s*Bill\s*(?:No|Number)\s*[:.\s]*([0-9]{12})\b/i) ||
      bodyText.match(/\b([0-9]{12})\b.*?(?:Generated|Valid\s*Until)/i);
    const isConfirmation = Boolean(
      ebnMatch && !isGenerationForm && !isLoginPage && !isOtpPage
    );

    const hasMenu = Boolean(
      document.querySelector(
        "#cssmenu, .menu, a[href*='BillGeneration'], a[href*='Logout'], a[href*='logout'], a[id*='lnkLogout']"
      )
    );
    const isDashboard = hasMenu && !isGenerationForm && !isLoginPage && !isOtpPage;

    let state = "UNSUPPORTED";
    if (isSessionExpired) state = "SESSION_EXPIRED";
    else if (categorized) state = categorized.state;
    else if (isOtpPage) state = "OTP_REQUIRED";
    else if (isLoginPage) state = "PORTAL_LOGIN_PAGE";
    else if (isGenerationForm) state = "EWAY_BILL_FORM_READY";
    else if (isConfirmation) state = "CONFIRMATION_PAGE";
    else if (isDashboard) state = "AUTHENTICATED";

    return {
      state,
      url,
      pathname,
      loginError: categorized ? categorized.error : loginError,
      loginDetail: categorized ? categorized.detail : null,
      hasDocNo,
      hasDocDate,
      hasGvItems,
      hasSupplyRadio,
      isLoginPage,
      isOtpPage,
      isGenerationForm,
      isConfirmation,
      isDashboard,
      ebn: ebnMatch ? ebnMatch[1] : null
    };
  }

  function trackManualEditsOnForm() {
    if (userModifiedListenerAttached || !document.body) return;
    userModifiedListenerAttached = true;
    const markUserEdit = (e) => {
      if (!e.isTrusted || isAutoFilling) return;
      const target = e.target;
      if (target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA")) {
        target.dataset.patchoptUserModified = "true";
      }
    };
    document.body.addEventListener("input", markUserEdit, true);
    document.body.addEventListener("change", markUserEdit, true);
  }

  function updatePageState() {
    handleLoginFieldIntegration();
    trackManualEditsOnForm();

    pageDetectionState = detectPageState();
    if (isTopFrame) {
      renderPageNotice(pageDetectionState);
    }

    if (pageDetectionState.state !== lastReportedState) {
      lastReportedState = pageDetectionState.state;
      sendRuntimeSafe({
        type: "PORTAL_PAGE_STATE_CHANGED",
        state: pageDetectionState.state,
        loginError: pageDetectionState.loginError || null,
        pathname: pageDetectionState.pathname,
        ebn: pageDetectionState.ebn || null
      });
    }
  }

  function observePageChanges() {
    if (!document.body) return;
    let updateTimeout = null;
    const observer = new MutationObserver(() => {
      clearTimeout(updateTimeout);
      updateTimeout = setTimeout(() => {
        updatePageState();
        checkForGeneratedEbn();
      }, 450);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("popstate", () => updatePageState());
  }

  // ==========================================
  // 4. INVOICE PAYLOAD VALIDATION & TRANSFER UI
  // ==========================================
  function validateTransferPayload(raw) {
    if (!raw) {
      return {
        valid: false,
        errors: ["Select Invoice in Billing Application"],
        warnings: [],
        fieldsCount: 0,
        sanitized: null
      };
    }

    let data = raw;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch (e) {
        return {
          valid: false,
          errors: ["Malformed JSON string: " + e.message],
          warnings: [],
          fieldsCount: 0,
          sanitized: null
        };
      }
    }

    if (data && data.billLists && Array.isArray(data.billLists) && data.billLists.length > 0) {
      data = data.billLists[0];
    }

    if (!data || typeof data !== "object") {
      return {
        valid: false,
        errors: ["Invalid invoice data object"],
        warnings: [],
        fieldsCount: 0,
        sanitized: null
      };
    }

    const errors = [];
    const warnings = [];
    let presentCount = 0;
    const firstItem = Array.isArray(data.itemList) && data.itemList[0] ? data.itemList[0] : {};

    const fromGstin = String(data.fromGstin || data.userGstin || "").trim();
    if (fromGstin) presentCount++;
    else errors.push("Missing Supplier GSTIN");

    const toGstin = String(data.toGstin || "").trim();
    if (toGstin) presentCount++;
    else warnings.push("Recipient GSTIN missing (defaults to URP)");

    const docType = String(data.docType || "INV").trim();
    if (docType) presentCount++;

    const docNo = String(data.docNo || "").trim();
    if (docNo) presentCount++;
    else errors.push("Missing Invoice Number");

    const docDate = String(data.docDate || "").trim();
    if (docDate) presentCount++;
    else warnings.push("Invoice Date missing");

    const totInvValue = Number(data.totInvValue || data.totalValue || 0);
    if (totInvValue > 0) presentCount++;
    else errors.push("Total Invoice Value must be greater than 0");

    if (String(firstItem.productName || "").trim()) presentCount++;
    else warnings.push("Product Name missing");

    if (String(firstItem.hsnCode || "").trim()) presentCount++;
    else warnings.push("HSN Code missing");

    if (Number(firstItem.quantity || 0) > 0) presentCount++;
    else warnings.push("Quantity missing");

    if (String(firstItem.qtyUnit || "").trim()) presentCount++;
    else warnings.push("Unit missing");

    const taxableVal = Number(data.totalValue || firstItem.taxableAmount || 0);
    if (taxableVal > 0) presentCount++;
    else warnings.push("Taxable Value missing");

    if (data.cgstValue !== undefined && data.cgstValue !== null) presentCount++;
    if (data.sgstValue !== undefined && data.sgstValue !== null) presentCount++;
    if (data.igstValue !== undefined && data.igstValue !== null) presentCount++;

    if (String(data.transporterId || "").trim()) presentCount++;
    if (String(data.transporterName || "").trim()) presentCount++;
    if (String(data.vehicleNo || "").trim()) presentCount++;
    else warnings.push("Vehicle Number not provided");

    if (Number(data.transDistance || 0) > 0) presentCount++;
    if (data.transactionType !== undefined && data.transactionType !== null) presentCount++;

    const sanitized = { ...data };
    delete sanitized.password;
    delete sanitized.username;
    delete sanitized.captcha;
    delete sanitized.otp;

    return {
      valid: errors.length === 0 && Boolean(docNo) && Boolean(fromGstin),
      errors,
      warnings,
      fieldsCount: presentCount,
      sanitized
    };
  }

  function setTransferStatus(status, detail) {
    const container = document.getElementById("gen2k-transfer-status-bar");
    if (!container) return;

    let title = "⏳ Waiting for Data";
    let css = "gen2k-transfer-waiting";
    let desc = detail || "Select Invoice in Billing Application";

    switch (status) {
      case "WAITING_FOR_DATA":
        title = "⏳ Select Invoice in Billing Application";
        css = "gen2k-transfer-waiting";
        break;
      case "RECEIVING_DATA":
        title = "📥 Receiving Data...";
        css = "gen2k-transfer-receiving";
        break;
      case "VALIDATING_DATA":
        title = "🔍 Validating Data...";
        css = "gen2k-transfer-validating";
        break;
      case "TRANSFER_SUCCESSFUL":
        title = "✅ Invoice Data Received";
        css = "gen2k-transfer-success";
        break;
      case "TRANSFER_FAILED":
        title = "❌ Transfer Validation Failed";
        css = "gen2k-transfer-failed";
        break;
    }

    container.innerHTML = `
      <div class="gen2k-transfer-pill ${css}">
        <span class="gen2k-transfer-title">${escapeHtml(title)}</span>
        <span class="gen2k-transfer-desc">${escapeHtml(desc)}</span>
      </div>
    `;
  }

  function renderNoInvoiceState() {
    setTransferStatus(
      "WAITING_FOR_DATA",
      "Select Invoice in Billing Application (billing.patchopt.com) to sync automatically."
    );
    const card = document.getElementById("gen2k-info-card");
    if (card) {
      card.innerHTML = `
        <div class="gen2k-empty-state">
          <strong>Select Invoice in Billing Application</strong><br>
          Open <a href="https://billing.patchopt.com" target="_blank" style="color: #6366f1;">billing.patchopt.com</a> and select an invoice. Data transfers here automatically.
        </div>
      `;
    }
    const autofillBtn = document.getElementById("gen2k-autofill-btn");
    if (autofillBtn) autofillBtn.disabled = true;
  }

  function applyValidatedPayload(billObj, sourceLabel, options = {}) {
    if (!billObj) return false;
    setTransferStatus("VALIDATING_DATA", `Validating 19 fields from ${sourceLabel || "billing app"}...`);
    const val = validateTransferPayload(billObj);

    if (!val.valid) {
      setTransferStatus("TRANSFER_FAILED", val.errors.join(", "));
      const autofillBtn = document.getElementById("gen2k-autofill-btn");
      if (autofillBtn) autofillBtn.disabled = true;
      return false;
    }

    lastTransferredDocNo = val.sanitized.docNo;
    lastTransferredTotal = val.sanitized.totInvValue;
    currentBillData = val.sanitized;

    if (!options.skipStorageWrite && isExtensionContextValid() && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({
        activeEwayBill: val.sanitized,
        timestamp: Date.now()
      });
    }

    updateInfoCard(val.sanitized);
    setTransferStatus(
      "TRANSFER_SUCCESSFUL",
      `Invoice ${val.sanitized.docNo} validated (${val.fieldsCount}/19 mapped fields ready).`
    );

    const autofillBtn = document.getElementById("gen2k-autofill-btn");
    const isForm =
      pageDetectionState?.isGenerationForm ||
      pageDetectionState?.state === "EWAY_BILL_FORM_READY" ||
      window.location.pathname.toLowerCase().includes("billgeneration");
    if (autofillBtn) {
      autofillBtn.disabled = !isForm;
    }

    return true;
  }

  // ==========================================
  // 5. FLOATING ASSISTANT WIDGET UI (TOP FRAME ONLY)
  // ==========================================
  function initAssistantWidget() {
    if (!isTopFrame || !document.body || document.getElementById("gen2k-assistant-root")) return;

    const root = document.createElement("div");
    root.id = "gen2k-assistant-root";
    root.innerHTML = `
      <div class="gen2k-badge" id="gen2k-toggle-btn" title="Toggle Patchopt E-Way Bill Assistant">
        <span class="gen2k-bolt">⚡</span>
        <span class="gen2k-badge-text">Patchopt Assistant</span>
        <span class="gen2k-status-dot" id="gen2k-status-dot"></span>
      </div>

      <div class="gen2k-panel" id="gen2k-main-panel">
        <div class="gen2k-header">
          <div class="gen2k-title">
            <span class="gen2k-bolt">⚡</span>
            <strong>Patchopt E-Way Bill Assistant</strong>
          </div>
          <button class="gen2k-close-btn" id="gen2k-close-btn" title="Close Panel">&times;</button>
        </div>

        <div class="gen2k-body">
          <div class="gen2k-page-banner" id="gen2k-page-banner">
            <div class="gen2k-loading-text">Detecting official portal state...</div>
          </div>

          <div class="gen2k-transfer-status-bar" id="gen2k-transfer-status-bar"></div>

          <div class="gen2k-info-card" id="gen2k-info-card">
            <div class="gen2k-loading-text">Checking synced invoice data...</div>
          </div>

          <!-- Optional Fallback Paste Drawer -->
          <div class="gen2k-paste-drawer" id="gen2k-paste-drawer" style="display: none;">
            <div class="gen2k-paste-drawer-header">
              <span class="gen2k-paste-drawer-title">📥 Import Invoice JSON (Fallback)</span>
              <button type="button" class="gen2k-paste-close" id="gen2k-paste-close" title="Close Drawer">&times;</button>
            </div>
            <div class="gen2k-paste-drawer-body">
              <p class="gen2k-paste-hint">Use only if billing tab is offline. Normal sync is automatic.</p>
              <textarea id="gen2k-paste-textarea" class="gen2k-paste-textarea" rows="3" placeholder='{"docNo":"INV/2026-27/146","fromGstin":"...", ...}'></textarea>
              <div class="gen2k-paste-feedback" id="gen2k-paste-feedback"></div>
              <div class="gen2k-paste-actions">
                <button type="button" class="gen2k-btn gen2k-btn-primary gen2k-btn-sm" id="gen2k-apply-paste-btn">Validate &amp; Apply</button>
                <button type="button" class="gen2k-btn gen2k-btn-secondary gen2k-btn-sm" id="gen2k-cancel-paste-btn">Cancel</button>
              </div>
            </div>
          </div>

          <div class="gen2k-actions">
            <button class="gen2k-btn gen2k-btn-primary" id="gen2k-autofill-btn" disabled>
              ⚡ Auto-Fill Invoice Details
            </button>
            <button class="gen2k-btn gen2k-btn-secondary" id="gen2k-overwrite-btn" style="display: none;">
              ↻ Overwrite User-Edited Portal Fields
            </button>
            <button class="gen2k-btn gen2k-btn-secondary" id="gen2k-paste-btn">
              📥 Manual JSON Fallback
            </button>
          </div>

          <div class="gen2k-progress-box" id="gen2k-progress-box" style="display: none;">
            <div class="gen2k-progress-header" id="gen2k-progress-header">
              <strong id="gen2k-status-headline">Verification Status</strong>
              <span class="gen2k-status-pill" id="gen2k-progress-count">0/19 verified</span>
            </div>

            <ul class="gen2k-checklist" id="gen2k-checklist">
              <li id="chk-doc" class="gen2k-check-idle">⏳ Document Details: Pending</li>
              <li id="chk-supplier" class="gen2k-check-idle">⏳ Supplier (From): Pending</li>
              <li id="chk-recipient" class="gen2k-check-idle">⏳ Recipient (To): Pending</li>
              <li id="chk-items" class="gen2k-check-idle">⏳ Line Items &amp; Taxes: Pending</li>
              <li id="chk-transport" class="gen2k-check-idle">⏳ Transport / Part-B: Pending</li>
            </ul>

            <div id="gen2k-failed-fields-box" class="gen2k-failed-fields-box" style="display: none;"></div>

            <div class="gen2k-captcha-reminder" id="gen2k-captcha-alert">
              ⚠️ <strong>Human Action Required:</strong> Solve the portal CAPTCHA manually and review every field before clicking Submit.
            </div>
          </div>

          <div class="gen2k-diag-toggle" id="gen2k-diag-toggle">
            <span>🔍 View Diagnostics &amp; 19-Field Audit</span>
            <span id="gen2k-diag-arrow">▼</span>
          </div>
          <div class="gen2k-diag-body" id="gen2k-diag-body" style="display: none;">
            <div class="gen2k-diag-row">
              <span class="gen2k-diag-key">Portal State:</span>
              <strong id="gen2k-diag-state">UNKNOWN</strong>
            </div>
            <div class="gen2k-diag-row">
              <span class="gen2k-diag-key">URL:</span>
              <span class="gen2k-diag-val" id="gen2k-diag-url">—</span>
            </div>
            <div class="gen2k-diag-row">
              <span class="gen2k-diag-key">Controls Detected:</span>
              <span class="gen2k-diag-val" id="gen2k-diag-fields">0</span>
            </div>
            <div class="gen2k-diag-log" id="gen2k-diag-log">
              No audit run yet. Open Generate New form and click Auto-Fill Invoice Details.
            </div>
            <button class="gen2k-btn gen2k-btn-secondary gen2k-btn-sm" id="gen2k-copy-diag-btn">
              📋 Copy Diagnostic Report
            </button>
          </div>
        </div>

        <div class="gen2k-footer">
          <span>billing.patchopt.com • Manifest V3 v2.3.0</span>
        </div>
      </div>
    `;

    document.body.appendChild(root);

    const toggleBtn = document.getElementById("gen2k-toggle-btn");
    const panel = document.getElementById("gen2k-main-panel");
    const closeBtn = document.getElementById("gen2k-close-btn");
    const autofillBtn = document.getElementById("gen2k-autofill-btn");
    const overwriteBtn = document.getElementById("gen2k-overwrite-btn");
    const pasteBtn = document.getElementById("gen2k-paste-btn");
    const diagToggle = document.getElementById("gen2k-diag-toggle");
    const copyDiagBtn = document.getElementById("gen2k-copy-diag-btn");

    toggleBtn?.addEventListener("click", () => panel?.classList.toggle("gen2k-panel-open"));
    closeBtn?.addEventListener("click", () => panel?.classList.remove("gen2k-panel-open"));

    const triggerAutofillFromWidget = async (forceOverwrite) => {
      const state = detectPageState();
      const isForm = state.isGenerationForm || state.state === "EWAY_BILL_FORM_READY";
      if (!isForm) {
        setTransferStatus("WAITING_FOR_DATA", "Navigate to e-Waybill -> Generate New first.");
        return;
      }
      if (!currentBillData) {
        setTransferStatus("WAITING_FOR_DATA", "Select Invoice in Billing Application first.");
        return;
      }
      if (autofillBtn) {
        autofillBtn.disabled = true;
        autofillBtn.textContent = "⏳ Auto-Filling 19 Fields...";
      }
      const audit = await performVerifiedAutoFill(currentBillData, { forceOverwrite });
      if (autofillBtn) {
        autofillBtn.disabled = false;
        autofillBtn.textContent = "⚡ Auto-Fill Invoice Details";
      }
      const all19Passed = audit && audit.verified19Count >= audit.total19Count;
      sendRuntimeSafe({
        type: "PORTAL_AUTOFILL_COMPLETED",
        success: Boolean(audit && audit.verified19Count > 0),
        reason: all19Passed ? "FORM_FILLED" : "PARTIAL_FILL",
        audit,
        validation: audit?.validation
      });
    };

    autofillBtn?.addEventListener("click", () => triggerAutofillFromWidget(false));
    overwriteBtn?.addEventListener("click", () => triggerAutofillFromWidget(true));

    pasteBtn?.addEventListener("click", () => {
      const drawer = document.getElementById("gen2k-paste-drawer");
      if (drawer) {
        drawer.style.display = drawer.style.display === "none" ? "block" : "none";
      }
    });

    document.getElementById("gen2k-paste-close")?.addEventListener("click", () => {
      const drawer = document.getElementById("gen2k-paste-drawer");
      if (drawer) drawer.style.display = "none";
    });
    document.getElementById("gen2k-cancel-paste-btn")?.addEventListener("click", () => {
      const drawer = document.getElementById("gen2k-paste-drawer");
      if (drawer) drawer.style.display = "none";
    });

    const pasteTextarea = document.getElementById("gen2k-paste-textarea");
    const pasteFeedback = document.getElementById("gen2k-paste-feedback");
    pasteTextarea?.addEventListener("input", () => {
      const text = pasteTextarea.value.trim();
      if (!text) {
        if (pasteFeedback) pasteFeedback.innerHTML = "";
        return;
      }
      const val = validateTransferPayload(text);
      if (pasteFeedback) {
        pasteFeedback.innerHTML = val.valid
          ? `<span class="gen2k-feedback-ok">✓ Valid JSON (${val.fieldsCount}/19 fields detected)</span>`
          : `<span class="gen2k-feedback-err">⚠️ ${escapeHtml(val.errors.join(", "))}</span>`;
      }
    });

    document.getElementById("gen2k-apply-paste-btn")?.addEventListener("click", () => {
      const rawText = (pasteTextarea?.value || "").trim();
      const drawer = document.getElementById("gen2k-paste-drawer");
      if (!rawText) {
        if (pasteFeedback) {
          pasteFeedback.innerHTML = `<span class="gen2k-feedback-err">⚠️ Paste invoice JSON first.</span>`;
        }
        return;
      }
      const val = validateTransferPayload(rawText);
      if (!val.valid) {
        setTransferStatus("TRANSFER_FAILED", val.errors.join(", "));
        if (pasteFeedback) {
          pasteFeedback.innerHTML = `<span class="gen2k-feedback-err">❌ ${escapeHtml(val.errors.join(", "))}</span>`;
        }
        return;
      }
      applyValidatedPayload(val.sanitized, "Manual JSON Fallback");
      if (drawer) drawer.style.display = "none";
    });

    diagToggle?.addEventListener("click", () => {
      const diagBody = document.getElementById("gen2k-diag-body");
      const arrow = document.getElementById("gen2k-diag-arrow");
      if (!diagBody || !arrow) return;
      if (diagBody.style.display === "none") {
        diagBody.style.display = "block";
        arrow.innerText = "▲";
        refreshDiagnosticsDisplay();
      } else {
        diagBody.style.display = "none";
        arrow.innerText = "▼";
      }
    });

    copyDiagBtn?.addEventListener("click", () => {
      const report = generateDiagnosticReport();
      navigator.clipboard.writeText(JSON.stringify(report, null, 2)).catch(() => {});
      copyDiagBtn.textContent = "✓ Report Copied";
      setTimeout(() => {
        copyDiagBtn.textContent = "📋 Copy Diagnostic Report";
      }, 2000);
    });
  }

  function renderPageNotice(stateObj) {
    const banner = document.getElementById("gen2k-page-banner");
    const autofillBtn = document.getElementById("gen2k-autofill-btn");
    const statusDot = document.getElementById("gen2k-status-dot");
    if (!banner) return;

    const diagState = document.getElementById("gen2k-diag-state");
    const diagUrl = document.getElementById("gen2k-diag-url");
    const diagFields = document.getElementById("gen2k-diag-fields");
    if (diagState) diagState.innerText = stateObj.state;
    if (diagUrl) diagUrl.innerText = stateObj.pathname || window.location.pathname;

    const foundInputs = document.querySelectorAll(
      "input[id*='DocNo' i], input[id*='Gstin' i], input[id*='ProductName' i], select[id*='DocType' i], input[type='text'], select"
    ).length;
    if (diagFields) diagFields.innerText = `${foundInputs} controls visible`;

    if (
      stateObj.state === "PORTAL_LOGIN_PAGE" ||
      stateObj.state === "AUTH_FAILED" ||
      stateObj.state === "CAPTCHA_FAILED" ||
      stateObj.state === "USER_BLOCKED" ||
      stateObj.state === "OTP_REQUIRED" ||
      stateObj.state === "SESSION_EXPIRED"
    ) {
      if (autofillBtn) autofillBtn.disabled = true;
      if (statusDot) statusDot.className = "gen2k-status-dot gen2k-status-warning";

      const isOtp = stateObj.state === "OTP_REQUIRED";
      const errorHtml = stateObj.loginError
        ? `<div class="gen2k-login-error-alert">
             <strong>⚠️ Portal Response:</strong>
             <p>${escapeHtml(stateObj.loginError)}</p>
             <small>Review your credentials and enter the new CAPTCHA manually.</small>
           </div>`
        : "";

      banner.innerHTML = `
        <div class="gen2k-notice gen2k-notice-warning">
          <div class="gen2k-notice-header">
            <strong>🔒 ${isOtp ? "Waiting for User Login — Enter OTP" : "Waiting for User Login"}</strong>
          </div>
          <p class="gen2k-notice-desc">
            Complete username, password, CAPTCHA${isOtp ? ", and Government OTP" : ""} manually on the official portal.
          </p>
          <div class="gen2k-security-pill">
            🛡️ Security Policy: Credentials, CAPTCHA, and OTP are NEVER bypassed or auto-stored.
          </div>
          ${errorHtml}
        </div>
      `;
      return;
    }

    if (stateObj.state === "AUTHENTICATED") {
      if (autofillBtn) autofillBtn.disabled = true;
      if (statusDot) statusDot.className = "gen2k-status-dot gen2k-status-info";

      banner.innerHTML = `
        <div class="gen2k-notice gen2k-notice-info">
          <div class="gen2k-notice-header">
            <strong>✅ Portal Connected</strong>
          </div>
          <p class="gen2k-notice-desc">
            Authenticated session active. Open <strong>e-Waybill &rarr; Generate New</strong> to enable Auto-Fill Invoice Details.
          </p>
        </div>
      `;
      return;
    }

    if (stateObj.state === "EWAY_BILL_FORM_READY" || stateObj.isGenerationForm) {
      if (statusDot) statusDot.className = "gen2k-status-dot gen2k-status-ready";
      if (autofillBtn) autofillBtn.disabled = !currentBillData;

      banner.innerHTML = `
        <div class="gen2k-notice gen2k-notice-success">
          <div class="gen2k-notice-header">
            <strong>⚡ Portal Connected — Form Ready</strong>
          </div>
          <p class="gen2k-notice-desc">
            ${
              currentBillData
                ? "Click <strong>Auto-Fill Invoice Details</strong> below (or in billing.patchopt.com) to populate verified fields."
                : "<strong>Select Invoice in Billing Application</strong> to enable Auto-Fill."
            }
          </p>
        </div>
      `;
      return;
    }

    if (stateObj.state === "CONFIRMATION_PAGE") {
      if (autofillBtn) autofillBtn.disabled = true;
      if (statusDot) statusDot.className = "gen2k-status-dot gen2k-status-ready";
      banner.innerHTML = `
        <div class="gen2k-notice gen2k-notice-success">
          <div class="gen2k-notice-header">
            <strong>🎉 Official E-Way Bill Generated</strong>
          </div>
          <p class="gen2k-notice-desc">
            EBN: <strong>${escapeHtml(stateObj.ebn || "Detected")}</strong> synced back to billing application.
          </p>
        </div>
      `;
      return;
    }

    if (autofillBtn) autofillBtn.disabled = true;
    if (statusDot) statusDot.className = "gen2k-status-dot";
    banner.innerHTML = `
      <div class="gen2k-notice gen2k-notice-muted">
        <div class="gen2k-notice-header">
          <strong>ℹ️ Portal Assistant Standby</strong>
        </div>
        <p class="gen2k-notice-desc">
          Current page: <code style="font-size: 11px;">${escapeHtml(stateObj.pathname)}</code>
        </p>
        <p class="gen2k-notice-footer">
          Open <strong>e-Waybill &rarr; Generate New</strong> once logged in.
        </p>
      </div>
    `;
  }

  function loadActiveBill() {
    if (isExtensionContextValid() && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(["activeEwayBill", "timestamp"], (res) => {
        if (chrome.runtime.lastError) return;
        if (res && res.activeEwayBill && res.activeEwayBill.docNo) {
          applyValidatedPayload(res.activeEwayBill, "Synced Invoice", { skipStorageWrite: true });
          updatePageState();
          const panel = document.getElementById("gen2k-main-panel");
          if (panel && res.timestamp && Date.now() - res.timestamp < 30 * 60 * 1000) {
            panel.classList.add("gen2k-panel-open");
          }
        } else {
          renderNoInvoiceState();
        }
      });
    }

    sendRuntimeSafe({ type: "REQUEST_ACTIVE_INVOICE" }, (response) => {
      if (response && response.success && response.payload && response.payload.docNo) {
        applyValidatedPayload(response.payload, "Background Sync", { skipStorageWrite: true });
        updatePageState();
      }
    });
  }

  function updateInfoCard(bill) {
    const card = document.getElementById("gen2k-info-card");
    if (!card) return;

    const docNo = bill.docNo || "N/A";
    const date = bill.docDate || "N/A";
    const buyer = bill.toTrdName || bill.toGstin || "Customer";
    const total = bill.totInvValue ? `₹${Number(bill.totInvValue).toFixed(2)}` : "N/A";
    const itemsCount = Array.isArray(bill.itemList) ? bill.itemList.length : 0;
    const vehicle = bill.vehicleNo || "N/A";

    card.innerHTML = `
      <div class="gen2k-bill-summary">
        <div class="gen2k-bill-row">
          <span class="gen2k-label">Invoice No:</span>
          <strong>${escapeHtml(docNo)}</strong>
        </div>
        <div class="gen2k-bill-row">
          <span class="gen2k-label">Date:</span>
          <span>${escapeHtml(formatDateDisplay(date))}</span>
        </div>
        <div class="gen2k-bill-row">
          <span class="gen2k-label">Buyer:</span>
          <span class="gen2k-truncate" title="${escapeHtml(buyer)}">${escapeHtml(buyer)}</span>
        </div>
        <div class="gen2k-bill-row">
          <span class="gen2k-label">Total Value:</span>
          <strong style="color: #10b981;">${escapeHtml(total)}</strong>
        </div>
        <div class="gen2k-bill-row">
          <span class="gen2k-label">Vehicle No:</span>
          <span>${escapeHtml(vehicle)}</span>
        </div>
        <div class="gen2k-bill-row">
          <span class="gen2k-label">Line Items:</span>
          <span>${itemsCount} item(s)</span>
        </div>
      </div>
    `;
  }

  // ==========================================
  // 6. MULTI-STRATEGY PORTAL DOM FINDERS & 19-FIELD MAPPING
  // ==========================================

  function normalizeLabelText(str) {
    return String(str || "")
      .replace(/[*:\r\n\t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function textMatchesLabel(text, keywords, excludeKeywords = []) {
    if (!text) return false;
    if (excludeKeywords.some((ex) => text.includes(ex.toLowerCase()))) return false;
    return keywords.some((kw) => {
      const k = kw.toLowerCase();
      return text === k || text.includes(k);
    });
  }

  function findSectionContainer(sectionKeywords) {
    if (!sectionKeywords || !sectionKeywords.length) return null;
    const headers = document.querySelectorAll("div, th, td, span, h2, h3, h4, b, strong, legend");
    for (const h of headers) {
      if (h.closest("#gen2k-assistant-root")) continue;
      if (h.children.length > 3) continue;
      const txt = normalizeLabelText(h.textContent);
      if (!txt || txt.length > 45) continue;
      if (sectionKeywords.some((kw) => txt === kw || txt.startsWith(kw))) {
        const box =
          h.closest("fieldset, .panel, .card, table") ||
          h.parentElement?.parentElement;
        if (box && box.querySelectorAll("input, select").length > 0) {
          return box;
        }
      }
    }
    return null;
  }

  // Horizontal Table Column Matcher (e.g. <thead><th>Quantity</th><th>Unit</th>...</thead> + <tbody><td><input></td>...)
  function findControlInTableByHeader(headerKeywords, tagNames = ["INPUT", "SELECT"], rowIndex = 0, sectionKeywords = null, excludeKeywords = []) {
    if (!headerKeywords || !headerKeywords.length) return null;
    const scopes = [];
    const sec = findSectionContainer(sectionKeywords);
    if (sec) scopes.push(sec);
    scopes.push(document);

    const tagFilter = tagNames.map((t) => t.toLowerCase()).join(",");

    for (const scope of scopes) {
      const tables = scope.tagName === "TABLE" ? [scope] : Array.from(scope.querySelectorAll("table"));
      for (const table of tables) {
        if (table.closest("#gen2k-assistant-root")) continue;
        const rows = Array.from(table.rows || table.querySelectorAll("tr"));
        if (rows.length < 2) continue;

        let matchedHeaderRowIdx = -1;
        let targetColPos = -1;

        for (let r = 0; r < rows.length - 1; r++) {
          const row = rows[r];
          const cells = Array.from(row.cells || row.querySelectorAll("th, td"));
          if (cells.length === 0) continue;

          // Header rows primarily hold labels rather than interactive inputs
          const inputCount = row.querySelectorAll("input:not([type='hidden']), select").length;
          if (inputCount > 1 && !row.querySelector("th")) continue;

          // First pass: exact header match; second pass: includes match
          for (let pass = 0; pass < 2; pass++) {
            let colPos = 0;
            for (const cell of cells) {
              const span = Number(cell.colSpan || 1);
              const cellText = normalizeLabelText(cell.innerText || cell.textContent);
              if (cellText && cellText.length <= 60) {
                const excluded = excludeKeywords.some((ex) => cellText.includes(ex.toLowerCase()));
                if (!excluded) {
                  const hit = headerKeywords.some((kw) => {
                    const k = kw.toLowerCase();
                    return pass === 0 ? cellText === k || cellText.replace(/\s*\([^)]*\)/g, "").trim() === k : cellText.includes(k);
                  });
                  if (hit) {
                    matchedHeaderRowIdx = r;
                    targetColPos = colPos;
                    break;
                  }
                }
              }
              colPos += span;
            }
            if (matchedHeaderRowIdx !== -1) break;
          }
          if (matchedHeaderRowIdx !== -1) break;
        }

        if (matchedHeaderRowIdx === -1 || targetColPos === -1) continue;

        // Collect subsequent data rows that contain form controls
        const dataRows = [];
        for (let r = matchedHeaderRowIdx + 1; r < rows.length; r++) {
          const ctrlCount = rows[r].querySelectorAll("input:not([type='hidden']), select").length;
          if (ctrlCount > 0) dataRows.push(rows[r]);
        }

        const targetRow = dataRows[rowIndex];
        if (!targetRow) continue;

        const dataCells = Array.from(targetRow.cells || targetRow.querySelectorAll("td, th"));
        let curCol = 0;
        for (const cell of dataCells) {
          const span = Number(cell.colSpan || 1);
          if (targetColPos >= curCol && targetColPos < curCol + span) {
            const ctrls = Array.from(cell.querySelectorAll(tagFilter)).filter(
              (c) => c.type !== "hidden" && !c.closest("#gen2k-assistant-root")
            );
            const visibleCtrl = ctrls.find((c) => isElementVisible(c)) || ctrls[0];
            if (visibleCtrl) return visibleCtrl;
          }
          curCol += span;
        }
      }
    }
    return null;
  }

  function matchesTagNames(el, tagNames) {
    if (!el) return false;
    if (tagNames.includes(el.tagName)) return true;
    const role = el.getAttribute?.("role");
    return Boolean(role && tagNames.includes(`[role='${role}']`));
  }

  function findControlByLabel(labelKeywords, tagNames = ["INPUT", "SELECT"], sectionKeywords = null, excludeKeywords = [], rowIndex = 0, allowDocFallback = true) {
    if (!labelKeywords || !labelKeywords.length) return null;
    const tagQuery = tagNames.map((t) => t.toLowerCase()).join(",");

    // Strategy 2A: Table column header -> data cell at same visual column index
    const tableCtrl = findControlInTableByHeader(labelKeywords, tagNames, rowIndex, sectionKeywords, excludeKeywords);
    if (tableCtrl) return tableCtrl;

    const scopes = [];
    const sec = findSectionContainer(sectionKeywords);
    if (sec) scopes.push(sec);
    if (allowDocFallback || !sec) scopes.push(document);

    for (const scope of scopes) {
      // Strategy 2B: Placeholder / aria-label / title match
      const directCtrls = Array.from(scope.querySelectorAll(tagQuery)).filter(
        (c) => c.type !== "hidden" && !c.closest("#gen2k-assistant-root")
      );
      for (const c of directCtrls) {
        const attrText = normalizeLabelText(
          [c.getAttribute("placeholder"), c.getAttribute("aria-label"), c.getAttribute("title")].filter(Boolean).join(" ")
        );
        if (attrText && textMatchesLabel(attrText, labelKeywords, excludeKeywords)) {
          return c;
        }
      }

      // Strategy 2C: Label / Span / Div / Td adjacency & Bootstrap grid column wrappers
      const candidates = Array.from(scope.querySelectorAll("label, td, th, span, div, p, b, strong"));
      for (let pass = 0; pass < 2; pass++) {
        for (const node of candidates) {
          if (node.closest("#gen2k-assistant-root")) continue;
          const ownText = normalizeLabelText(
            Array.from(node.childNodes)
              .filter((n) => n.nodeType === Node.TEXT_NODE || (n.nodeType === Node.ELEMENT_NODE && n.tagName !== "INPUT" && n.tagName !== "SELECT"))
              .map((n) => n.textContent || "")
              .join(" ")
          );

          if (!ownText || ownText.length > 50) continue;
          if (excludeKeywords.some((ex) => ownText.includes(ex.toLowerCase()))) continue;

          const cleanNoParens = ownText.replace(/\s*\([^)]*\)/g, "").trim();
          const hit = labelKeywords.some((kw) => {
            const k = kw.toLowerCase();
            return pass === 0 ? ownText === k || cleanNoParens === k : ownText.includes(k);
          });
          if (!hit) continue;

          if (node.tagName === "LABEL" && node.getAttribute("for")) {
            const target = document.getElementById(node.getAttribute("for"));
            if (target && matchesTagNames(target, tagNames) && target.type !== "hidden") return target;
          }

          if (node.tagName === "TD" || node.tagName === "TH") {
            let next = node.nextElementSibling;
            let hops = 0;
            while (next && hops < 2) {
              const ctrl = next.querySelector(tagQuery);
              if (ctrl && ctrl.type !== "hidden" && !ctrl.closest("#gen2k-assistant-root")) {
                return ctrl;
              }
              next = next.nextElementSibling;
              hops++;
            }
          }

          const nextSib = node.nextElementSibling;
          if (nextSib && !nextSib.closest("#gen2k-assistant-root")) {
            if (matchesTagNames(nextSib, tagNames) && nextSib.type !== "hidden") {
              return nextSib;
            }
            const nested = nextSib.querySelector(tagQuery);
            if (nested && nested.type !== "hidden") {
              return nested;
            }
          }

          let parent = node.parentElement;
          for (let depth = 0; depth < 3 && parent && parent !== scope && parent !== document.body; depth++) {
            const ctrls = Array.from(parent.querySelectorAll(tagQuery)).filter(
              (c) => c.type !== "hidden" && !c.closest("#gen2k-assistant-root")
            );
            if (ctrls.length === 1) {
              return ctrls[0];
            }
            if (ctrls.length > 1) break;
            parent = parent.parentElement;
          }
        }
      }
    }
    return null;
  }

  function isExcludedSelectorEl(el, excludeKeywords = []) {
    if (!el || el.type === "hidden" || el.closest("#gen2k-assistant-root")) return true;
    if (excludeKeywords && excludeKeywords.length > 0) {
      const sig = `${el.id || ""} ${el.name || ""} ${el.getAttribute("placeholder") || ""}`.toLowerCase();
      if (excludeKeywords.some((ex) => sig.includes(ex.toLowerCase()))) return true;
    }
    return false;
  }

  function findControl(selectors, labelFallback = null, tagNames = ["INPUT", "SELECT"], sectionKeywords = null, extraMeta = {}) {
    const exclude = extraMeta.exclude || [];
    for (const sel of selectors) {
      const matches = Array.from(document.querySelectorAll(sel));
      for (const el of matches) {
        if (!isExcludedSelectorEl(el, exclude)) {
          return { el, selector: sel };
        }
      }
    }
    if (labelFallback) {
      const genericShared = ["name", "gstin", "address", "place", "pincode", "state"].includes(
        String(labelFallback[0] || "").toLowerCase()
      );
      const byLabel = findControlByLabel(
        labelFallback,
        tagNames,
        sectionKeywords,
        exclude,
        extraMeta.rowIndex || 0,
        !genericShared
      );
      if (byLabel) {
        return { el: byLabel, selector: `label(${labelFallback[0]})` };
      }
    }
    return { el: null, selector: selectors[0] };
  }

  async function waitForControl(selectors, labelFallback, tagNames, sectionKeywords, timeoutMs = 1000, extraMeta = {}) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const found = findControl(selectors, labelFallback, tagNames, sectionKeywords, extraMeta);
      if (found.el && isElementVisible(found.el) && !found.el.disabled) {
        return found;
      }
      await waitMs(120);
    }
    return findControl(selectors, labelFallback, tagNames, sectionKeywords, extraMeta);
  }

  function dispatchFieldEvents(el) {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function valuesEquivalent(actualStr, expectedStr, numeric = false) {
    const a = String(actualStr ?? "").trim();
    const e = String(expectedStr ?? "").trim();
    if (!a && !e) return true;
    if (!a) return false;
    if (a.toLowerCase() === e.toLowerCase()) return true;
    if (numeric) {
      const na = parseFloat(a.replace(/,/g, ""));
      const ne = parseFloat(e.replace(/,/g, ""));
      if (!isNaN(na) && !isNaN(ne)) {
        return Math.abs(na - ne) <= 1.0;
      }
    }
    return false;
  }

  function setInputControlled(selectors, val, options = {}, meta = {}) {
    if (val === undefined || val === null || String(val).trim() === "") {
      return { status: "MISSING_IN_SOURCE", reason: "Missing in Invoice", value: null, selector: selectors[0] };
    }

    const found = findControl(selectors, meta.labels, ["INPUT", "TEXTAREA"], meta.section, {
      exclude: meta.exclude || [],
      rowIndex: meta.rowIndex || 0
    });
    const el = found.el;
    if (!el) {
      return { status: "DOM_NOT_FOUND", reason: "Field not found in portal DOM", value: null, expected: String(val), selector: found.selector };
    }

    const expectedStr = String(val).trim();
    const existingVal = String(el.value || "").trim();

    // Respect portal-locked / readonly fields (e.g., Bill From GSTIN or auto-calculated tax totals)
    if (el.disabled || el.readOnly) {
      if (meta.verifyReadonlyValue) {
        if (existingVal && valuesEquivalent(existingVal, expectedStr, meta.numeric)) {
          return {
            status: "VERIFIED",
            reason: "Auto-calculated & verified in DOM",
            value: existingVal,
            expected: expectedStr,
            selector: found.selector
          };
        }
        return {
          status: existingVal ? "MISMATCH" : "PORTAL_READONLY",
          reason: existingVal
            ? `Portal computed "${existingVal}" vs Invoice "${expectedStr}"`
            : "Portal readonly field is empty (check item taxable value/rate)",
          value: existingVal,
          expected: expectedStr,
          selector: found.selector
        };
      }

      if (meta.allowPortalPrefilled) {
        if (existingVal) {
          return {
            status: "VERIFIED",
            reason: "Pre-filled & locked by official portal",
            value: existingVal,
            expected: expectedStr,
            selector: found.selector
          };
        }
        return {
          status: "PORTAL_READONLY",
          reason: "Field is disabled/readonly on portal",
          value: existingVal,
          expected: expectedStr,
          selector: found.selector
        };
      }
    }

    // Do not overwrite user-entered edits without explicit confirmation
    if (!options.forceOverwrite && el.dataset.patchoptUserModified === "true") {
      return {
        status: "SKIPPED_USER_MODIFIED",
        reason: "Preserved user-edited value (confirm overwrite to replace)",
        value: existingVal,
        expected: expectedStr,
        selector: found.selector
      };
    }

    el.value = expectedStr;
    el.dataset.patchoptAutofilled = "true";
    dispatchFieldEvents(el);
    el.classList.add("gen2k-field-filled");

    const actualVal = String(el.value || "").trim();
    const matched = valuesEquivalent(actualVal, expectedStr, Boolean(meta.numeric));

    return {
      status: matched ? "VERIFIED" : "MISMATCH",
      reason: matched ? "Verified in DOM" : `Portal holds "${actualVal}" instead of "${expectedStr}"`,
      value: actualVal,
      expected: expectedStr,
      selector: found.selector,
      _el: el
    };
  }

  function setSelectControlled(selectors, val, options = {}, meta = {}) {
    if (val === undefined || val === null || String(val).trim() === "") {
      return { status: "MISSING_IN_SOURCE", reason: "Missing in Invoice", value: null, selector: selectors[0] };
    }

    const found = findControl(selectors, meta.labels, ["SELECT"], meta.section, {
      exclude: meta.exclude || [],
      rowIndex: meta.rowIndex || 0
    });
    const select = found.el;
    if (!select) {
      return { status: "DOM_NOT_FOUND", reason: "Dropdown not found in portal DOM", value: null, expected: String(val), selector: found.selector };
    }

    if (select.disabled) {
      const currentTxt = select.options[select.selectedIndex]?.text || select.value;
      if (meta.allowPortalPrefilled && currentTxt) {
        return {
          status: "VERIFIED",
          reason: "Pre-selected & locked by official portal",
          value: currentTxt,
          expected: String(val),
          selector: found.selector
        };
      }
      return { status: "PORTAL_READONLY", reason: "Dropdown disabled by portal", value: currentTxt, selector: found.selector };
    }

    if (!options.forceOverwrite && select.dataset.patchoptUserModified === "true") {
      return {
        status: "SKIPPED_USER_MODIFIED",
        reason: "Preserved user-edited dropdown selection",
        value: select.options[select.selectedIndex]?.text || select.value,
        selector: found.selector
      };
    }

    const candidateTerms = Array.isArray(meta.aliases) && meta.aliases.length > 0
      ? meta.aliases.map((a) => String(a).toLowerCase().trim())
      : [String(val).toLowerCase().trim()];

    let matchedIdx = -1;
    // Pass 1: exact value or exact text match across all aliases
    for (const term of candidateTerms) {
      for (let i = 0; i < select.options.length; i++) {
        const optVal = select.options[i].value.toLowerCase().trim();
        const optTxt = select.options[i].text.toLowerCase().trim();
        if (optVal === term || optTxt === term) {
          matchedIdx = i;
          break;
        }
      }
      if (matchedIdx !== -1) break;
    }

    // Pass 2: prefix match (e.g. "kgs-kilograms" starts with "kgs")
    if (matchedIdx === -1) {
      for (const term of candidateTerms) {
        for (let i = 0; i < select.options.length; i++) {
          const optVal = select.options[i].value.toLowerCase().trim();
          const optTxt = select.options[i].text.toLowerCase().trim();
          if (optVal.startsWith(term) || optTxt.startsWith(term)) {
            matchedIdx = i;
            break;
          }
        }
        if (matchedIdx !== -1) break;
      }
    }

    // Pass 3: substring match (safe for terms >= 2 chars)
    if (matchedIdx === -1) {
      for (const term of candidateTerms) {
        if (term.length < 2) continue;
        for (let i = 0; i < select.options.length; i++) {
          const optVal = select.options[i].value.toLowerCase().trim();
          const optTxt = select.options[i].text.toLowerCase().trim();
          if (optTxt.includes(term) || optVal.includes(term)) {
            matchedIdx = i;
            break;
          }
        }
        if (matchedIdx !== -1) break;
      }
    }

    if (matchedIdx !== -1) {
      select.selectedIndex = matchedIdx;
      select.value = select.options[matchedIdx].value;
      select.dataset.patchoptAutofilled = "true";
      dispatchFieldEvents(select);
      select.classList.add("gen2k-field-filled");

      // Read back selected index & option text/value to verify selection stuck
      const actualIdx = select.selectedIndex;
      const actualOpt = select.options[actualIdx];
      const verified = actualIdx === matchedIdx && Boolean(actualOpt);
      return {
        status: verified ? "VERIFIED" : "MISMATCH",
        reason: verified ? "Option selected & verified" : `Dropdown reverted to "${actualOpt?.text || ""}"`,
        value: actualOpt ? actualOpt.text : select.value,
        expected: String(val),
        selector: found.selector
      };
    }

    return {
      status: "MISMATCH",
      reason: `Option "${val}" not found in dropdown`,
      value: select.options[select.selectedIndex]?.text || select.value,
      expected: String(val),
      selector: found.selector
    };
  }

  function setRadioByValue(namePattern, value) {
    if (value === undefined || value === null || String(value).trim() === "") {
      return { status: "MISSING_IN_SOURCE", reason: "Missing in Invoice", value: null };
    }
    const valStr = String(value).trim();
    const radios = document.querySelectorAll(`input[type="radio"][name*="${namePattern}" i], input[type="radio"][id*="${namePattern}" i]`);
    if (!radios || radios.length === 0) {
      return { status: "DOM_NOT_FOUND", reason: "Radio group not found in DOM", selector: `rbl(${namePattern})` };
    }
    for (const r of radios) {
      if (r.value === valStr || r.id.endsWith(`_${valStr}`)) {
        if (!r.checked) {
          r.checked = true;
          r.dispatchEvent(new Event("change", { bubbles: true }));
          r.dispatchEvent(new Event("click", { bubbles: true }));
        }
        return {
          status: r.checked ? "VERIFIED" : "MISMATCH",
          reason: r.checked ? "Radio verified" : "Failed to select radio",
          value: r.value,
          selector: r.id || r.name
        };
      }
    }
    return { status: "MISMATCH", reason: `Radio value "${valStr}" not found`, value: null };
  }

  function getPrimaryUnitUqc(unitRaw) {
    const u = String(unitRaw || "KG").toUpperCase().trim();
    const uqcMap = {
      KG: "KGS",
      KGS: "KGS",
      KILOGRAM: "KGS",
      KILOGRAMS: "KGS",
      TON: "MTS",
      TONS: "MTS",
      TONNE: "MTS",
      TONNES: "MTS",
      MT: "MTS",
      MTS: "MTS",
      NOS: "NOS",
      NO: "NOS",
      NUMBER: "NOS",
      NUMBERS: "NOS",
      PCS: "PCS",
      PC: "PCS",
      PIECE: "PCS",
      PIECES: "PCS",
      QTL: "QTL",
      QUINTAL: "QTL",
      BOX: "BOX",
      BOXES: "BOX",
      BAG: "BAG",
      BAGS: "BAG",
      LTR: "LTR",
      LTRS: "LTR",
      LITER: "LTR",
      LITRE: "LTR",
      MTR: "MTR",
      MTRS: "MTR",
      METER: "MTR",
      SET: "SET",
      SETS: "SET"
    };
    return uqcMap[u] || u;
  }

  function expandUnitAliases(unitRaw) {
    const u = String(unitRaw || "KG").toUpperCase().trim();
    const primary = getPrimaryUnitUqc(u);
    const map = {
      KGS: ["kgs", "kg", "kgs-kilograms", "kilograms", "kilogram"],
      MTS: ["mts", "ton", "tons", "tonnes", "mt", "metric ton", "mts-metric ton"],
      NOS: ["nos", "numbers", "nos-numbers", "no", "units"],
      PCS: ["pcs", "pieces", "pcs-pieces", "pc", "nos", "numbers"],
      QTL: ["qtl", "quintal", "qtl-quintal"],
      BOX: ["box", "boxes", "box-box"],
      BAG: ["bag", "bags", "bag-bags"],
      LTR: ["ltr", "ltrs", "litres", "liters", "litre", "liter"],
      MTR: ["mtr", "mtrs", "meters", "metres", "meter"],
      SET: ["set", "sets"]
    };
    return map[primary] || Array.from(new Set([primary.toLowerCase(), u.toLowerCase()]));
  }

  function describeItemRowDiagnostics(anchorQtyEl) {
    const row = anchorQtyEl?.closest?.("tr") || findSectionContainer(["item details"]) || document;
    const ctrls = Array.from(row.querySelectorAll("input, select, [role='combobox'], button.dropdown-toggle"))
      .filter((c) => c.type !== "hidden" && !c.closest("#gen2k-assistant-root"))
      .slice(0, 12)
      .map((c) => `${c.tagName.toLowerCase()}#${c.id || ""}[name=${c.name || ""}]`);
    return ctrls.length > 0 ? ctrls.join(", ") : "none visible";
  }

  function findUnitControlCandidate(rowIndex = 0, anchorQtyEl = null) {
    const unitSelectors = [
      "select[id*='gvItemDetails_ctl02_ddlQtyUnit' i]",
      "select[id*='ddlQtyUnit' i]",
      "select[id*='ddlUnit' i]",
      "select[id*='ddlUqc' i]",
      "select[id*='ddlUom' i]",
      "select[id*='QtyUnit' i]",
      "select[id*='unit' i]",
      "select[id*='uqc' i]",
      "select[id*='uom' i]",
      "select[name*='unit' i]",
      "select[name*='uqc' i]",
      "select[name*='uom' i]",
      "input[id*='txtQtyUnit' i]",
      "input[id*='txtUnit' i]",
      "input[id*='txtUqc' i]",
      "input[id*='txtUom' i]",
      "input[id*='QtyUnit' i]",
      "input[id*='unit' i]",
      "input[id*='uqc' i]",
      "input[name*='unit' i]",
      "input[name*='uqc' i]",
      "input[placeholder*='unit' i]",
      "input[placeholder*='uqc' i]",
      "[role='combobox'][id*='unit' i]",
      "[role='combobox'][aria-label*='unit' i]"
    ];
    const unitExclude = ["community", "taxable", "quantity", "qty_val", "opportunity", "security"];

    if (rowIndex > 0) {
      const idxStr = String(rowIndex + 2).padStart(2, "0");
      unitSelectors.unshift(
        `select[id*='gvItemDetails_ctl${idxStr}_ddlQtyUnit' i]`,
        `select[id*='ddlQtyUnit_${rowIndex}' i]`,
        `input[id*='txtUnit_${rowIndex}' i]`
      );
    }

    // 1. Direct selector or label / table-column match supporting BOTH <select> and <input>
    const foundDirect = findControl(
      unitSelectors,
      ["unit", "qty unit", "uqc", "uom", "unit of measurement"],
      ["SELECT", "INPUT", "[role='combobox']"],
      ["item details"],
      { exclude: unitExclude, rowIndex }
    );
    if (foundDirect.el) return foundDirect;

    // 2. Positional neighbor lookup in the verified Quantity row (Unit cell sits immediately after Quantity)
    if (anchorQtyEl) {
      const qtyTd = anchorQtyEl.closest?.("td") || (anchorQtyEl.parentElement?.tagName === "TD" ? anchorQtyEl.parentElement : null);
      if (qtyTd && qtyTd.nextElementSibling) {
        let probeCell = qtyTd.nextElementSibling;
        for (let hop = 0; hop < 2 && probeCell; hop++) {
          const neighbor = Array.from(
            probeCell.querySelectorAll("select, input, [role='combobox'], button.dropdown-toggle")
          ).find(
            (c) =>
              c.type !== "hidden" &&
              c.type !== "checkbox" &&
              c.type !== "radio" &&
              !c.closest("#gen2k-assistant-root") &&
              !/taxable|hsn|rate|amt/i.test(`${c.id || ""} ${c.name || ""} ${c.getAttribute("placeholder") || ""}`)
          );
          if (neighbor) {
            return { el: neighbor, selector: `row-neighbor(${anchorQtyEl.id || "qty"} + ${hop + 1})` };
          }
          probeCell = probeCell.nextElementSibling;
        }
      }
    }

    return { el: null, selector: unitSelectors[0] };
  }

  async function waitForUnitControl(rowIndex = 0, anchorQtyEl = null, timeoutMs = 1200) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const found = findUnitControlCandidate(rowIndex, anchorQtyEl);
      if (found.el && !found.el.disabled) {
        return found;
      }
      await waitMs(120);
    }
    return findUnitControlCandidate(rowIndex, anchorQtyEl);
  }

  function unitTextMatchesAliases(textVal, aliases) {
    const clean = String(textVal || "").toLowerCase().trim();
    if (!clean || clean === "select" || clean === "--select--" || clean === "-unit-" || clean === "unit") {
      return false;
    }
    return aliases.some((a) => clean === a || clean.startsWith(a) || (a.length >= 2 && clean.includes(a)));
  }

  async function setUnitControlled(rawUnit, options = {}, rowIndex = 0, anchorQtyEl = null) {
    const unitStr = String(rawUnit || "").trim();
    if (!unitStr) {
      return { status: "MISSING_IN_SOURCE", reason: "Unit missing in invoice item", value: null, selector: "unit" };
    }

    const found = await waitForUnitControl(rowIndex, anchorQtyEl, 1200);
    const el = found.el;
    if (!el) {
      const rowDiag = describeItemRowDiagnostics(anchorQtyEl);
      return {
        status: "DOM_NOT_FOUND",
        reason: `Unit control not found in portal DOM (Row controls: ${rowDiag})`,
        value: null,
        expected: unitStr,
        selector: found.selector
      };
    }

    const aliases = expandUnitAliases(unitStr);
    const primaryUqc = getPrimaryUnitUqc(unitStr);

    if (!options.forceOverwrite && el.dataset?.patchoptUserModified === "true") {
      return {
        status: "SKIPPED_USER_MODIFIED",
        reason: "Preserved user-edited Unit selection",
        value: el.value || el.textContent || "",
        expected: unitStr,
        selector: found.selector
      };
    }

    // Type A: Standard HTML <select>
    if (el.tagName === "SELECT") {
      if (el.disabled) {
        const curTxt = el.options[el.selectedIndex]?.text || el.value;
        return {
          status: "PORTAL_READONLY",
          reason: `Unit dropdown is disabled on portal (${curTxt || "empty"})`,
          value: curTxt,
          expected: unitStr,
          selector: found.selector
        };
      }

      // Wait briefly if options load asynchronously after HSN / row render
      const optStart = Date.now();
      while (el.options.length <= 1 && Date.now() - optStart < 600) {
        await waitMs(100);
      }

      let matchedIdx = -1;
      const isPlaceholder = (opt) => {
        const v = (opt.value || "").trim().toLowerCase();
        const t = (opt.text || "").trim().toLowerCase();
        return !v || v === "0" || v === "-1" || t.includes("select unit") || t === "--select--" || t === "-select-";
      };

      // Pass 1: Exact match
      for (const term of aliases) {
        for (let i = 0; i < el.options.length; i++) {
          if (isPlaceholder(el.options[i])) continue;
          const ov = el.options[i].value.toLowerCase().trim();
          const ot = el.options[i].text.toLowerCase().trim();
          if (ov === term || ot === term) {
            matchedIdx = i;
            break;
          }
        }
        if (matchedIdx !== -1) break;
      }

      // Pass 2: Prefix match
      if (matchedIdx === -1) {
        for (const term of aliases) {
          for (let i = 0; i < el.options.length; i++) {
            if (isPlaceholder(el.options[i])) continue;
            const ov = el.options[i].value.toLowerCase().trim();
            const ot = el.options[i].text.toLowerCase().trim();
            if (ov.startsWith(term) || ot.startsWith(term)) {
              matchedIdx = i;
              break;
            }
          }
          if (matchedIdx !== -1) break;
        }
      }

      // Pass 3: Substring match (>=2 chars)
      if (matchedIdx === -1) {
        for (const term of aliases) {
          if (term.length < 2) continue;
          for (let i = 0; i < el.options.length; i++) {
            if (isPlaceholder(el.options[i])) continue;
            const ov = el.options[i].value.toLowerCase().trim();
            const ot = el.options[i].text.toLowerCase().trim();
            if (ot.includes(term) || ov.includes(term)) {
              matchedIdx = i;
              break;
            }
          }
          if (matchedIdx !== -1) break;
        }
      }

      if (matchedIdx === -1) {
        const availableSample = Array.from(el.options)
          .slice(0, 6)
          .map((o) => o.value || o.text)
          .join(", ");
        return {
          status: "MISMATCH",
          reason: `No unit option matched "${unitStr}" (available: ${availableSample || "none"})`,
          value: el.options[el.selectedIndex]?.text || el.value,
          expected: unitStr,
          selector: found.selector
        };
      }

      el.selectedIndex = matchedIdx;
      el.value = el.options[matchedIdx].value;
      el.dataset.patchoptAutofilled = "true";
      dispatchFieldEvents(el);
      el.classList?.add("gen2k-field-filled");

      await waitMs(60);
      const readIdx = el.selectedIndex;
      const readOpt = el.options[readIdx];
      const readTxt = readOpt ? (readOpt.value || readOpt.text || "").trim() : el.value;
      const stuck =
        readIdx === matchedIdx &&
        (unitTextMatchesAliases(readOpt?.value, aliases) || unitTextMatchesAliases(readOpt?.text, aliases));

      return {
        status: stuck ? "VERIFIED" : "MISMATCH",
        reason: stuck
          ? `Unit "${readOpt?.text || readTxt}" verified in DOM`
          : `Portal reverted unit selection to "${readOpt?.text || readTxt || "empty"}"`,
        value: readOpt?.text || readTxt,
        expected: unitStr,
        selector: found.selector
      };
    }

    // Type B: Text / Datalist / Typeahead <input>
    if (el.tagName === "INPUT") {
      if (el.disabled || el.readOnly) {
        const curVal = String(el.value || "").trim();
        if (unitTextMatchesAliases(curVal, aliases)) {
          return {
            status: "VERIFIED",
            reason: "Unit pre-filled & verified on portal",
            value: curVal,
            expected: unitStr,
            selector: found.selector
          };
        }
        return {
          status: "PORTAL_READONLY",
          reason: `Unit input is readonly/disabled (${curVal || "empty"})`,
          value: curVal,
          expected: unitStr,
          selector: found.selector
        };
      }

      let targetVal = primaryUqc;
      const listId = el.getAttribute?.("list");
      const datalist = el.list || (listId ? document.getElementById(listId) : null);
      if (datalist && datalist.options) {
        for (const opt of Array.from(datalist.options)) {
          if (unitTextMatchesAliases(opt.value || opt.textContent, aliases)) {
            targetVal = (opt.value || opt.textContent).trim();
            break;
          }
        }
      }

      el.focus?.();
      el.value = targetVal;
      el.dataset.patchoptAutofilled = "true";
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));

      // Support jQuery UI / Bootstrap autocomplete popup if triggered dynamically
      await waitMs(160);
      const suggestionItems = Array.from(
        document.querySelectorAll("ul.ui-autocomplete li, .ui-menu-item, .typeahead li, [role='listbox'] [role='option'], .autocomplete-items div")
      ).filter((item) => isElementVisible(item) && !item.closest("#gen2k-assistant-root"));
      const matchingSuggestion = suggestionItems.find((item) =>
        unitTextMatchesAliases(item.innerText || item.textContent, aliases)
      );
      if (matchingSuggestion) {
        matchingSuggestion.click?.();
        await waitMs(80);
      }

      el.dispatchEvent(new Event("blur", { bubbles: true }));
      el.classList?.add("gen2k-field-filled");

      const readBack = String(el.value || "").trim();
      const verified = unitTextMatchesAliases(readBack, aliases);
      return {
        status: verified ? "VERIFIED" : "MISMATCH",
        reason: verified
          ? `Unit input "${readBack}" verified in DOM`
          : `Unit input reads "${readBack || "empty"}" instead of "${targetVal}"`,
        value: readBack,
        expected: unitStr,
        selector: found.selector
      };
    }

    // Type C: Custom ARIA combobox / button dropdown
    el.click?.();
    await waitMs(180);
    const customOptions = Array.from(
      document.querySelectorAll("[role='option'], .dropdown-menu li, .select2-results__option, ul.ui-autocomplete li")
    ).filter((opt) => !opt.closest("#gen2k-assistant-root"));
    const matchedOpt = customOptions.find((opt) =>
      unitTextMatchesAliases(opt.innerText || opt.textContent || opt.getAttribute?.("data-value"), aliases)
    );
    if (!matchedOpt) {
      return {
        status: "MISMATCH",
        reason: `Custom Unit dropdown opened (${customOptions.length} options) but none matched "${unitStr}"`,
        value: String(el.textContent || "").trim(),
        expected: unitStr,
        selector: found.selector
      };
    }

    matchedOpt.click?.();
    matchedOpt.dispatchEvent?.(new Event("change", { bubbles: true }));
    await waitMs(100);
    const readCustom = String(el.value || el.textContent || "").trim();
    const verifiedCustom = unitTextMatchesAliases(readCustom, aliases);
    return {
      status: verifiedCustom ? "VERIFIED" : "MISMATCH",
      reason: verifiedCustom
        ? `Custom Unit "${readCustom}" selected & verified`
        : `Custom dropdown reverted to "${readCustom || "empty"}"`,
      value: readCustom,
      expected: unitStr,
      selector: found.selector
    };
  }

  function expandDocTypeAliases(docTypeRaw) {
    const dt = String(docTypeRaw || "INV").toUpperCase().trim();
    const map = {
      INV: ["inv", "tax invoice"],
      BIL: ["bil", "bill of supply"],
      CHL: ["chl", "delivery challan"],
      OTH: ["oth", "others"]
    };
    return map[dt] || [dt.toLowerCase()];
  }

  function expandTransactionTypeAliases(ttRaw) {
    const tt = String(ttRaw ?? "1").trim();
    const map = {
      "1": ["1", "regular"],
      "2": ["2", "bill to - ship to", "bill to"],
      "3": ["3", "bill from - dispatch from", "dispatch from"],
      "4": ["4", "combination"]
    };
    return map[tt] || [tt.toLowerCase()];
  }

  // --- Main Verified Async 19-Field Auto-Fill ---
  async function performVerifiedAutoFill(bill, options = {}) {
    if (isAutoFilling) {
      console.warn("Auto-fill already in progress, ignoring duplicate trigger.");
      return lastAuditResults;
    }

    const currentState = detectPageState();
    const isForm =
      currentState.isGenerationForm ||
      currentState.state === "EWAY_BILL_FORM_READY" ||
      window.location.pathname.toLowerCase().includes("billgeneration");
    if (!isForm) {
      setTransferStatus("WAITING_FOR_DATA", "Open e-Waybill -> Generate New on official portal.");
      return null;
    }

    isAutoFilling = true;
    try {
      const progressBox = document.getElementById("gen2k-progress-box");
      if (progressBox) progressBox.style.display = "block";

      const formattedDate = formatDateDmy(bill.docDate);
      const firstItem = Array.isArray(bill.itemList) && bill.itemList[0] ? bill.itemList[0] : {};
      const items = Array.isArray(bill.itemList) ? bill.itemList : [];

      const auditLog = {
        timestamp: new Date().toISOString(),
        docNo: bill.docNo,
        verified19Count: 0,
        total19Count: 19,
        failedFields: [],
        userModifiedSkipped: 0,
        mapped19Fields: [],
        sections: {
          doc: { label: "Document & Transaction", verified: 0, total: 4, fields: [], missing: [] },
          supplier: { label: "Supplier (From)", verified: 0, total: 1, fields: [], missing: [] },
          recipient: { label: "Recipient (To)", verified: 0, total: 1, fields: [], missing: [] },
          items: { label: "Items, Taxable & Taxes", verified: 0, total: 9, fields: [], missing: [] },
          transport: { label: "Transport / Part-B", verified: 0, total: 4, fields: [], missing: [] }
        }
      };

      // Step A: Document & Transaction Type (including Field #3, #4, #5, #19)
      setRadioByValue("rblSupply", bill.supplyType || "O");
      setRadioByValue("rblSubSupply", bill.subSupplyType || "1");

      const f3DocType = setSelectControlled(
        ["#ctl00_MainContent_ddlDocType", "#ctl00_ContentPlaceHolder1_ddlDocType", "select[id*='ddlDocType' i]", "select[name*='DocType' i]"],
        bill.docType || "INV",
        options,
        { labels: ["document type", "doc type"], section: ["transaction details"], aliases: expandDocTypeAliases(bill.docType) }
      );
      const f19TransType = setSelectControlled(
        ["#ctl00_MainContent_ddlSubType", "#ctl00_MainContent_ddlTransType", "#ctl00_ContentPlaceHolder1_ddlTransType", "select[id*='TransType' i]", "select[name*='TransType' i]", "select[id*='TransactionType' i]"],
        String(bill.transactionType ?? "1"),
        options,
        { labels: ["transaction type"], section: ["transaction details"], aliases: expandTransactionTypeAliases(bill.transactionType) }
      );
      const f4DocNo = setInputControlled(
        ["#ctl00_MainContent_txtDocNo", "#ctl00_ContentPlaceHolder1_txtDocNo", "input[id*='txtDocNo' i]", "input[name*='DocNo' i]"],
        bill.docNo,
        options,
        { labels: ["document no", "doc no", "invoice no"], section: ["transaction details"] }
      );
      const f5DocDate = setInputControlled(
        ["#ctl00_MainContent_txtDocDate", "#ctl00_ContentPlaceHolder1_txtDocDate", "input[id*='txtDocDate' i]", "input[name*='DocDate' i]"],
        formattedDate,
        options,
        { labels: ["document date", "doc date"], section: ["transaction details"] }
      );

      recordSectionResults(auditLog.sections.doc, [
        { name: "3. Document Type", res: f3DocType, req: true, is19: true },
        { name: "4. Invoice Number", res: f4DocNo, req: true, is19: true },
        { name: "5. Invoice Date", res: f5DocDate, req: true, is19: true },
        { name: "19. Transaction Type", res: f19TransType, req: true, is19: true }
      ]);

      // Step B: Supplier (From) Details (Field #1 Supplier GSTIN)
      const f1FromGstin = setInputControlled(
        ["#ctl00_MainContent_txtFromGstin", "#ctl00_ContentPlaceHolder1_txtFromGstin", "input[id*='FromGstin' i]", "input[name*='FromGstin' i]"],
        bill.fromGstin,
        options,
        { labels: ["gstin"], section: ["bill from"], allowPortalPrefilled: true }
      );
      setInputControlled(
        ["#ctl00_MainContent_txtFromTrdName", "input[id*='FromTrdName' i]", "input[id*='FromName' i]"],
        bill.fromTrdName,
        options,
        { labels: ["name"], section: ["bill from"], allowPortalPrefilled: true }
      );
      setInputControlled(
        ["#ctl00_MainContent_txtFromAddr1", "input[id*='FromAddr1' i]"],
        bill.fromAddr1,
        options,
        { labels: ["address"], section: ["dispatch from"] }
      );
      setInputControlled(
        ["#ctl00_MainContent_txtFromPlace", "input[id*='FromPlace' i]"],
        bill.fromPlace,
        options,
        { labels: ["place"], section: ["dispatch from"] }
      );
      setInputControlled(
        ["#ctl00_MainContent_txtFromPincode", "input[id*='FromPincode' i]", "input[id*='FromPin' i]"],
        bill.fromPincode,
        options,
        { labels: ["pincode"], section: ["dispatch from"] }
      );

      recordSectionResults(auditLog.sections.supplier, [
        { name: "1. Supplier GSTIN", res: f1FromGstin, req: true, is19: true }
      ]);

      // Step C: Recipient GSTIN FIRST (Field #2) -> wait for portal GSTIN lookup/DOM update
      const f2ToGstin = setInputControlled(
        ["#ctl00_MainContent_txtToGstin", "#ctl00_ContentPlaceHolder1_txtToGstin", "input[id*='ToGstin' i]", "input[name*='ToGstin' i]"],
        bill.toGstin || "URP",
        options,
        { labels: ["gstin"], section: ["bill to"] }
      );

      if (f2ToGstin.status === "VERIFIED" && bill.toGstin && bill.toGstin !== "URP") {
        // NIC portal triggers async lookup on To GSTIN change/blur; let it settle before filling address fields
        await waitMs(450);
      }

      setInputControlled(
        ["#ctl00_MainContent_txtToTrdName", "input[id*='ToTrdName' i]", "input[id*='ToName' i]"],
        bill.toTrdName,
        options,
        { labels: ["name"], section: ["bill to"] }
      );
      setInputControlled(
        ["#ctl00_MainContent_txtToAddr1", "input[id*='ToAddr1' i]"],
        bill.toAddr1,
        options,
        { labels: ["address"], section: ["ship to"] }
      );
      setInputControlled(
        ["#ctl00_MainContent_txtToPlace", "input[id*='ToPlace' i]"],
        bill.toPlace,
        options,
        { labels: ["place"], section: ["ship to"] }
      );
      setInputControlled(
        ["#ctl00_MainContent_txtToPincode", "input[id*='ToPincode' i]", "input[id*='ToPin' i]"],
        bill.toPincode,
        options,
        { labels: ["pincode"], section: ["ship to"] }
      );
      setSelectControlled(
        ["#ctl00_MainContent_ddlToState", "select[id*='ddlToState' i]"],
        bill.toStateCode || "Tamil Nadu",
        options,
        { labels: ["state"], section: ["bill to"] }
      );

      recordSectionResults(auditLog.sections.recipient, [
        { name: "2. Recipient GSTIN", res: f2ToGstin, req: true, is19: true }
      ]);

      // Step D: Line Items & Tax Totals (Fields #6, #7, #8, #9, #10, #11, #12, #13, #14)
      const f7ProdName = setInputControlled(
        ["input[id*='gvItemDetails_ctl02_txtProductName' i]", "input[id*='txtProductName' i]", "input[name*='ProductName' i]", "input[placeholder*='Product Name' i]"],
        firstItem.productName,
        options,
        { labels: ["product name", "item name"], section: ["item details"], exclude: ["desc"] }
      );
      const f8Hsn = setInputControlled(
        ["input[id*='gvItemDetails_ctl02_txtHsnCode' i]", "input[id*='txtHsnCode' i]", "input[id*='txtHsn' i]", "input[name*='Hsn' i]", "input[placeholder*='HSN' i]"],
        firstItem.hsnCode !== undefined ? String(firstItem.hsnCode) : "",
        options,
        { labels: ["hsn", "hsn code"], section: ["item details"] }
      );
      const f9Qty = setInputControlled(
        [
          "input[id*='gvItemDetails_ctl02_txtQuantity' i]",
          "input[id*='txtQuantity' i]",
          "input[id*='txtQty' i]",
          "input[id*='txt_qty' i]",
          "input[id*='quantity' i]",
          "input[id*='qty' i]",
          "input[name*='quantity' i]",
          "input[name*='qty' i]",
          "input[placeholder*='Quantity' i]",
          "input[placeholder*='Qty' i]"
        ],
        firstItem.quantity !== undefined ? String(firstItem.quantity) : "",
        options,
        { labels: ["quantity", "qty"], section: ["item details"], exclude: ["unit", "uqc"], numeric: true }
      );
      const f10Unit = await setUnitControlled(firstItem.qtyUnit || "KG", options, 0, f9Qty._el || null);
      const f11ItemTaxable = setInputControlled(
        [
          "input[id*='gvItemDetails_ctl02_txtTaxableAmount' i]",
          "input[id*='txtTaxableAmount' i]",
          "input[id*='txtTaxableVal' i]",
          "input[id*='txtTaxable' i]",
          "input[id*='txtAssVal' i]",
          "input[id*='txtAssessable' i]",
          "input[id*='txtItemValue' i]",
          "input[id*='txtVal' i]",
          "input[name*='taxable' i]",
          "input[name*='assval' i]",
          "input[placeholder*='Taxable' i]"
        ],
        String(firstItem.taxableAmount ?? bill.totalValue ?? ""),
        options,
        {
          labels: ["value/taxable value", "taxable value", "taxable amount", "assessable value"],
          section: ["item details"],
          exclude: ["total", "tot", "valid", "inv", "cgst", "sgst", "igst"],
          numeric: true
        }
      );

      // Set Item-Level GST Rate Dropdowns (combined CGST+SGST Rate or separate CGST/SGST/IGST rates) so portal computes taxes
      const cgstRate = Number(firstItem.cgstRate ?? 0);
      const sgstRate = Number(firstItem.sgstRate ?? 0);
      const combinedRate = cgstRate + sgstRate;
      const igstRate = Number(firstItem.igstRate ?? 0);

      setSelectControlled(
        ["select[id*='CgstSgst' i]", "select[id*='ddlRate' i]", "select[name*='CgstSgst' i]"],
        String(combinedRate),
        options,
        {
          labels: ["cgst+sgst rate", "cgst+sgst", "cgst + sgst"],
          section: ["item details"],
          aliases: [String(combinedRate), `${cgstRate}+${sgstRate}`, `${combinedRate}%`]
        }
      );
      setSelectControlled(
        ["select[id*='ddlCgstRate' i]", "select[id*='CgstRate' i]", "select[name*='cgstrate' i]"],
        String(cgstRate),
        options,
        { labels: ["cgst rate"], section: ["item details"], exclude: ["sgst", "amount", "amt"] }
      );
      setSelectControlled(
        ["select[id*='ddlSgstRate' i]", "select[id*='SgstRate' i]", "select[name*='sgstrate' i]"],
        String(sgstRate),
        options,
        { labels: ["sgst rate"], section: ["item details"], exclude: ["cgst", "amount", "amt"] }
      );
      setSelectControlled(
        ["select[id*='ddlIgstRate' i]", "select[id*='IgstRate' i]", "select[name*='igstrate' i]"],
        String(igstRate),
        options,
        { labels: ["igst rate"], section: ["item details"], exclude: ["amount", "amt"] }
      );

      // Additional multi-item rows (index >= 1)
      for (let index = 1; index < items.length; index++) {
        const item = items[index];
        const idxStr = String(index + 2).padStart(2, "0");
        setInputControlled([`input[id*='gvItemDetails_ctl${idxStr}_txtProductName']`, `input[id*='txtProductName_${index}']`], item.productName, options, { rowIndex: index, labels: ["product name"], section: ["item details"] });
        setInputControlled([`input[id*='gvItemDetails_ctl${idxStr}_txtHsnCode']`, `input[id*='txtHsnCode_${index}']`], item.hsnCode, options, { rowIndex: index, labels: ["hsn"], section: ["item details"] });
        const rowQty = setInputControlled([`input[id*='gvItemDetails_ctl${idxStr}_txtQuantity']`, `input[id*='txtQuantity_${index}']`], item.quantity, options, { rowIndex: index, labels: ["quantity", "qty"], section: ["item details"], numeric: true });
        await setUnitControlled(item.qtyUnit || "KG", options, index, rowQty._el || null);
        setInputControlled([`input[id*='gvItemDetails_ctl${idxStr}_txtTaxableAmount']`, `input[id*='txtTaxableAmount_${index}']`], item.taxableAmount, options, { rowIndex: index, labels: ["value/taxable value", "taxable value"], section: ["item details"], numeric: true });
      }

      // Allow NIC portal client-side tax calculation to settle after item value & rates change
      await waitMs(300);

      // Verify/populate Summary Taxable Value, CGST, SGST, IGST & Total Invoice Value
      const f11SummaryTaxable = setInputControlled(
        ["#ctl00_MainContent_txtTotTaxableAmt", "#ctl00_ContentPlaceHolder1_txtTotTaxableAmt", "input[id*='TotTaxable' i]", "input[id*='TotalTaxable' i]", "input[id*='TotTaxVal' i]"],
        String(bill.totalValue ?? firstItem.taxableAmount ?? ""),
        options,
        { labels: ["total taxable amount", "total taxable value"], section: ["item details"], verifyReadonlyValue: true, numeric: true }
      );
      const f11Taxable = f11SummaryTaxable.status === "VERIFIED"
        ? f11SummaryTaxable
        : (f11SummaryTaxable.status === "DOM_NOT_FOUND" && f11ItemTaxable.status === "VERIFIED" ? f11ItemTaxable : f11SummaryTaxable.status !== "DOM_NOT_FOUND" ? f11SummaryTaxable : f11ItemTaxable);

      const f12Cgst = setInputControlled(
        ["#ctl00_MainContent_txtCGSTAmt", "#ctl00_ContentPlaceHolder1_txtCGSTAmt", "input[id*='CGSTAmt' i]", "input[id*='CgstVal' i]", "input[id*='CGSTAmount' i]", "input[id*='txtCGST' i]", "input[id*='cgst' i]", "input[name*='cgst' i]"],
        bill.cgstValue !== undefined && bill.cgstValue !== null ? String(bill.cgstValue) : "0",
        options,
        { labels: ["cgst amount", "cgst amt", "cgst value"], section: ["item details"], exclude: ["rate", "%", "sgst", "igst"], verifyReadonlyValue: true, numeric: true }
      );
      const f13Sgst = setInputControlled(
        ["#ctl00_MainContent_txtSGSTAmt", "#ctl00_ContentPlaceHolder1_txtSGSTAmt", "input[id*='SGSTAmt' i]", "input[id*='SgstVal' i]", "input[id*='SGSTAmount' i]", "input[id*='txtSGST' i]", "input[id*='sgst' i]", "input[name*='sgst' i]"],
        bill.sgstValue !== undefined && bill.sgstValue !== null ? String(bill.sgstValue) : "0",
        options,
        { labels: ["sgst amount", "sgst amt", "sgst value"], section: ["item details"], exclude: ["rate", "%", "cgst", "igst"], verifyReadonlyValue: true, numeric: true }
      );
      const f14Igst = setInputControlled(
        ["#ctl00_MainContent_txtIGSTAmt", "#ctl00_ContentPlaceHolder1_txtIGSTAmt", "input[id*='IGSTAmt' i]", "input[id*='IgstVal' i]", "input[id*='IGSTAmount' i]", "input[id*='txtIGST' i]", "input[id*='igst' i]", "input[name*='igst' i]"],
        bill.igstValue !== undefined && bill.igstValue !== null ? String(bill.igstValue) : "0",
        options,
        { labels: ["igst amount", "igst amt", "igst value"], section: ["item details"], exclude: ["rate", "%", "cgst", "sgst"], verifyReadonlyValue: true, numeric: true }
      );
      const f6TotInv = setInputControlled(
        ["#ctl00_MainContent_txtTotInvValue", "#ctl00_ContentPlaceHolder1_txtTotInvValue", "input[id*='TotInvVal' i]", "input[id*='TotalInvVal' i]", "input[id*='TotalValue' i]"],
        String(bill.totInvValue ?? bill.totalValue ?? ""),
        options,
        { labels: ["total inv amount", "total invoice value"], section: ["item details"], verifyReadonlyValue: true, numeric: true }
      );

      recordSectionResults(auditLog.sections.items, [
        { name: "6. Total Invoice Value", res: f6TotInv, req: true, is19: true },
        { name: "7. Product Name", res: f7ProdName, req: true, is19: true },
        { name: "8. HSN Code", res: f8Hsn, req: true, is19: true },
        { name: "9. Quantity", res: f9Qty, req: true, is19: true },
        { name: "10. Unit", res: f10Unit, req: true, is19: true },
        { name: "11. Taxable Value", res: f11Taxable, req: true, is19: true },
        { name: "12. CGST Amount", res: f12Cgst, req: false, is19: true },
        { name: "13. SGST Amount", res: f13Sgst, req: false, is19: true },
        { name: "14. IGST Amount", res: f14Igst, req: false, is19: true }
      ]);

      // Step E: Transport & Part-B (select Mode FIRST so Vehicle No input renders/unlocks dynamically)
      setRadioByValue("rblTransMode", bill.transMode || "1");
      await waitForControl(
        ["#ctl00_MainContent_txtVehicleNo", "#ctl00_ContentPlaceHolder1_txtVehicleNo", "input[id*='VehicleNo' i]", "input[id*='VehNo' i]"],
        ["vehicle no", "vehicle number"],
        ["INPUT"],
        ["transportation details"],
        800
      );

      const f15TransId = setInputControlled(
        ["#ctl00_MainContent_txtTransId", "#ctl00_ContentPlaceHolder1_txtTransId", "input[id*='TransId' i]", "input[id*='TransporterId' i]"],
        bill.transporterId,
        options,
        { labels: ["transporter id"], section: ["transportation details"] }
      );
      const f16TransName = setInputControlled(
        ["#ctl00_MainContent_txtTransName", "#ctl00_ContentPlaceHolder1_txtTransName", "input[id*='TransName' i]", "input[id*='TransporterName' i]"],
        bill.transporterName,
        options,
        { labels: ["transporter name"], section: ["transportation details"] }
      );
      const f17VehicleNo = setInputControlled(
        ["#ctl00_MainContent_txtVehicleNo", "#ctl00_ContentPlaceHolder1_txtVehicleNo", "input[id*='VehicleNo' i]", "input[id*='VehNo' i]"],
        bill.vehicleNo,
        options,
        { labels: ["vehicle no", "vehicle number"], section: ["transportation details"] }
      );
      const f18Dist = setInputControlled(
        ["#ctl00_MainContent_txtTransDistance", "#ctl00_ContentPlaceHolder1_txtTransDistance", "input[id*='TransDistance' i]", "input[id*='Distance' i]"],
        bill.transDistance !== undefined ? String(bill.transDistance) : "50",
        options,
        { labels: ["approximate distance", "distance"], section: ["transportation details"] }
      );

      recordSectionResults(auditLog.sections.transport, [
        { name: "15. Transporter ID", res: f15TransId, req: false, is19: true },
        { name: "16. Transporter Name", res: f16TransName, req: false, is19: true },
        { name: "17. Vehicle Number", res: f17VehicleNo, req: false, is19: true },
        { name: "18. Approximate Distance", res: f18Dist, req: true, is19: true }
      ]);

      // Tally truthful 19-field verification report
      let verified19 = 0;
      let userModifiedSkipped = 0;
      const failedFields = [];
      Object.values(auditLog.sections).forEach((sec) => {
        sec.fields.forEach((f) => {
          if (f.status === "VERIFIED") {
            verified19++;
          } else {
            if (f.status === "SKIPPED_USER_MODIFIED") userModifiedSkipped++;
            failedFields.push({ name: f.name, status: f.status, reason: f.reason });
          }
        });
      });

      auditLog.verified19Count = verified19;
      auditLog.total19Count = 19;
      auditLog.userModifiedSkipped = userModifiedSkipped;
      auditLog.failedFields = failedFields;
      auditLog.validation = computeValidationReport(auditLog, bill);
      lastAuditResults = auditLog;

      renderAuditResults(auditLog);

      const captchaInput = document.querySelector(
        "input[id*='txtCaptcha' i], #txtCaptcha, input[name*='Captcha' i]"
      );
      if (captchaInput) {
        captchaInput.classList.add("gen2k-captcha-highlight");
      }

      return auditLog;
    } finally {
      isAutoFilling = false;
    }
  }

  function recordSectionResults(secObj, fieldList) {
    let verifiedCount = 0;
    const missingList = [];

    fieldList.forEach((f) => {
      secObj.fields.push({
        name: f.name,
        status: f.res.status,
        reason: f.res.reason || "",
        expected: f.res.expected,
        value: f.res.value,
        selector: f.res.selector
      });

      if (f.res.status === "VERIFIED") {
        verifiedCount++;
      } else {
        missingList.push(`${f.name}: ${f.res.reason || f.res.status}`);
      }
    });

    secObj.verified = verifiedCount;
    secObj.total = fieldList.length;
    secObj.missing = missingList;
  }

  function renderAuditResults(auditLog) {
    const countPill = document.getElementById("gen2k-progress-count");
    const headline = document.getElementById("gen2k-status-headline");
    const progressBox = document.getElementById("gen2k-progress-box");
    const failedBox = document.getElementById("gen2k-failed-fields-box");
    const overwriteBtn = document.getElementById("gen2k-overwrite-btn");

    const v = auditLog.verified19Count || 0;
    const t = auditLog.total19Count || 19;

    if (v === 0) {
      if (countPill) {
        countPill.innerText = `0/${t} verified`;
        countPill.className = "gen2k-status-pill gen2k-pill-danger";
      }
      if (headline) headline.innerText = "❌ Auto-Fill Failed (0/19)";
      if (progressBox) progressBox.className = "gen2k-progress-box gen2k-box-danger";
    } else if (v < t) {
      if (countPill) {
        countPill.innerText = `${v}/${t} verified`;
        countPill.className = "gen2k-status-pill gen2k-pill-warning";
      }
      if (headline) headline.innerText = `⚠️ Partial Auto-Fill (${v}/${t})`;
      if (progressBox) progressBox.className = "gen2k-progress-box gen2k-box-warning";
    } else {
      if (countPill) {
        countPill.innerText = `${v}/${t} verified ✓`;
        countPill.className = "gen2k-status-pill gen2k-pill-success";
      }
      if (headline) headline.innerText = `✅ Auto-Fill Completed (${v}/${t})`;
      if (progressBox) progressBox.className = "gen2k-progress-box gen2k-box-success";
    }

    if (failedBox) {
      if (auditLog.failedFields && auditLog.failedFields.length > 0) {
        failedBox.style.display = "block";
        failedBox.innerHTML = `
          <div class="gen2k-failed-title">Fields requiring attention (${auditLog.failedFields.length}):</div>
          <ul class="gen2k-failed-list">
            ${auditLog.failedFields
              .map((ff) => `<li><strong>${escapeHtml(ff.name)}:</strong> ${escapeHtml(ff.reason)}</li>`)
              .join("")}
          </ul>
        `;
      } else {
        failedBox.style.display = "none";
        failedBox.innerHTML = "";
      }
    }

    if (overwriteBtn) {
      overwriteBtn.style.display = auditLog.userModifiedSkipped > 0 ? "flex" : "none";
    }

    const sections = auditLog.sections;
    updateChecklistRow("chk-doc", sections.doc);
    updateChecklistRow("chk-supplier", sections.supplier);
    updateChecklistRow("chk-recipient", sections.recipient);
    updateChecklistRow("chk-items", sections.items);
    updateChecklistRow("chk-transport", sections.transport);

    refreshDiagnosticsDisplay();
  }

  function updateChecklistRow(elementId, secData) {
    const li = document.getElementById(elementId);
    if (!li) return;

    const isFull = secData.verified >= secData.total && secData.total > 0;
    const isZero = secData.verified === 0;

    let icon = "✅";
    let cssClass = "gen2k-check-done";
    let detail = `${secData.verified}/${secData.total} verified`;

    if (isZero) {
      icon = "❌";
      cssClass = "gen2k-check-failed";
      detail = `0/${secData.total} verified`;
    } else if (!isFull) {
      icon = "⚠️";
      cssClass = "gen2k-check-partial";
      detail = `${secData.verified}/${secData.total} verified`;
    }

    li.className = cssClass;
    li.innerHTML = `${icon} <strong>${escapeHtml(secData.label)}:</strong> ${escapeHtml(detail)}`;
  }

  function refreshDiagnosticsDisplay() {
    const logEl = document.getElementById("gen2k-diag-log");
    if (!logEl) return;
    if (!lastAuditResults) {
      logEl.innerHTML = `<em>No audit run yet. Click Auto-Fill Invoice Details on the generation form.</em>`;
      return;
    }

    let html = `<div style="margin-bottom:6px;"><strong>Verified:</strong> ${lastAuditResults.verified19Count}/${lastAuditResults.total19Count}</div>`;
    Object.keys(lastAuditResults.sections).forEach((k) => {
      const s = lastAuditResults.sections[k];
      html += `
        <div class="gen2k-diag-sec">
          <div class="gen2k-diag-sec-title">${escapeHtml(s.label)} (${s.verified}/${s.total})</div>
          ${s.fields
            .map(
              (f) => `
            <div class="gen2k-diag-item ${f.status === "VERIFIED" ? "gen2k-diag-ok" : "gen2k-diag-err"}">
              <span>${escapeHtml(f.name)}:</span>
              <strong>${escapeHtml(f.status)}</strong>
              ${f.status !== "VERIFIED" ? `<small>(${escapeHtml(f.reason || f.selector || "")})</small>` : ""}
            </div>
          `
            )
            .join("")}
        </div>
      `;
    });
    logEl.innerHTML = html;
  }

  function generateDiagnosticReport() {
    const portalControls = Array.from(document.querySelectorAll("input, select"))
      .filter((el) => el.type !== "hidden" && el.type !== "password" && !el.closest("#gen2k-assistant-root"))
      .slice(0, 60)
      .map((el) => ({
        tag: el.tagName,
        id: el.id || null,
        name: el.name || null,
        type: el.type || null,
        placeholder: el.getAttribute("placeholder") || null,
        readOnly: Boolean(el.readOnly),
        disabled: Boolean(el.disabled)
      }));

    return {
      version: "2.3.0",
      timestamp: new Date().toISOString(),
      pageState: pageDetectionState,
      audit: lastAuditResults,
      portalControls,
      invoicePreview: currentBillData
        ? {
            docNo: currentBillData.docNo,
            docDate: currentBillData.docDate,
            buyer: currentBillData.toTrdName,
            total: currentBillData.totInvValue,
            itemCount: currentBillData.itemList?.length || 0,
            vehicleNo: currentBillData.vehicleNo
          }
        : null
    };
  }

  function computeValidationReport(auditLog, bill) {
    const checks = [];
    let passedChecks = 0;
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

    const fromGstinValid = gstinRegex.test(bill.fromGstin || "");
    checks.push({ name: "Supplier GSTIN Format", valid: fromGstinValid, detail: bill.fromGstin });
    if (fromGstinValid) passedChecks++;

    const toGstinValid = bill.toGstin === "URP" || gstinRegex.test(bill.toGstin || "");
    checks.push({ name: "Recipient GSTIN Format", valid: toGstinValid, detail: bill.toGstin });
    if (toGstinValid) passedChecks++;

    const docNoValid = Boolean(bill.docNo && bill.docNo !== "NEW" && bill.docNo !== "INV-NEW");
    checks.push({ name: "Invoice Number Valid", valid: docNoValid, detail: bill.docNo });
    if (docNoValid) passedChecks++;

    const docDateValid = Boolean(bill.docDate);
    checks.push({ name: "Invoice Date Valid", valid: docDateValid, detail: bill.docDate });
    if (docDateValid) passedChecks++;

    const taxable = Number(bill.totalValue || 0);
    const cgst = Number(bill.cgstValue || 0);
    const sgst = Number(bill.sgstValue || 0);
    const igst = Number(bill.igstValue || 0);
    const total = Number(bill.totInvValue || 0);
    const calcTotal = Number((taxable + cgst + sgst + igst).toFixed(2));
    const taxMathValid = total > 0 && Math.abs(calcTotal - total) <= 2.0;
    checks.push({
      name: "Tax Calculations & Totals",
      valid: taxMathValid,
      detail: `Taxable (₹${taxable}) + GST (₹${(cgst + sgst + igst).toFixed(2)}) = ₹${calcTotal} vs ₹${total}`
    });
    if (taxMathValid) passedChecks++;

    const firstItem = (bill.itemList && bill.itemList[0]) || {};
    const hsnValid = String(firstItem.hsnCode || "").replace(/\D/g, "").length >= 4;
    checks.push({ name: "HSN Code Valid", valid: hsnValid, detail: firstItem.hsnCode });
    if (hsnValid) passedChecks++;

    const qtyValid = Number(firstItem.quantity || 0) > 0;
    checks.push({ name: "Quantity Valid", valid: qtyValid, detail: `${firstItem.quantity}` });
    if (qtyValid) passedChecks++;

    const distValid = Number(bill.transDistance || 0) > 0;
    checks.push({ name: "Transport Distance Valid", valid: distValid, detail: `${bill.transDistance || 0} KM` });
    if (distValid) passedChecks++;

    const completionPercentage = Math.round((auditLog.verified19Count / auditLog.total19Count) * 100);

    return {
      checks,
      passedChecks,
      totalChecks: checks.length,
      completionPercentage,
      taxMathValid
    };
  }

  // ==========================================
  // 7. EBN CAPTURE ON OFFICIAL CONFIRMATION PAGE
  // ==========================================
  function checkForGeneratedEbn() {
    if (!isTopFrame || !document.body) return;
    const pageText = document.body.innerText || "";
    const match =
      pageText.match(/E-?Way\s*Bill\s*(?:No|Number)\s*[:.\s]*([0-9]{12})\b/i) ||
      pageText.match(/\b([0-9]{12})\b.*?(?:Generated|Valid\s*Until)/i);

    if (pageText.includes("E - Waybill System") && pageText.includes("New Registration")) return;

    if (match && match[1]) {
      const ebn = match[1];
      if (window.__lastCapturedEbn === ebn) return;
      window.__lastCapturedEbn = ebn;

      const validMatch = pageText.match(
        /Valid(?:ity)?\s*(?:Until|to|date)?\s*[:.\s]*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{4})/i
      );
      const validDate = validMatch ? validMatch[1] : null;
      const data = { ebn, validUntil: validDate, capturedAt: new Date().toISOString() };

      sendRuntimeSafe({ type: "EBN_CAPTURED", data });

      if (isExtensionContextValid() && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ lastGeneratedEbn: data });
      }
    }
  }

  // ==========================================
  // 8. SAFE BOOTSTRAP (AFTER ALL DEFINITIONS & LISTENERS)
  // ==========================================
  initAssistantWidget();
  loadActiveBill();
  updatePageState();
  observePageChanges();
  checkForGeneratedEbn();

  sendRuntimeSafe({
    type: "PORTAL_TAB_REGISTERED",
    url: window.location.href,
    state: detectPageState().state,
    details: detectPageState()
  });

  heartbeatIntervalId = setInterval(() => {
    if (!isExtensionContextValid()) {
      clearInterval(heartbeatIntervalId);
      heartbeatIntervalId = null;
      return;
    }
    sendRuntimeSafe({
      type: "PORTAL_HEARTBEAT",
      url: window.location.href,
      state: detectPageState().state
    });
  }, 3000);
})();
