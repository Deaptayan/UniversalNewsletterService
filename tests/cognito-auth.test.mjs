import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildAuthorizationUrl, getAccessToken, handleOAuthCallback, pkceChallenge } from "../js/auth.js";
import { getCompanyProfile, getConfirmationLabel, getSubscribers, toCampaignPayload, toProjectPayload, toSubscriberPayload } from "../js/services/api.js";

test("PKCE challenge uses Cognito's S256 encoding", async () => {
  assert.equal(
    await pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
});

test("Managed Login URL uses code flow, configured callback, and state", () => {
  const url = new URL(buildAuthorizationUrl({ state: "state-v1", challenge: "pkce-v1" }));
  assert.equal(url.origin, "https://ap-south-1toplfvhln.auth.ap-south-1.amazoncognito.com");
  assert.equal(url.pathname, "/oauth2/authorize");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("client_id"), "65avib16he630gr5dfpm9urvag");
  assert.equal(url.searchParams.get("redirect_uri"), "http://localhost:8000/");
  assert.equal(url.searchParams.get("state"), "state-v1");
  assert.equal(url.searchParams.get("code_challenge"), "pkce-v1");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("scope"), "openid email phone profile");
  assert.equal(url.searchParams.has("client_secret"), false);
});

test("production Cognito redirects use the GitHub Pages repository path", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const output = execFileSync(process.execPath, ["--input-type=module", "--eval", `globalThis.location = new URL("https://deaptayan.github.io/UniversalNewsletterService/"); const { config } = await import("./js/config.js"); console.log(JSON.stringify({ environment: config.environment, callbackUrl: config.callbackUrl, signOutUrl: config.signOutUrl }));`], { cwd: root, encoding: "utf8" });
  assert.deepEqual(JSON.parse(output), {
    environment: "production",
    callbackUrl: "https://deaptayan.github.io/UniversalNewsletterService/",
    signOutUrl: "https://deaptayan.github.io/UniversalNewsletterService/",
  });
});

test("local development redirects stay at the local site root", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  for (const host of ["http://localhost:8000/dashboard.html", "http://127.0.0.1:8000/subscribers.html"]) {
    const origin = new URL(host).origin;
    const output = execFileSync(process.execPath, ["--input-type=module", "--eval", `globalThis.location = new URL(${JSON.stringify(host)}); const { config } = await import("./js/config.js"); console.log(JSON.stringify({ environment: config.environment, callbackUrl: config.callbackUrl, signOutUrl: config.signOutUrl }));`], { cwd: root, encoding: "utf8" });
    assert.deepEqual(JSON.parse(output), {
      environment: "development",
      callbackUrl: `${origin}/`,
      signOutUrl: `${origin}/`,
    });
  }
});

test("API auth exposes the access token, never the ID token", async () => {
  const values = new Map([["uns_cognito_session_v1", JSON.stringify({ accessToken: "access.jwt", idToken: "id.jwt", expiresAt: Date.now() + 120_000 })]]);
  globalThis.sessionStorage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  assert.equal(await getAccessToken(), "access.jwt");
});

test("OAuth callback validates state, removes the code from the URL, and stores tokens", async () => {
  const originals = Object.fromEntries(["sessionStorage", "location", "history", "document", "fetch"].map(key => [key, globalThis[key]]));
  const values = new Map([["uns_oauth_state_v1", "state-v1"], ["uns_oauth_verifier_v1", "verifier-v1"]]);
  let request;
  globalThis.sessionStorage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  globalThis.location = { search: "?code=auth-code&state=state-v1", pathname: "/", hash: "" };
  globalThis.history = { replaceState: (_state, _title, url) => { globalThis.callbackUrl = url; } };
  globalThis.document = { title: "UNS" };
  globalThis.fetch = async (url, options) => { request = { url, options }; return { ok: true, json: async () => ({ access_token: "access.jwt", id_token: "id.jwt", refresh_token: "refresh.jwt", expires_in: 3600 }) }; };
  try {
    assert.equal(await handleOAuthCallback(), true);
    assert.equal(globalThis.callbackUrl, "/");
    assert.equal(request.url, "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com/oauth2/token");
    assert.match(String(request.options.body), /code_verifier=verifier-v1/);
    assert.doesNotMatch(String(request.options.body), /client_secret/);
    assert.equal(JSON.parse(values.get("uns_cognito_session_v1")).accessToken, "access.jwt");
  } finally {
    for (const [key, value] of Object.entries(originals)) value === undefined ? delete globalThis[key] : globalThis[key] = value;
  }
});

test("API Gateway receives the access token on the supplied company route", async () => {
  const originals = { sessionStorage: globalThis.sessionStorage, fetch: globalThis.fetch };
  const values = new Map([["uns_cognito_session_v1", JSON.stringify({ accessToken: "access.jwt", idToken: "id.jwt", expiresAt: Date.now() + 120_000 })]]);
  let request;
  globalThis.sessionStorage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  globalThis.fetch = async (url, options) => { request = { url, options }; return { ok: true, status: 200, json: async () => ({ company_name: "Northstar", email: "team@example.com" }) }; };
  try {
    assert.equal((await getCompanyProfile()).name, "Northstar");
    assert.equal(request.url, "https://xhalo8hh53.execute-api.ap-south-1.amazonaws.com/companies/me");
    assert.equal(request.options.headers.Authorization, "Bearer access.jwt");
    assert.equal(request.options.headers.Authorization.includes("id.jwt"), false);
  } finally {
    for (const [key, value] of Object.entries(originals)) value === undefined ? delete globalThis[key] : globalThis[key] = value;
  }
});

test("callback rejects mismatched state without redeeming the code", async () => {
  const originals = { sessionStorage: globalThis.sessionStorage, location: globalThis.location, history: globalThis.history, document: globalThis.document, fetch: globalThis.fetch };
  const values = new Map([["uns_oauth_state_v1", "expected"], ["uns_oauth_verifier_v1", "verifier"]]);
  let called = false;
  globalThis.sessionStorage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  globalThis.location = { search: "?code=auth-code&state=wrong", pathname: "/", hash: "" };
  globalThis.history = { replaceState() {} };
  globalThis.document = { title: "UNS" };
  globalThis.fetch = async () => { called = true; };
  try {
    await assert.rejects(handleOAuthCallback(), /state validation failed/i);
    assert.equal(called, false);
  } finally {
    for (const [key, value] of Object.entries(originals)) value === undefined ? delete globalThis[key] : globalThis[key] = value;
  }
});

test("backend payload adapters never accept a frontend company identity", () => {
  for (const body of [
    toProjectPayload({ name: "Newsletter", companyId: "attacker" }),
    toSubscriberPayload({ email: "person@example.com", projectId: "project_1", companyId: "attacker" }),
    toCampaignPayload({ name: "Monthly", projectId: "project_1", companyId: "attacker" }),
  ]) {
    assert.equal(Object.hasOwn(body, "company_id"), false);
    assert.equal(Object.hasOwn(body, "companyId"), false);
  }
});

test("subscriber status prefers confirmation_status, falls back to subscription_status, and labels unknown values", async () => {
  const originals = { sessionStorage: globalThis.sessionStorage, fetch: globalThis.fetch };
  const values = new Map([["uns_cognito_session_v1", JSON.stringify({ accessToken: "access.jwt", expiresAt: Date.now() + 120_000 })]]);
  const subscribers = [
    { email: "rohitnandy167@gmail.com", confirmation_status: "confirmed", subscription_status: "confirmed" },
    { email: "primary@example.com", confirmation_status: "pending_confirmation", subscription_status: "confirmed" },
    { email: "deaptayanbondopadhay@gmail.com", confirmation_status: "confirmed", subscription_status: "confirmed" },
    { email: "fallback@example.com", subscription_status: "confirmed" },
    { email: "unknown@example.com" },
  ];
  globalThis.sessionStorage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => subscribers });
  try {
    const rows = await getSubscribers();
    assert.deepEqual(rows.map(row => row.status), ["confirmed", "pending_confirmation", "confirmed", "confirmed", "unknown"]);
    assert.equal(getConfirmationLabel(rows.find(row => row.email === "rohitnandy167@gmail.com")), "Confirmed");
    assert.equal(getConfirmationLabel(rows.find(row => row.email === "deaptayanbondopadhay@gmail.com")), "Confirmed");
    assert.equal(getConfirmationLabel(rows[0]), "Confirmed");
    assert.equal(getConfirmationLabel(rows[1]), "Awaiting confirmation");
    assert.equal(getConfirmationLabel({ confirmation_status: "not_subscribed" }), "Not subscribed");
    assert.equal(getConfirmationLabel(rows[4]), "Unknown");
  } finally {
    for (const [key, value] of Object.entries(originals)) value === undefined ? delete globalThis[key] : globalThis[key] = value;
  }
});
