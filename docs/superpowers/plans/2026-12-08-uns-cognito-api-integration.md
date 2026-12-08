# UNS Cognito and API Gateway Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the existing vanilla frontend to the supplied Cognito Managed Login and API Gateway while preserving its UI and enforcing JWT-backed company isolation.

**Architecture:** `config.js` holds only public AWS/OAuth values. `auth.js` owns authorization-code + PKCE, callback state validation, session/refresh/logout, and Managed Login routes. `services/api.js` owns all API Gateway requests, endpoint paths, response normalization, and request bodies without `company_id`.

**Tech Stack:** Static HTML/CSS, browser ES modules, Web Crypto, sessionStorage, Cognito OAuth 2.0, Fetch, Node built-in test runner.

**Spec:** `C:\Users\DEAPTAYAN\.codex\attachments\3ddc306b-a357-42ca-a2be-e0ef08b4a23d\Pasted text.txt`, user-provided Cognito/API configuration image, and supplied Managed Login domain.

## Constraints

- Preserve existing pages, styling, Vanilla JavaScript, and demo mode.
- Use authorization code grant with PKCE S256; validate state; no Cognito client secret.
- Use the Cognito access token for every protected API Gateway request.
- Never send or trust a frontend-provided `company_id`; Lambda derives tenant identity from JWT `sub`.
- Use only supplied Cognito/API endpoints; surface missing backend routes instead of bypassing authorization.

## Review Focus

- OAuth callback rejects missing/mismatched state and does not retain the authorization code in the URL.
- Refresh uses the refresh token and preserves rotation responses.
- API requests send the access token, never the ID token.
- API request bodies omit tenant identity; list and record mappings handle the backend's snake_case fields.
- Protected routes and API requests remain protected after logout or token expiry.

---

### Task 1: Cognito Managed Login PKCE

**Files:** Modify `js/config.js`, `js/auth.js`, `js/app.js`; add `tests/cognito-auth.test.mjs`.

- [ ] Verify S256 challenge and authorization URL with the built-in test runner.
- [ ] Add callback, token exchange, state validation, session refresh, signup, password reset, and logout.
- [ ] Route callback completion into existing dashboard/company loading.

### Task 2: API Gateway paths and tenant-safe models

**Files:** Modify `js/services/api.js`, `js/app.js`.

- [ ] Switch profile operations to `/companies/me` and use supplied REST paths.
- [ ] Normalize backend record fields at the service boundary.
- [ ] Ensure every protected request carries the Cognito access token and no request body includes `company_id`.
- [ ] Do not call undocumented unauthenticated endpoints.

### Task 3: Documentation and verification

**Files:** Update `README.md`.

- [ ] Document exact AWS values, callback URLs, scopes, and endpoint contracts.
- [ ] Run auth tests and syntax checks, then validate the localhost OAuth redirect/callback and protected-page behavior.
- [ ] Report anything requiring live credentials or backend route confirmation.
