# UNS AWS-Ready Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete static vanilla JavaScript SaaS frontend whose dashboard data and authentication can switch from isolated demo storage to Cognito and API Gateway by configuration.

**Architecture:** Static HTML pages share a CSS design system and a single page controller. All data operations use `js/services/api.js`; auth is isolated in `js/auth.js`; `js/config.js` chooses demo or AWS mode. AWS contracts and S3 deployment steps live in `README.md`.

**Tech Stack:** HTML5, CSS3, browser ES modules, Web Storage for demo mode only, Amazon Cognito Amplify Auth via browser ESM import in AWS mode.

**Spec:** `C:\Users\DEAPTAYAN\.codex\attachments\678c4d40-de21-4ae5-b27f-dcc8c3bd5ea9\Pasted text.txt` and the user's AWS integration requirements.

## Global Constraints

- Use only HTML5, CSS3, and vanilla JavaScript; no framework or backend.
- Every backend operation goes through `js/services/api.js`.
- Never ship credentials or company notification API secrets in browser code.
- Demo records are isolated from AWS mode and visibly marked.
- All entity relationships use stable IDs and explicit company/project IDs.
- Keep the site deployable as static files on Amazon S3.

## Review Focus

- Switching to AWS mode must stop reading/writing demo localStorage.
- Dashboard API requests must send a Cognito access token and handle HTTP errors.
- Cognito registration, verification, reset, and session restore must stay behind the auth module.
- Analytics must label SNS endpoint delivery metrics without implying inbox delivery or opens/clicks.
- Empty lists, invalid form data, and missing AWS configuration must produce usable UI feedback.

---

### Task 1: Shared configuration, authentication, and API boundary

**Files:** Create `js/config.js`, `js/auth.js`, `js/services/api.js`.

- [x] Add configurable demo/AWS mode and AWS endpoint/Cognito values.
- [x] Keep demo session and namespaced demo data separate from AWS mode.
- [x] Implement the specified API functions with token injection, loading/error behavior, and HTTP status mapping.
- [x] Connect AWS auth to Cognito Amplify Auth without coupling page scripts to it.

### Task 2: Static pages and reusable visual system

**Files:** Create the required HTML pages, `css/style.css`, `css/dashboard.css`, `css/responsive.css`, `js/app.js`.

- [x] Implement landing, auth, overview, projects, subscribers, campaigns, analytics, API integrations, settings, and public subscription pages.
- [x] Use one shared responsive shell for protected dashboard pages and visibly label demo data.
- [x] Route every interactive data operation through `api.js`; use stable IDs in forms and tables.

### Task 3: Integration documentation and verification

**Files:** Create `README.md` and a small browser self-check if needed.

- [x] Document AWS configuration values, API request/response shapes, Cognito wiring, and S3 deployment.
- [x] Check page links, forms, CRUD flows, auth gates, loading/errors, and mobile layout.
- [x] Check that AWS mode does not use demo localStorage and no direct `fetch()` exists outside the API service (the API page contains inert server-side examples).
