"use strict";

(function () {

  if (window.LSPAuthI18n) return;

  const mappings = Object.freeze(
    {
  "Password": "security.password",
  "Enter your password": "security.passwordPlaceholder",
  "Security Code": "security.code",
  "SECURITY CODE": "security.code",
  "Enter security code": "security.codePlaceholder",
  "Enter your security code": "security.codePlaceholder",
  "New Password": "security.newPassword",
  "Enter new password": "security.newPasswordPlaceholder",
  "Enter a new password": "security.newPasswordPlaceholder",
  "Confirm Password": "security.confirmPassword",
  "Cancel": "common.cancel",
  "Show": "common.show",
  "Hide": "common.hide",
  "Notification": "common.notification",
  "Please complete all fields.": "validation.requiredFields",
  "Please fill in all required fields.": "validation.requiredFields",
  "Passwords do not match.": "validation.passwordMismatch",
  "Security code must contain 6 to 72 digits only.": "validation.securityCodeByteLength",
  "Password updated successfully.": "security.passwordUpdated",
  "Password changed successfully.": "security.passwordUpdated",
  "Try again": "common.retry",
  "TRY AGAIN": "common.retry",
  "Language": "auth.language",
  "Username / UID": "auth.username",
  "USERNAME": "auth.usernameOnly",
  "Enter your username": "auth.usernamePlaceholder",
  "Sign In": "auth.signIn",
  "SIGN IN": "auth.signInAction",
  "Sign Up": "auth.signUp",
  "Got It": "auth.gotIt",
  "SYSTEM NOTIFICATION": "auth.systemNotification",
  "Livestream Pro Logo": "auth.logo",
  "Show password": "auth.showPassword",
  "Hide password": "auth.hidePassword",
  "Show security code": "auth.showSecurityCode",
  "Hide security code": "auth.hideSecurityCode",
  "Show confirmation password": "auth.showConfirmPassword",
  "Hide confirmation password": "auth.hideConfirmPassword",
  "Sign In • Livestream Pro": "auth.login.pageTitle",
  "Welcome back": "auth.login.welcome",
  "Connect, interact, and explore with our community.": "auth.login.description",
  "Account Sign In": "auth.login.formLabel",
  "MEMBER ACCESS": "auth.login.memberAccess",
  "Forgot Password?": "auth.login.forgotPassword",
  "Don't have an account?": "auth.login.noAccount",
  "ACCOUNT RECOVERY": "auth.login.recovery",
  "Reset Password": "auth.login.resetPassword",
  "Verify your account information to reset your password.": "auth.login.recoveryDescription",
  "Contact Support": "auth.login.contactSupport",
  "SECURE ACCESS": "auth.login.secureAccess",
  "Security Verification": "auth.login.verification",
  "Enter your security code to complete the sign-in process.": "auth.login.verificationDescription",
  "Verify & Continue": "auth.login.verifyContinue",
  "SIGNING IN": "auth.login.signingIn",
  "Verifying your account. Please wait...": "auth.login.verifyingAccount",
  "LOGIN SUCCESSFUL": "auth.login.success",
  "Welcome back! Redirecting to your account...": "auth.login.redirecting",
  "SIGN IN FAILED": "auth.login.failed",
  "Unable to sign in. Please try again.": "auth.login.failedDescription",
  "Please enter your username, new password, and security code.": "auth.login.recoveryRequired",
  "Account not found or verification failed.": "auth.login.recoveryFailed",
  "Your account has been suspended. Please contact support for assistance.": "auth.login.suspended",
  "Incorrect account credentials. Please try again.": "auth.login.invalidCredentials",
  "Please enter your username and password.": "auth.login.credentialsRequired",
  "The server took too long to respond. Please try again.": "auth.login.timeout",
  "Unable to connect to the server. Please try again.": "auth.login.connectionFailed",
  "Please enter your security code.": "auth.login.codeRequired",
  "Login session expired. Please sign in again.": "auth.login.sessionExpired",
  "Verifying your security code...": "auth.login.verifyingCode",
  "Incorrect security code. Please try again.": "auth.login.incorrectCode",
  "Verification timed out. Please try again.": "auth.login.verificationTimeout",
  "Unable to verify your account. Please try again.": "auth.login.verificationFailed",
  "Create Account | Livestream Pro": "auth.register.pageTitle",
  "Create your account": "auth.register.subtitle",
  "Account Registration": "auth.register.formLabel",
  "6+ characters. Letters, numbers or underscores.": "auth.register.usernameHint",
  "Create a password": "auth.register.passwordPlaceholder",
  "Confirm your password": "auth.register.confirmPlaceholder",
  "Enter at least 6 digits": "auth.register.codePlaceholder",
  "At least 6 digits. Used for verification and account recovery.": "auth.register.codeHint",
  "CREATE ACCOUNT": "auth.register.createAccount",
  "Already have an account?": "auth.register.haveAccount",
  "CREATING ACCOUNT": "auth.register.creating",
  "Setting up your account. Please wait...": "auth.register.processing",
  "Creating your account. Please wait...": "auth.register.creatingMessage",
  "REGISTRATION SUCCESSFUL": "auth.register.success",
  "Your account has been created successfully. Redirecting to Sign In...": "auth.register.redirecting",
  "REGISTRATION FAILED": "auth.register.failed",
  "Unable to create your account. Please try again.": "auth.register.failedDescription",
  "This username is already registered. Please choose another username.": "auth.register.usernameExists",
  "Invalid registration information.": "auth.register.invalidInformation",
  "This device has reached the maximum limit of 2 registered accounts.": "auth.register.deviceLimit",
  "Too many accounts have been registered from this network. Please try again later.": "auth.register.networkLimit",
  "Device verification failed. Please enable cookies and try again.": "auth.register.deviceRequired",
  "Registration is temporarily unavailable. Please try again later.": "auth.register.unavailable",
  "Username must be at least 6 characters long and contain only letters, numbers, or underscores.": "auth.register.invalidUsername",
  "Passwords do not match. Please try again.": "auth.register.passwordMismatch",
  "The request timed out. Please check whether your account was created before trying again.": "auth.register.timeout",
  "Connection error. Please check your account status before trying again.": "auth.register.connectionError"
}
  );

  const dynamic = new WeakMap();

  function keyFor(value) {

    const normalized = String(value ?? "")
      .replace(/\s+/g, " ")
      .trim();

    return Object.hasOwn(mappings, normalized)
      ? mappings[normalized]
      : "";
  }

  function translate(value) {

    const original = String(value ?? "");
    const key = keyFor(original);

    if (
      !key ||
      typeof window.LSPi18n?.t !== "function"
    ) {
      return original;
    }

    return window.LSPi18n.t(key, {}, original);
  }

  function remember(element, attr, original) {

    let values = dynamic.get(element);

    if (!values) {
      values = new Map();
      dynamic.set(element, values);
    }

    values.set(attr, original);
  }

  function render(element, value) {

    if (!element) return;

    const original = String(value ?? "");
    const key = keyFor(original);

    remember(element, "text", original);

    if (key) {
      element.setAttribute("data-i18n", key);
    } else {
      element.removeAttribute("data-i18n");
    }

    element.textContent = translate(original);
  }

  function renderAttribute(element, attr, value) {

    if (!element) return;

    if (attr !== "aria-label") return;

    const original = String(value ?? "");
    const key = keyFor(original);

    remember(element, attr, original);

    if (key) {

      element.setAttribute(
        "data-i18n-aria-label",
        key
      );

    } else {

      element.removeAttribute(
        "data-i18n-aria-label"
      );
    }

    element.setAttribute(attr, translate(original));
  }

  function syncLanguageUI() {

    const engine = window.LSPi18n;
    const select =
      document.getElementById("lspAuthLanguage");

    if (!engine || !select) return;

    select.value = engine.getLanguage();

    /*
     * Reapply known output strings even when the
     * current modal or status has been updated.
     */

    engine.apply(document);

    for (const element of document.querySelectorAll(
      "#msgTitle, #msgText, .pass-eye," +
      " #loginStatusTitle, #loginStatusText," +
      " #registerStatusTitle, #registerStatusText"
    )) {

      const values = dynamic.get(element);

      if (!values) continue;

      for (const [attr, original] of values) {

        if (attr === "text") {
          element.textContent = translate(original);
        } else {
          element.setAttribute(attr, translate(original));
        }
      }
    }
  }

  async function initialize() {

    const select =
      document.getElementById("lspAuthLanguage");

    const status =
      document.getElementById("lspAuthLanguageStatus");

    const engine = window.LSPi18n;

    if (!select || !status) return;

    if (!engine) {
      select.disabled = true;
      return;
    }

    select.disabled = true;

    function showError() {

      status.textContent = engine.t(
        "language.failed",
        {},
        "Unable to change language"
      );
    }

    try {

      const result = await engine.init();

      if (!result?.ok) {
        showError();
      }

    } catch {

      showError();

    } finally {

      syncLanguageUI();
      select.disabled = false;
    }

    select.addEventListener("change", async () => {

      const requested = select.value;

      if (requested !== "en" && requested !== "vi") {

        syncLanguageUI();
        return;
      }

      select.disabled = true;
      status.textContent = "";

      try {

        const result = await engine.setLanguage(requested);

        if (!result?.ok) {
          showError();
        }

      } catch {

        showError();

      } finally {

        syncLanguageUI();
        select.disabled = false;
      }
    });
  }

  window.LSPAuthI18n = Object.freeze({
    version: "1.0D",
    render,
    renderAttribute
  });

  window.addEventListener(
    "lsp:language-changed",
    syncLanguageUI
  );

  window.addEventListener(
    "lsp:account-context-changed",
    syncLanguageUI
  );

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initialize,
      { once: true }
    );

  } else {

    void initialize();
  }

})();
