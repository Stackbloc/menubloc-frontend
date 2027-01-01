import React, { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import SmsAuthModal from "../../components/auth/SmsAuthModal.jsx";
import CheckEmailNotice from "../../components/consumer/CheckEmailNotice.jsx";
import { needsEmailVerification } from "../../lib/emailVerification.js";
import { useConsumer } from "../../context/ConsumerContext.jsx";
import { useLanguage } from "../../context/LanguageContext.jsx";
import DateOfBirthField from "../../components/consumer/DateOfBirthField.jsx";
import { buildLegalConsentPayload } from "../../lib/legalConsent.js";
import { resolveConsumerAuthNext, withConsumerAuthNext } from "../../lib/consumerAuthNext.js";
import { isDinerQrConnectPath } from "../../lib/dinerQrShare.js";
import { savePendingQrConnect } from "../../lib/pendingQrConnect.js";
import { SOCIAL_ONBOARDING_ROUTE } from "../../lib/socialOnboardingState.js";
import { resolveConsumerLoginErrorMessage, CONSUMER_AUTH_ERRORS } from "../../lib/consumerAuthErrors.js";
import { buildDinerSignupAttribution } from "../../lib/dinerSignupAttribution.js";
import {
  AuthPageFrame,
  FormError,
  PasswordField,
  SignupScreenNameField,
  SocialAuthSection,
  styles,
} from "../../components/consumer/ConsumerAuthShared.jsx";

export default function ConsumerSignup() {
  const { signup, loginWithGoogle } = useConsumer();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = useMemo(() => resolveConsumerAuthNext(location, "/"), [location]);

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [screenName, setScreenName] = useState("");
  const [password, setPassword] = useState("");
  const [legalConsent, setLegalConsent] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [formError, setFormError] = useState("");
  const [socialError, setSocialError] = useState("");
  const [loading, setLoading] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [phoneVerificationToken, setPhoneVerificationToken] = useState("");
  // Set when signup answers email_verification_required (gate on): { email, token }.
  const [pendingEmail, setPendingEmail] = useState(null);

  // A sign-up from someone's Diner QR goes through onboarding like every new diner; its first
  // screen asks "Confirm <name>'s connection request?" (pendingQrConnect, Andre 2026-11-07).
  function navigateAfterAuth() {
    if (isDinerQrConnectPath(redirectTo)) {
      navigate("/account/welcome", { replace: true, state: { redirectTo: SOCIAL_ONBOARDING_ROUTE } });
      return;
    }
    navigate("/account/welcome", { replace: true, state: { redirectTo } });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    setSocialError("");

    if (!email.trim()) { setFormError(t("auth.emailRequired", "Email is required.")); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setFormError(t("auth.validEmailRequired", "Enter a valid email address.")); return; }
    if (!firstName.trim()) { setFormError("First name is required."); return; }
    if (!lastName.trim()) { setFormError("Last name is required."); return; }
    if (!password) { setFormError(t("auth.passwordRequired", "Password is required.")); return; }
    if (password.length < 8) { setFormError("Password must be at least 8 characters."); return; }
    if (!dateOfBirth) { setFormError("Enter your date of birth."); return; }
    if (!legalConsent) {
      setFormError("You must agree to the Terms of Use and Privacy Policy and consent to electronic communications.");
      return;
    }

    setLoading(true);
    if (isDinerQrConnectPath(redirectTo)) savePendingQrConnect(redirectTo);
    try {
      const trimmedScreenName = screenName.trim();
      const result = await signup({
        email: email.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        ...(trimmedScreenName ? { display_name: trimmedScreenName.slice(0, 40) } : {}),
        password,
        confirm_password: password,
        date_of_birth: dateOfBirth,
        ...buildLegalConsentPayload(),
        ...buildDinerSignupAttribution({
          fromQrConnect: isDinerQrConnectPath(redirectTo),
        }),
      });
      if (needsEmailVerification(result)) {
        setPendingEmail({ email: result.email || email.trim(), token: result.email_verification_token || "" });
        return;
      }
      if (result?.requires_phone_verification) {
        setPhoneVerificationToken(result.phone_verification_token || "");
        setSmsOpen(true);
        return;
      }
      navigateAfterAuth();
    } catch (error) {
      setFormError(
        resolveConsumerLoginErrorMessage(error, CONSUMER_AUTH_ERRORS.genericSignUpFailed)
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle(credential) {
    setLoading(true);
    setFormError("");
    setSocialError("");
    try {
      if (!legalConsent) {
        setSocialError("You must agree to the Terms of Use and Privacy Policy and consent to electronic communications.");
        return;
      }
      if (!dateOfBirth) {
        setSocialError("Enter your date of birth.");
        return;
      }
      await loginWithGoogle(credential, { ...buildLegalConsentPayload(), date_of_birth: dateOfBirth });
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error?.payload?.code === "phone_verification_required" || error?.payload?.requires_phone_verification) {
        setPhoneVerificationToken(error.payload?.phone_verification_token || "");
        setSmsOpen(true);
        return;
      }
      setSocialError(error.message || t("auth.googleSignInFailed", "Google sign-in failed. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <AuthPageFrame
        showLogo
        title="Join Menuply"
        subtitle="Add your name and email. Your default screen name is your first name and last initial unless you choose one below."
        footer={(
          <p style={styles.footer}>
            Already have an account?{" "}
            <Link to={withConsumerAuthNext("/account/login", redirectTo)} style={styles.link}>Sign in</Link>
          </p>
        )}
      >
        {pendingEmail ? (
          <CheckEmailNotice email={pendingEmail.email} pendingToken={pendingEmail.token} />
        ) : (
        <form onSubmit={handleSubmit} noValidate style={styles.form}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={styles.fieldGroup}>
              <label htmlFor="signup-first-name" style={styles.label}>First name</label>
              <input
                id="signup-first-name"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                style={styles.input}
                placeholder="First name"
                required
              />
            </div>
            <div style={styles.fieldGroup}>
              <label htmlFor="signup-last-name" style={styles.label}>Last name</label>
              <input
                id="signup-last-name"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                style={styles.input}
                placeholder="Last name"
                required
              />
            </div>
          </div>
          <SignupScreenNameField
            id="signup-screen-name"
            screenName={screenName}
            onScreenNameChange={(e) => setScreenName(e.target.value)}
            firstName={firstName}
            lastName={lastName}
          />
          <div style={styles.fieldGroup}>
            <label htmlFor="signup-email" style={styles.label}>Email</label>
            <input
              id="signup-email"
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={styles.input}
              placeholder="you@example.com"
              required
            />
          </div>

          <PasswordField
            id="signup-password"
            name="password"
            label="Password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 characters"
          />

          <DateOfBirthField id="signup-dob" value={dateOfBirth} onChange={setDateOfBirth} styles={styles} />

          <label style={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={legalConsent}
              onChange={(event) => setLegalConsent(event.target.checked)}
              style={styles.checkbox}
            />
            <span style={styles.checkboxLabel}>
              I agree to the{" "}
              <Link to="/terms" target="_blank" rel="noreferrer" style={styles.link}>
                Terms of Use
              </Link>
              {" "}and{" "}
              <Link to="/privacy" target="_blank" rel="noreferrer" style={styles.link}>
                Privacy Policy
              </Link>
              {" "}and consent to receive electronic communications from Menuply regarding my account, orders, services, and important updates.
            </span>
          </label>

          <FormError error={formError} />

          <button
            type="submit"
            disabled={loading}
            style={{ ...styles.submitButton, ...(loading ? styles.submitButtonDisabled : null) }}
          >
            {loading ? "Creating account…" : "Create account"}
          </button>
        </form>
        )}

        <SocialAuthSection
          mode="signup"
          disabled={loading}
          error={socialError}
          onError={setSocialError}
          onGoogleCredential={handleGoogle}
          onApplePayload={null}
        />
      </AuthPageFrame>

      <SmsAuthModal
        open={smsOpen}
        onClose={() => setSmsOpen(false)}
        purpose="signup"
        verificationToken={phoneVerificationToken || null}
        onSuccess={navigateAfterAuth}
      />
    </>
  );
}
