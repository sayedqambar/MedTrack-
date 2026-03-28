const API = {
  disclaimer: "/api/disclaimer",
  register: "/api/auth/register",
  login: "/api/auth/login",
  forgotPassword: "/api/auth/forgot-password",
  validateResetToken: "/api/auth/validate-reset-token",
  resetPassword: "/api/auth/reset-password",
  medicines: "/api/medicines",
  remindersDueNow: "/api/reminders/due-now",
  requestOtp: "/api/auth/request-otp",
  verifyOtp: "/api/auth/verify-otp",
};

function qs(sel) { return document.querySelector(sel); }
function getToken() { return localStorage.getItem("token"); }
function setToken(t) { localStorage.setItem("token", t); }
function clearToken() { localStorage.removeItem("token"); }

function setMsg(el, text, kind) {
  if (!el) return;
  el.textContent = text || "";
  el.className = "msg" + (kind ? " msg--" + kind : "");
}

async function apiFetch(url, opts) {
  const headers = opts.headers ? { ...opts.headers } : {};
  headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers["Authorization"] = "Bearer " + token;

  const res = await fetch(url, { ...opts, headers });
  const contentType = res.headers.get("content-type") || "";
  const body = contentType.includes("application/json")
    ? await res.json().catch(function () { return {}; })
    : await res.text();
  if (!res.ok) {
    const msg = (body && body.message) ? body.message : (typeof body === "string" ? body : "HTTP " + res.status);
    throw new Error(msg);
  }
  return body;
}

function parseTimes(text) {
  return (text || "")
    .split(",")
    .map(function (s) { return s.trim(); })
    .filter(Boolean);
}

function decodeJwtUsername(token) {
  try {
    var parts = token.split(".");
    var payload = parts[1];
    var base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    var json = JSON.parse(atob(base64));
    return json.sub || "";
  } catch (e) {
    return "";
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function redirectToLogin() {
  window.location.href = "/login.html";
}

function redirectToDashboard() {
  window.location.href = "/dashboard.html";
}
