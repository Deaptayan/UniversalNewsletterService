import { config, isDemo } from "./config.js";

const SESSION_KEY = "uns_cognito_session_v1";
const STATE_KEY = "uns_oauth_state_v1";
const VERIFIER_KEY = "uns_oauth_verifier_v1";
const PENDING_COMPANY_KEY = "uns_pending_company_name_v1";
let refreshPromise;

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomUrlToken(size = 32) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

export async function pkceChallenge(verifier) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export function buildAuthorizationUrl({ state, challenge, screen = "login" }) {
  const endpoint = screen === "signup"
    ? config.cognitoDomain + "/signup"
    : screen === "forgotPassword"
      ? config.cognitoDomain + "/forgotPassword"
      : config.cognitoAuthorizationUrl;
  const url = new URL(endpoint);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.cognitoAppClientId);
  url.searchParams.set("redirect_uri", config.callbackUrl);
  url.searchParams.set("scope", config.oauthScopes);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

async function beginOAuth(screen = "login") {
  const state = randomUrlToken();
  const verifier = randomUrlToken(48);
  const challenge = await pkceChallenge(verifier);
  sessionStorage.setItem(STATE_KEY, state);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  location.assign(buildAuthorizationUrl({ state, challenge, screen }));
}

export async function registerCompany({ companyName }) {
  if (isDemo) return { isSignUpComplete: false, nextStep: { signUpStep: "CONFIRM_SIGN_UP" }, demo: true };
  if (!companyName?.trim()) throw new Error("Company name is required.");
  sessionStorage.setItem(PENDING_COMPANY_KEY, companyName.trim());
  return beginOAuth("signup");
}

export async function verifyEmail({ email, code }) {
  if (isDemo) return { isSignUpComplete: true, demo: true };
  throw new Error("Email verification is completed in Cognito Managed Login.");
}

export async function loginCompany({ email, password, remember = false } = {}) {
  if (isDemo) {
    const session = { email, companyName: email.split("@")[1]?.split(".")[0] || "Demo Company", demo: true };
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem("uns_demo_session_v1", JSON.stringify(session));
    return session;
  }
  return beginOAuth("login");
}

export async function logoutCompany() {
  if (isDemo) {
    sessionStorage.removeItem("uns_demo_session_v1");
    localStorage.removeItem("uns_demo_session_v1");
    return;
  }
  clearSession();
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  sessionStorage.removeItem(PENDING_COMPANY_KEY);
  const url = new URL(config.cognitoLogoutUrl);
  url.searchParams.set("client_id", config.cognitoAppClientId);
  url.searchParams.set("logout_uri", config.signOutUrl);
  location.assign(url.toString());
}

function clearSession() { sessionStorage.removeItem(SESSION_KEY); }

function saveTokens(tokens, previousRefreshToken) {
  if (!tokens.access_token || !tokens.expires_in) throw new Error("Cognito did not return a valid access token.");
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({
    accessToken: tokens.access_token,
    idToken: tokens.id_token || null,
    refreshToken: tokens.refresh_token || previousRefreshToken || null,
    expiresAt: Date.now() + Number(tokens.expires_in) * 1000,
  }));
}

async function tokenRequest(parameters) {
  const response = await fetch(config.cognitoTokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...parameters, client_id: config.cognitoAppClientId }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error_description || payload?.message || "Cognito token request failed (" + response.status + ").");
  return payload;
}

function cleanCallbackUrl() {
  history.replaceState(null, document.title, location.pathname + location.hash);
}

export async function handleOAuthCallback() {
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const oauthError = params.get("error");
  if (!code && !oauthError) return false;

  const returnedState = params.get("state");
  const expectedState = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  cleanCallbackUrl();
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  if (!returnedState || !expectedState || returnedState !== expectedState) {
    throw new Error("Cognito sign-in state validation failed. Start sign-in again.");
  }
  if (oauthError) { clearPendingCompanyName(); throw new Error(params.get("error_description") || "Cognito sign-in was not completed."); }
  if (!verifier) throw new Error("The PKCE verifier is missing. Start sign-in again.");

  const tokens = await tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: config.callbackUrl,
    code_verifier: verifier,
  });
  saveTokens(tokens);
  return true;
}

async function refreshSession() {
  const stored = sessionStorage.getItem(SESSION_KEY);
  if (!stored) return null;
  let session;
  try { session = JSON.parse(stored); } catch { clearSession(); return null; }
  if (!session.accessToken || !session.expiresAt) { clearSession(); return null; }
  if (session.expiresAt > Date.now() + 60_000) return session;
  if (!session.refreshToken) { clearSession(); return null; }
  if (refreshPromise) return refreshPromise;
  refreshPromise = tokenRequest({ grant_type: "refresh_token", refresh_token: session.refreshToken })
    .then(tokens => { saveTokens(tokens, session.refreshToken); return JSON.parse(sessionStorage.getItem(SESSION_KEY)); })
    .catch(() => { clearSession(); return null; })
    .finally(() => { refreshPromise = null; });
  return refreshPromise;
}

export async function getSession() {
  if (isDemo) return JSON.parse(sessionStorage.getItem("uns_demo_session_v1") || localStorage.getItem("uns_demo_session_v1") || "null");
  return refreshSession();
}

export async function getAccessToken() {
  const session = await getSession();
  return isDemo ? null : session?.accessToken || null;
}

export function getPendingCompanyName() { return sessionStorage.getItem(PENDING_COMPANY_KEY); }
export function clearPendingCompanyName() { sessionStorage.removeItem(PENDING_COMPANY_KEY); }

export async function requestPasswordReset(email) {
  if (isDemo) return { nextStep: { resetPasswordStep: "CONFIRM_RESET_PASSWORD_WITH_CODE" }, demo: true };
  return beginOAuth("forgotPassword");
}

export async function confirmPasswordReset({ email, code, password }) {
  if (isDemo) return { isPasswordReset: true, demo: true };
  return beginOAuth("forgotPassword");
}
