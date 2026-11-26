# Patchopt E-Way Bill Assistant v2.0 (Chrome / Edge / Brave Extension)

This browser extension provides a secure, user-assisted bridge between **billing.patchopt.com** and the official **Government GST E-Way Bill Portal** (`https://ewaybillgst.gov.in/`).

## Why this Extension is Required
Direct server-to-server API submission is unavailable without an authorized GSP/ASP digital certificate license from the Government of India. The official single-entry portal page (`BillGeneration.aspx`) requires interactive form entry, visual CAPTCHA verification, and session authentication. This browser assistant eliminates repetitive manual typing by populating all verified invoice and scrap transport details into the official form within your existing authenticated browser session.

## Version 2.0 Upgrades
* **Intelligent Portal Page State Detection**:
  - Automatically identifies whether you are on the **Login Page**, **Dashboard / Main Menu**, or the active **Generate New e-Waybill** form.
  - On the **Login Page**, the assistant **disables Auto-Fill** and provides clear guidance to log in manually. It detects official login error messages (e.g., "Invalid Login Credentials" or "Invalid Captcha") and alerts you without interfering.
  - On the **Dashboard**, it directs you to click **e-Waybill &rarr; Generate New**.
  - On the **Generation Form**, it enables verified Auto-Fill.
* **Strict Post-Fill Verification & Truthful Status**:
  - Sets each field using synthetic DOM events (`input`, `change`, `blur`), then **reads back** the actual DOM value.
  - A field is counted as verified **only** if the expected value is confirmed in the form.
  - **No fake green checks**: If 0 fields are verified, it displays a clear red `❌ Zero Fields Verified` notice. For partial fills, it identifies the exact missing or mismatching fields.
* **Source Invoice Data Quality Notice**:
  - Flags placeholder values like `INV-NEW`, `Customer`, missing GSTIN, or `N/A` vehicle numbers so you can review them before government submission.
* **Diagnostics & Field Audit Drawer**:
  - Built-in collapsible diagnostics drawer displays the active URL, detected portal page state, selector probe results, and an exportable audit report (passwords and credentials are fully scrubbed).
* **Automatic EBN Capture**:
  - Safely detects the 12-digit Government E-Way Bill Number upon successful submission and lets you copy or synchronize it back to billing.patchopt.com in 1 click.

## Safety & Security Policies
- **Zero Credential Collection**: The assistant NEVER collects, asks for, transmits, or autofills your government username, password, or CAPTCHA.
- **Manual Submission**: You solve the CAPTCHA and click the final government **Submit** button yourself.

## Installation Instructions (Takes 30 Seconds)

1. Open your browser and navigate to the extensions page:
   - **Google Chrome**: Go to `chrome://extensions/`
   - **Microsoft Edge**: Go to `edge://extensions/`
   - **Brave Browser**: Go to `brave://extensions/`
2. In the top-right corner, turn on **Developer mode**.
3. Click the **Load unpacked** button in the top-left corner.
4. Select the `packages/extension` folder (or unzipped `patchopt-eway-assistant` directory).
5. The extension **Patchopt E-Way Bill Assistant** is now installed and active!

## 3-Step Workflow
1. On **billing.patchopt.com**, click **⚡ Transfer to Portal**.
2. Click **Open Official Portal & Send Data**.
3. On `ewaybillgst.gov.in`:
   - **Step 1**: Log in manually with your username, password, and CAPTCHA.
   - **Step 2**: Click **e-Waybill &rarr; Generate New** from the menu.
   - **Step 3**: Click **⚡ Auto-Fill All Form Fields** in the top-right assistant bar.
4. Review the verified fields, type the CAPTCHA, and click **Submit**.
5. Copy or synchronize the generated 12-digit EBN back to your billing software.

