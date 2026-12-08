import { config, isDemo } from "../config.js";
import { getAccessToken } from "../auth.js";
export { registerCompany, loginCompany, logoutCompany } from "../auth.js";

const DATA_KEY = "uns_demo_data_v1";
export const loading = new Set();
export const demoLabel = isDemo ? "Demo data · local to this browser" : "Live AWS data";

export class ApiError extends Error {
  constructor(status, message, body) {
    super(message); this.name = "ApiError"; this.status = status; this.body = body;
    this.code = ({ 400: "bad_request", 401: "unauthorized", 403: "forbidden", 404: "not_found", 500: "server_error" })[status] || "request_error";
  }
}

const listItems = (payload) => Array.isArray(payload) ? payload : payload?.items || [];
const first = (...values) => values.find(value => value !== undefined && value !== null);
const confirmationStatus = subscriber => subscriber.confirmation_status || subscriber.subscription_status || "unknown";
export function getConfirmationLabel(subscriber) {
  return ({ confirmed: "Confirmed", pending_confirmation: "Awaiting confirmation", not_subscribed: "Not subscribed" })[confirmationStatus(subscriber)] || "Unknown";
}
const mapCompany = row => ({ ...row, id: first(row.company_id, row.id, row.sub), name: first(row.company_name, row.name, ""), email: first(row.email, row.email_address, "") });
const mapProject = row => ({ ...row, id: first(row.project_id, row.id), companyId: first(row.company_id, row.companyId), name: first(row.project_name, row.name, ""), snsTopicArn: first(row.sns_topic_arn, row.snsTopicArn) });
const mapSubscriber = row => ({ ...row, id: first(row.subscriber_id, row.id), projectId: first(row.project_id, row.projectId), status: confirmationStatus(row), createdAt: first(row.created_at, row.createdAt) });
const mapCampaign = row => ({ ...row, id: first(row.campaign_id, row.id), projectId: first(row.project_id, row.projectId), name: first(row.campaign_name, row.name, ""), createdAt: first(row.created_at, row.createdAt), published: first(row.messages_published, row.published, 0), delivered: first(row.notifications_delivered, row.delivered, 0), failed: first(row.notifications_failed, row.failed, 0) });
export const toProjectPayload = ({ name, description, status }) => ({ project_name: name, description, status });
export const toSubscriberPayload = ({ email, projectId }) => ({ email, project_id: projectId });
export const toCampaignPayload = ({ name, projectId, subject, body }) => ({ campaign_name: name, project_id: projectId, subject, body });

const id = (prefix) => `${prefix}_${crypto.randomUUID()}`;
const seed = () => ({
  company: { id: "co_demo_001", name: "Northstar Labs", email: "team@northstar.example", preferences: { campaignReports: true, deliveryAlerts: true } },
  projects: [
    { id: "prj_product", companyId: "co_demo_001", name: "Product Updates", description: "Release notes and product news", status: "active", snsTopicArn: "arn:aws:sns:demo:topic/product-updates" },
    { id: "prj_customers", companyId: "co_demo_001", name: "Customer Letter", description: "Monthly customer newsletter", status: "active", snsTopicArn: "arn:aws:sns:demo:topic/customer-letter" },
  ],
  subscribers: [
    { id: "sub_001", companyId: "co_demo_001", projectId: "prj_product", email: "alex@example.com", status: "confirmed", createdAt: "2026-11-26T10:00:00Z" },
    { id: "sub_002", companyId: "co_demo_001", projectId: "prj_customers", email: "sam@example.com", status: "pending", createdAt: "2026-11-28T10:00:00Z" },
    { id: "sub_003", companyId: "co_demo_001", projectId: "prj_product", email: "lee@example.com", status: "confirmed", createdAt: "2026-12-01T10:00:00Z" },
  ],
  campaigns: [
    { id: "cmp_001", companyId: "co_demo_001", projectId: "prj_product", name: "November product notes", subject: "What’s new in November", body: "A few things we shipped this month…", status: "demo delivered", published: 1240, delivered: 1217, failed: 23, createdAt: "2026-11-28T12:00:00Z" },
    { id: "cmp_002", companyId: "co_demo_001", projectId: "prj_customers", name: "A note from the team", subject: "The December letter", body: "Thank you for being with us.", status: "draft", published: 0, delivered: 0, failed: 0, createdAt: "2026-12-03T09:00:00Z" },
  ],
  apiKeys: [],
});
function db() {
  if (!isDemo) throw new Error("Demo storage is unavailable in AWS mode.");
  let value = JSON.parse(localStorage.getItem(DATA_KEY) || "null");
  if (!value) { value = seed(); localStorage.setItem(DATA_KEY, JSON.stringify(value)); }
  return value;
}
function save(value) { localStorage.setItem(DATA_KEY, JSON.stringify(value)); }

async function request(path, { method = "GET", body } = {}) {
  const token = await getAccessToken();
  if (!token) throw new ApiError(401, "Your session has expired. Please sign in again.");
  loading.add(path);
  try {
    const response = await fetch(`${config.apiBaseUrl.replace(/\/$/, "")}${path}`, {
      method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const payload = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, payload?.message || `Request failed (${response.status}).`, payload);
    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, "Could not reach the UNS API. Check your connection, API URL, and API Gateway CORS/preflight settings.", error);
  } finally { loading.delete(path); }
}
export async function getCompanyProfile() { if (!isDemo) return mapCompany(await request("/companies/me")); return db().company; }
export async function createCompanyProfile(name) { if (!isDemo) return mapCompany(await request("/companies/me", { method: "POST", body: { company_name: name } })); const d = db(); d.company.name = name; save(d); return d.company; }
export async function updateCompanyProfile(patch) { if (!isDemo) return mapCompany(await request("/companies/me", { method: "PATCH", body: { ...(patch.name === undefined ? {} : { company_name: patch.name }), ...(patch.preferences === undefined ? {} : { preferences: patch.preferences }) } })); const d = db(); d.company = { ...d.company, ...patch }; save(d); return d.company; }
export async function createProject(input) { if (!isDemo) return mapProject(await request("/projects", { method: "POST", body: toProjectPayload(input) })); const d = db(); const v = { ...input, id: id("prj"), companyId: d.company.id, status: input.status || "active", snsTopicArn: "Pending AWS setup" }; d.projects.push(v); save(d); return v; }
export async function getProjects() { if (!isDemo) return listItems(await request("/projects")).map(mapProject); return db().projects; }
export async function getProject(projectId) { if (!isDemo) return mapProject(await request(`/projects/${encodeURIComponent(projectId)}`)); const project = db().projects.find(x => x.id === projectId); if (!project) throw new ApiError(404, "Project not found."); return project; }
export async function updateProject(projectId, patch) { if (!isDemo) return mapProject(await request(`/projects/${encodeURIComponent(projectId)}`, { method: "PATCH", body: toProjectPayload(patch) })); const d = db(); const i = d.projects.findIndex(x => x.id === projectId); if (i < 0) throw new ApiError(404, "Project not found."); d.projects[i] = { ...d.projects[i], ...patch }; save(d); return d.projects[i]; }
export async function deleteProject(projectId) { if (!isDemo) return request(`/projects/${encodeURIComponent(projectId)}`, { method: "DELETE" }); const d = db(); if (d.subscribers.some(x => x.projectId === projectId) || d.campaigns.some(x => x.projectId === projectId)) throw new ApiError(409, "Remove this project’s subscribers and campaigns first."); d.projects = d.projects.filter(x => x.id !== projectId); save(d); return true; }
export async function getApiKeys() { if (!isDemo) return []; return db().apiKeys.map(({ value, ...key }) => key); }
export async function generateApiKey() { if (!isDemo) throw new ApiError(501, "API key management is not included in the supplied API Gateway routes."); const d = db(); const v = { id: id("key"), companyId: d.company.id, label: "Demo key", createdAt: new Date().toISOString(), value: `uns_demo_${crypto.randomUUID().replaceAll("-", "")}` }; d.apiKeys.push(v); save(d); return v; }
export async function revokeApiKey(keyId) { if (!isDemo) throw new ApiError(501, "API key management is not included in the supplied API Gateway routes."); const d = db(); d.apiKeys = d.apiKeys.filter(key => key.id !== keyId); save(d); return true; }
export async function getSubscribers(projectId) { if (!isDemo) { const query = projectId ? `?project_id=${encodeURIComponent(projectId)}` : ""; return listItems(await request(`/subscribers${query}`)).map(mapSubscriber); } return db().subscribers.filter(x => !projectId || x.projectId === projectId).map(row => { const status = row.confirmation_status || row.subscription_status || (row.status === "pending" ? "pending_confirmation" : row.status) || "unknown"; return { ...row, status, confirmation_status: status }; }); }
export async function addSubscriber(input) { if (!isDemo) return mapSubscriber(await request("/subscribers", { method: "POST", body: toSubscriberPayload(input) })); const d = db(); if (d.subscribers.some(x => x.projectId === input.projectId && x.email.toLowerCase() === input.email.toLowerCase())) throw new ApiError(409, "This subscriber is already on the project."); const v = { ...input, id: id("sub"), companyId: d.company.id, status: "pending_confirmation", confirmation_status: "pending_confirmation", createdAt: new Date().toISOString() }; d.subscribers.push(v); save(d); return v; }
export async function subscribeProject(input) { return addSubscriber(input); }
export async function removeSubscriber(subscriberId) { if (!isDemo) return request(`/subscribers/${encodeURIComponent(subscriberId)}`, { method: "DELETE" }); const d = db(); d.subscribers = d.subscribers.filter(x => x.id !== subscriberId); save(d); return true; }
export async function createCampaign(input) { if (!isDemo) return mapCampaign(await request("/campaigns", { method: "POST", body: toCampaignPayload(input) })); const d = db(); const v = { ...input, id: id("cmp"), companyId: d.company.id, status: "draft", published: 0, delivered: 0, failed: 0, createdAt: new Date().toISOString() }; d.campaigns.unshift(v); save(d); return v; }
export async function updateCampaign(campaignId, patch) { if (!isDemo) return mapCampaign(await request(`/campaigns/${encodeURIComponent(campaignId)}`, { method: "PATCH", body: { ...(patch.name === undefined ? {} : { campaign_name: patch.name }), ...(patch.projectId === undefined ? {} : { project_id: patch.projectId }), ...(patch.subject === undefined ? {} : { subject: patch.subject }), ...(patch.body === undefined ? {} : { body: patch.body }), ...(patch.status === undefined ? {} : { status: patch.status }) } })); const d = db(); const i = d.campaigns.findIndex(x => x.id === campaignId); if (i < 0) throw new ApiError(404, "Campaign not found."); d.campaigns[i] = { ...d.campaigns[i], ...patch }; save(d); return d.campaigns[i]; }
export async function deleteCampaign(campaignId) { if (!isDemo) return request(`/campaigns/${encodeURIComponent(campaignId)}`, { method: "DELETE" }); const d = db(); d.campaigns = d.campaigns.filter(x => x.id !== campaignId); save(d); return true; }
export async function publishCampaign(campaignId) { if (!isDemo) return updateCampaign(campaignId, { status: "published" }); const d = db(); const campaign = d.campaigns.find(x => x.id === campaignId); if (!campaign) throw new ApiError(404, "Campaign not found."); const audience = d.subscribers.filter(x => x.projectId === campaign.projectId && x.status === "confirmed").length; campaign.status = "demo published"; campaign.published = audience; campaign.delivered = 0; campaign.failed = 0; save(d); return campaign; }
export async function getCampaignHistory() { if (!isDemo) return listItems(await request("/campaigns")).map(mapCampaign); return db().campaigns; }
export async function getAnalytics(range = "30d", projectId) { if (!isDemo) { const params = new URLSearchParams({ range, ...(projectId ? { project_id: projectId } : {}) }); const m = await request(`/analytics?${params}`); return { ...m, messagesPublished: first(m.NumberOfMessagesPublished, m.number_of_messages_published, m.messagesPublished, 0), notificationsDelivered: first(m.NumberOfNotificationsDelivered, m.number_of_notifications_delivered, m.notificationsDelivered, 0), notificationsFailed: first(m.NumberOfNotificationsFailed, m.number_of_notifications_failed, m.notificationsFailed, 0) }; } const d = db(); const campaigns = d.campaigns.filter(c => !projectId || c.projectId === projectId); const published = campaigns.reduce((s, x) => s + x.published, 0); const delivered = campaigns.reduce((s, x) => s + x.delivered, 0); const failed = campaigns.reduce((s, x) => s + x.failed, 0); return { source: "demo", companyId: d.company.id, projectId, range, messagesPublished: published, notificationsDelivered: delivered, notificationsFailed: failed, deliverySuccessPercentage: published ? +(delivered / published * 100).toFixed(1) : 0, subscriberGrowth: d.subscribers.filter(s => !projectId || s.projectId === projectId).length, deliveryTrend: [78, 88, 83, 94, 91, 98, 96].map((v, i) => ({ date: `Day ${i + 1}`, published: v + 4, delivered: v })) }; }

// API contract smoke check used by the app's browser diagnostics.
export const apiMethods = [getCompanyProfile, createCompanyProfile, updateCompanyProfile, createProject, getProject, getProjects, updateProject, deleteProject, getApiKeys, generateApiKey, revokeApiKey, getSubscribers, addSubscriber, subscribeProject, removeSubscriber, createCampaign, updateCampaign, deleteCampaign, publishCampaign, getCampaignHistory, getAnalytics];
