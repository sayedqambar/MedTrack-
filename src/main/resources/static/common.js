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
  adminStats: "/api/admin/stats",
  adminUsers: "/api/admin/users",
  adminReminderLogs: "/api/admin/reminder-logs",
  remindersUpcoming: "/api/reminders/upcoming",
  medicineTaken: "/api/medicines/taken",
  takenHistory: "/api/medicines/taken-history",
  adherence: "/api/medicines/adherence",
  userProfile: "/api/user/profile",
  changePassword: "/api/user/change-password",
  notifPrefs: "/api/user/notification-preferences",
  streak: "/api/user/streak",
  schedule: "/api/user/schedule",
  resendVerification: "/api/user/resend-verification",
  avatar: "/api/user/avatar",
};

function qs(sel) { return document.querySelector(sel); }
function getToken() { return localStorage.getItem("token"); }
function setToken(t) { localStorage.setItem("token", t); }
function clearToken() { localStorage.removeItem("token"); }

function setMsg(el, text, kind) {
  if (!el) return;
  el.innerHTML = text || "";
  // Support both old .msg and new .user-msg base classes
  var base = el.classList.contains("user-msg") ? "user-msg" : "msg";
  el.className = base + (kind ? " " + base + "--" + kind : "");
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

/** Role claim from JWT (e.g. ADMIN, PATIENT); empty if missing (legacy tokens). */
function decodeJwtRole(token) {
  try {
    var parts = token.split(".");
    var json = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return json.role || "";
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

function redirectToAdmin() {
  window.location.href = "/admin.html";
}

/** Debounce: delays fn execution until after `wait` ms of inactivity */
function debounce(fn, wait) {
  var timer;
  return function () {
    var ctx = this, args = arguments;
    clearTimeout(timer);
    timer = setTimeout(function () { fn.apply(ctx, args); }, wait);
  };
}

/**
 * apiFetch with optional retry on transient failures (network errors / 5xx).
 * retries: number of additional attempts (default 1), retryDelay: ms between attempts (default 800).
 */
async function apiFetchWithRetry(url, opts, retries, retryDelay) {
  retries = retries !== undefined ? retries : 1;
  retryDelay = retryDelay !== undefined ? retryDelay : 800;
  for (var attempt = 0; attempt <= retries; attempt++) {
    try {
      return await apiFetch(url, opts);
    } catch (err) {
      var isTransient = !err.message || err.message.indexOf("401") === -1;
      if (attempt < retries && isTransient) {
        await new Promise(function (r) { setTimeout(r, retryDelay * Math.pow(2, attempt)); });
      } else {
        throw err;
      }
    }
  }
}

/* ── Service Worker registration ── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function (err) {
      console.warn('SW registration failed:', err);
    });
  });
}
