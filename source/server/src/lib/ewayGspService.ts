import crypto from "crypto";

export interface GspStatus {
  configured: boolean;
  state: "NOT_CONNECTED" | "AUTHENTICATED" | "AUTHENTICATION_FAILED";
  gstin: string;
  apiUrl: string;
  mode: "production" | "sandbox" | "unconfigured";
  hasCredentials: boolean;
  message: string;
}

export interface EwayGspAuthResult {
  success: boolean;
  state: "NOT_CONNECTED" | "CONNECTING" | "OTP_REQUIRED" | "VERIFYING" | "AUTHENTICATED" | "AUTHENTICATION_FAILED" | "SESSION_EXPIRED";
  otpRequired?: boolean;
  authToken?: string;
  sek?: string;
  tokenExpiry?: string;
  message: string;
  maskedContact?: string;
  txnId?: string;
  errorCode?: string;
  requiresGsp?: boolean;
}

export interface EwayGenerationResult {
  success: boolean;
  status?: string;
  ewayBillNumber?: string;
  ewayBillDate?: string;
  validUntil?: string;
  alert?: string;
  error?: string;
  details?: any;
}

export class EwayGspService {
  private static getEnvConfig() {
    const apiUrl = process.env.EWAY_API_URL || process.env.GST_GSP_BASE_URL || "https://ewaybillgst.gov.in/";
    const username = process.env.EWAY_USERNAME || process.env.GST_GSP_USERNAME || "";
    const password = process.env.EWAY_PASSWORD || process.env.GST_GSP_PASSWORD || "";
    const gstin = process.env.EWAY_GSTIN || process.env.GST_DEFAULT_GSTIN || "33AAACB2212P1Z0";
    const clientId = process.env.GST_GSP_CLIENT_ID || "";
    const clientSecret = process.env.GST_GSP_CLIENT_SECRET || "";

    const hasCredentials = Boolean(username && password);
    const isSandbox = apiUrl.includes("sandbox") || apiUrl.includes("stage") || apiUrl.includes("test");

    return {
      apiUrl,
      username,
      password,
      gstin,
      clientId,
      clientSecret,
      hasCredentials,
      mode: hasCredentials ? (isSandbox ? "sandbox" : "production") : "unconfigured"
    };
  }

  public static getStatus(): GspStatus {
    const conf = this.getEnvConfig();
    const isConfigured = Boolean(conf.clientId && conf.clientSecret);
    return {
      configured: isConfigured,
      state: "NOT_CONNECTED",
      gstin: conf.gstin,
      apiUrl: conf.apiUrl,
      mode: conf.mode as any,
      hasCredentials: isConfigured,
      message: isConfigured
        ? `Authorized GST E-Way Bill gateway configured in ${conf.mode} mode.`
        : "Direct GSP / NIC API keys not configured in server environment. Assisted workflow and official Bulk JSON generation active."
    };
  }

  public static async authenticate(userCredentials?: { username?: string; password?: string; gstin?: string }): Promise<EwayGspAuthResult> {
    const conf = this.getEnvConfig();
    const effectiveUser = userCredentials?.username || conf.username;
    const effectivePass = userCredentials?.password || conf.password;
    const effectiveGst = userCredentials?.gstin || conf.gstin;

    if (!effectiveUser || !effectivePass) {
      return {
        success: false,
        state: "AUTHENTICATION_FAILED",
        message: "Please enter your registered Username and Password."
      };
    }

    if (!conf.clientId || !conf.clientSecret) {
      return {
        success: false,
        state: "AUTHENTICATION_FAILED",
        requiresGsp: true,
        errorCode: "NO_GSP_CREDENTIALS",
        message: "GSP Gateway credentials (GST_GSP_CLIENT_ID / GST_GSP_CLIENT_SECRET) are not configured in your server .env. Direct authentication and Government SMS OTP delivery require an active GSP/ASP gateway subscription. Without GSP credentials, the Government system does not send an OTP. To proceed, please configure your GSP provider credentials or use the Assisted Workflow below."
      };
    }

    try {
      const authPayload = {
        action: "ACCESSTOKEN",
        username: effectiveUser,
        password: effectivePass
      };

      const response = await fetch(`${conf.apiUrl.replace(/\/$/, "")}/ewaybillapi/v1.03/auth`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "client_id": conf.clientId,
          "client_secret": conf.clientSecret,
          "gstin": effectiveGst
        },
        body: JSON.stringify(authPayload)
      });

      const data: any = await response.json().catch(() => ({}));

      if (response.ok && data.status_cd === "1") {
        if (data.data?.otp_required || data.data?.status === "OTP_REQUIRED" || data.data?.txn_id) {
          return {
            success: false,
            otpRequired: true,
            state: "OTP_REQUIRED",
            txnId: data.data?.txn_id,
            maskedContact: data.data?.masked_mobile || data.data?.maskedContact || "",
            message: "Government OTP has been sent to your registered mobile number / email."
          };
        }
        return {
          success: true,
          state: "AUTHENTICATED",
          authToken: data.data?.auth_token || "AUTH_TOKEN_ACTIVE",
          sek: data.data?.sek,
          tokenExpiry: new Date(Date.now() + 6 * 3600 * 1000).toISOString(),
          message: "Official GST Portal session authenticated successfully via GSP Gateway."
        };
      } else {
        return {
          success: false,
          state: "AUTHENTICATION_FAILED",
          message: data.error?.message || data.message || "NIC authentication handshake failed. Check your GSP sub-user credentials.",
          errorCode: data.error?.error_cd || "AUTH_FAILED"
        };
      }
    } catch (e: any) {
      return {
        success: false,
        state: "AUTHENTICATION_FAILED",
        message: `Network/Gateway error connecting to official GST portal: ${e.message}`,
        errorCode: "GATEWAY_TIMEOUT"
      };
    }
  }

  public static async verifyOtp(payload: { otp?: string; username?: string; txnId?: string }): Promise<EwayGspAuthResult> {
    const conf = this.getEnvConfig();
    const cleanOtp = String(payload?.otp || "").trim().replace(/\D/g, "");

    if (!cleanOtp || cleanOtp.length !== 6) {
      return {
        success: false,
        state: "OTP_REQUIRED",
        message: "Please enter a valid 6-digit OTP received from the Government portal.",
        errorCode: "INVALID_OTP_FORMAT"
      };
    }

    if (!conf.clientId || !conf.clientSecret) {
      return {
        success: false,
        state: "AUTHENTICATION_FAILED",
        requiresGsp: true,
        message: "GSP Gateway credentials are not configured in server environment."
      };
    }

    try {
      const response = await fetch(`${conf.apiUrl.replace(/\/$/, "")}/ewaybillapi/v1.03/auth`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "client_id": conf.clientId,
          "client_secret": conf.clientSecret,
          "gstin": conf.gstin
        },
        body: JSON.stringify({
          action: "VERIFYOTP",
          otp: cleanOtp,
          txn_id: payload.txnId,
          username: payload.username || conf.username
        })
      });

      const data: any = await response.json().catch(() => ({}));

      if (response.ok && data.status_cd === "1") {
        return {
          success: true,
          state: "AUTHENTICATED",
          authToken: data.data?.auth_token || "AUTH_TOKEN_ACTIVE",
          tokenExpiry: new Date(Date.now() + 6 * 3600 * 1000).toISOString(),
          message: "OTP verified successfully. Official GST Portal session authenticated via GSP Gateway."
        };
      }

      const msg = data.error?.message || data.message || "OTP verification failed.";
      const isExpired = msg.toLowerCase().includes("expired") || data.error?.error_cd === "OTP_EXPIRED";

      return {
        success: false,
        state: isExpired ? "SESSION_EXPIRED" : "OTP_REQUIRED",
        message: msg,
        errorCode: data.error?.error_cd || (isExpired ? "OTP_EXPIRED" : "INVALID_OTP")
      };
    } catch (e: any) {
      return {
        success: false,
        state: "AUTHENTICATION_FAILED",
        message: `Network error verifying OTP with Government portal: ${e.message}`,
        errorCode: "GATEWAY_TIMEOUT"
      };
    }
  }

  public static async resendOtp(payload: { username?: string; txnId?: string }): Promise<EwayGspAuthResult> {
    const conf = this.getEnvConfig();
    if (!conf.clientId || !conf.clientSecret) {
      return {
        success: false,
        state: "AUTHENTICATION_FAILED",
        requiresGsp: true,
        message: "GSP Gateway credentials are not configured in server environment."
      };
    }

    try {
      const response = await fetch(`${conf.apiUrl.replace(/\/$/, "")}/ewaybillapi/v1.03/auth`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "client_id": conf.clientId,
          "client_secret": conf.clientSecret,
          "gstin": conf.gstin
        },
        body: JSON.stringify({
          action: "RESENDOTP",
          txn_id: payload.txnId,
          username: payload.username || conf.username
        })
      });

      const data: any = await response.json().catch(() => ({}));
      if (response.ok && data.status_cd === "1") {
        return {
          success: true,
          state: "OTP_REQUIRED",
          txnId: data.data?.txn_id || payload.txnId,
          message: "A fresh OTP has been requested from the Government portal."
        };
      }
      return {
        success: false,
        state: "OTP_REQUIRED",
        message: data.error?.message || data.message || "Failed to resend OTP from Government portal."
      };
    } catch (e: any) {
      return {
        success: false,
        state: "AUTHENTICATION_FAILED",
        message: `Network error resending OTP: ${e.message}`
      };
    }
  }

  public static async generate(payload: any): Promise<EwayGenerationResult> {
    const conf = this.getEnvConfig();

    if (!payload.docNo) {
      return { success: false, status: "GENERATION_FAILED", error: "Invoice Number (docNo) is required." };
    }
    if (!payload.fromGstin || !payload.toGstin) {
      return { success: false, status: "GENERATION_FAILED", error: "Supplier and Recipient GSTIN are both required." };
    }
    if (!payload.totInvValue || Number(payload.totInvValue) <= 0) {
      return { success: false, status: "GENERATION_FAILED", error: "Total Invoice Value must be greater than zero." };
    }

    if (!conf.clientId || !conf.clientSecret || !conf.hasCredentials) {
      return {
        success: false,
        status: "GSP_NOT_CONFIGURED",
        error: "GSP API credentials are not configured. Please configure an authorized GSP connection.",
        details: { requiresGspCredentials: true }
      };
    }

    try {
      const response = await fetch(`${conf.apiUrl.replace(/\/$/, "")}/ewaybillapi/v1.03/ewayapi/GENEWAYBILL`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "client_id": conf.clientId,
          "client_secret": conf.clientSecret,
          "gstin": conf.gstin
        },
        body: JSON.stringify(payload)
      });

      const data: any = await response.json().catch(() => ({}));

      if (response.ok && data.status_cd === "1" && data.data?.ewayBillNo) {
        return {
          success: true,
          status: "GENERATION_SUCCESS",
          ewayBillNumber: String(data.data.ewayBillNo),
          ewayBillDate: data.data.ewayBillDate || new Date().toISOString(),
          validUntil: data.data.validUpto || new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
          alert: data.data.alert || "Official E-Way Bill Generated via Government GSP API."
        };
      } else {
        return {
          success: false,
          status: "GENERATION_FAILED",
          error: data.error?.message || data.message || "NIC Government API rejected the E-Way bill generation request.",
          details: data
        };
      }
    } catch (err: any) {
      return {
        success: false,
        status: "GENERATION_FAILED",
        error: `Error communicating with Government E-Way API: ${err.message}`
      };
    }
  }
}
