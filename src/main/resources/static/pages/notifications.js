(function () {
  if (!getToken()) { redirectToLogin(); return; }

  var authStatus = document.getElementById("authStatus");
  if (authStatus) authStatus.textContent = "Signed in: " + decodeJwtUsername(getToken());
  var adminLink = document.getElementById("adminNavLink");
  if (adminLink && decodeJwtRole(getToken()) === "ADMIN") adminLink.hidden = false;
  document.getElementById("btnLogout").addEventListener("click", function () { clearToken(); redirectToLogin(); });

  /* ── Toast ── */
  function showToast(msg, kind) {
    var c = document.getElementById("toastContainer");
    if (!c) return;
    var t = document.createElement("div");
    t.className = "toast toast--" + (kind || "ok");
    t.innerHTML = '<i class="fa-solid fa-' + (kind === "err" ? "circle-xmark" : "circle-check") + '"></i> ' + msg;
    c.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("toast--show"); });
    setTimeout(function () { t.classList.remove("toast--show"); setTimeout(function () { t.remove(); }, 350); }, 3500);
  }

  /* ── Auto-save indicator ── */
  var saveTimer = null;
  function scheduleAutoSave() {
    var ind = document.getElementById("autoSaveIndicator");
    if (ind) ind.textContent = "Unsaved changes…";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { savePrefs(true); }, 1200);
  }

  /* ── Status bar ── */
  function renderStatusBar(prefs) {
    var bar = document.getElementById("notifStatusBar");
    if (!bar) return;
    var items = [
      { icon: "fa-bell-ring",     label: "In-app",  on: true,                    color: "#1d4ed8", bg: "#dbeafe" },
      { icon: "fa-envelope",      label: "Email",   on: prefs.notifEmailEnabled, color: "#15803d", bg: "#dcfce7" },
      { icon: "fa-mobile-screen", label: "SMS",     on: prefs.notifSmsEnabled,   color: "#be185d", bg: "#fce7f3" },
      { icon: "fa-desktop",       label: "Browser", on: typeof Notification !== "undefined" && Notification.permission === "granted", color: "#a16207", bg: "#fef9c3" }
    ];
    bar.innerHTML = items.map(function (item) {
      return '<div style="display:flex;align-items:center;gap:5px;background:' + (item.on ? item.bg : "#f1f5f9") + ';border:1px solid ' + (item.on ? "rgba(0,0,0,.08)" : "#e2e8f0") + ';border-radius:999px;padding:5px 12px;font-size:12px;font-weight:700;color:' + (item.on ? item.color : "#94a3b8") + ';transition:all .2s">'
        + '<i class="fa-solid ' + item.icon + '"></i> ' + item.label
        + ' <span style="font-size:10px;opacity:.8">' + (item.on ? "✓" : "✗") + '</span></div>';
    }).join("");
  }

  /* ── Browser permission ── */
  function updateBrowserBtn() {
    var btn    = document.getElementById("btnBrowserPerm");
    var label  = document.getElementById("browserPermLabel");
    var status = document.getElementById("browserPermStatus");
    if (!btn || !label) return;
    if (!("Notification" in window)) {
      label.textContent = "Not supported";
      btn.disabled = true;
      return;
    }
    var perm = Notification.permission;
    if (perm === "granted") {
      label.textContent = "Enabled";
      btn.style.color = "#15803d"; btn.style.borderColor = "#a7f3d0"; btn.disabled = true;
      if (status) status.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#16a34a;margin-right:3px"></i>Browser alerts are active';
    } else if (perm === "denied") {
      label.textContent = "Blocked";
      btn.style.color = "#991b1b"; btn.disabled = true;
      if (status) status.innerHTML = '<i class="fa-solid fa-circle-xmark" style="color:#dc2626;margin-right:3px"></i>Enable in browser settings → Site permissions';
    } else {
      label.textContent = "Enable";
      if (status) status.textContent = "Click to allow browser notifications";
    }
  }

  document.getElementById("btnBrowserPerm").addEventListener("click", function () {
    if (!("Notification" in window)) return;
    Notification.requestPermission().then(function () {
      updateBrowserBtn();
      renderStatusBar({ notifEmailEnabled: document.getElementById("notifEmail").checked, notifSmsEnabled: document.getElementById("notifSms").checked });
      if (Notification.permission === "granted") showToast("Browser notifications enabled!", "ok");
    });
  });

  /* ── Test alarm ── */
  var testAlarmBtn = document.getElementById("btnTestAlarmHere");
  if (testAlarmBtn) {
    testAlarmBtn.addEventListener("click", function () {
      // Navigate to dashboard and trigger test alarm via URL param
      window.location.href = "/dashboard.html?testAlarm=1";
    });
  }

  /* ── Test email ── */
  document.getElementById("btnTestEmail").addEventListener("click", function () {
    var btn = this;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending…';
    apiFetch("/api/reminders/test-email", { method: "POST" })
      .then(function (r) { showToast(r.message || "Test email sent! Check your inbox.", "ok"); })
      .catch(function (e) { showToast(e.message || "Failed to send", "err"); })
      .finally(function () { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send test email'; });
  });

  /* ── Quiet hours preview + presets ── */
  function updateQuietPreview() {
    var start = document.getElementById("quietStart").value;
    var end   = document.getElementById("quietEnd").value;
    var el    = document.getElementById("quietPreview");
    if (!el) return;
    if (!start || !end) { el.textContent = ""; return; }
    el.innerHTML = '<i class="fa-solid fa-moon" style="margin-right:5px"></i>Quiet from <b>' + start + '</b> to <b>' + end + '</b>';
  }

  document.getElementById("quietStart").addEventListener("change", function () { updateQuietPreview(); scheduleAutoSave(); });
  document.getElementById("quietEnd").addEventListener("change", function () { updateQuietPreview(); scheduleAutoSave(); });

  document.querySelectorAll(".quiet-preset").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.getElementById("quietStart").value = btn.dataset.start;
      document.getElementById("quietEnd").value   = btn.dataset.end;
      updateQuietPreview();
      scheduleAutoSave();
    });
  });

  /* ── Toggle labels + auto-save ── */
  function syncToggle(checkboxId, labelId) {
    var cb = document.getElementById(checkboxId);
    var lb = document.getElementById(labelId);
    if (!cb || !lb) return;
    lb.textContent = cb.checked ? "On" : "Off";
    cb.addEventListener("change", function () {
      lb.textContent = cb.checked ? "On" : "Off";
      scheduleAutoSave();
    });
  }
  syncToggle("notifEmail", "emailLabel");
  syncToggle("notifSms", "smsLabel");

  /* ── Upcoming reminders ── */
  function loadUpcoming() {
    var hours = document.getElementById("upcomingHours").value || 4;
    var el = document.getElementById("upcomingPreview");
    if (el) el.innerHTML = '<p style="color:var(--u-muted);font-size:13px"><i class="fa-solid fa-spinner fa-spin"></i> Loading…</p>';
    apiFetch(API.remindersUpcoming + "?hours=" + hours, { method: "GET" })
      .then(function (items) {
        if (!el) return;
        if (!items || !items.length) {
          el.innerHTML = '<div style="text-align:center;padding:20px;color:var(--u-muted)">'
            + '<i class="fa-solid fa-check-circle" style="font-size:2rem;color:#16a34a;display:block;margin-bottom:8px"></i>'
            + '<div style="font-weight:700">All clear!</div>'
            + '<div style="font-size:12px">No reminders in the next ' + hours + ' hours.</div></div>';
          return;
        }
        el.innerHTML = items.map(function (m) {
          var times = (m.upcomingTimes || []).join(", ");
          return '<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--u-border)">'
            + '<div style="width:38px;height:38px;border-radius:10px;background:#f0f9ff;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid #bae6fd">'
            + '<i class="fa-solid fa-pills" style="color:#0891b2"></i></div>'
            + '<div style="flex:1">'
            + '<div style="font-size:14px;font-weight:700">' + escapeHtml(m.name) + '</div>'
            + '<div style="font-size:12px;color:var(--u-muted)">' + escapeHtml(m.dosage + " " + m.dosageUnit) + ' · ' + escapeHtml(m.frequency) + '</div>'
            + '</div>'
            + '<div style="text-align:right">'
            + '<div style="font-size:14px;font-weight:800;color:#0891b2">' + escapeHtml(times) + '</div>'
            + (m.isHighRisk ? '<span style="background:#fef2f2;color:#b91c1c;border-radius:999px;padding:1px 7px;font-size:10px;font-weight:700">HIGH RISK</span>' : '')
            + '</div>'
            + '</div>';
        }).join("")
          + '<p style="font-size:11px;color:var(--u-muted);margin:10px 0 0"><i class="fa-solid fa-info-circle" style="margin-right:4px"></i>Alarms fire automatically on the dashboard.</p>';
      })
      .catch(function () {
        if (el) el.innerHTML = '<p style="color:var(--u-muted);font-size:13px">Could not load upcoming reminders.</p>';
      });
  }

  document.getElementById("upcomingHours").addEventListener("change", loadUpcoming);
  document.getElementById("btnRefreshUpcoming").addEventListener("click", loadUpcoming);

  /* ── Notification history ── */
  function loadNotifHistory() {
    var el = document.getElementById("notifHistory");
    apiFetch(API.adminReminderLogs + "?limit=10", { method: "GET" })
      .then(function (logs) {
        if (!el) return;
        if (!logs || !logs.length) {
          el.innerHTML = '<p style="color:var(--u-muted);font-size:13px">No notifications sent yet.</p>';
          return;
        }
        el.innerHTML = logs.map(function (l) {
          var taken = l.taken;
          var dotColor = taken ? "#16a34a" : "#dc2626";
          var label = taken ? "Taken" : "Missed";
          var labelColor = taken ? "#065f46" : "#991b1b";
          var labelBg = taken ? "#ecfdf5" : "#fef2f2";
          var date = l.createdAt ? new Date(l.createdAt).toLocaleString() : "—";
          return '<div class="notif-log-item">'
            + '<div class="notif-log-dot" style="background:' + dotColor + '"></div>'
            + '<div style="flex:1">'
            + '<div style="font-size:13px;font-weight:700">' + escapeHtml(l.medicineName || "Medicine") + '</div>'
            + '<div style="font-size:11px;color:var(--u-muted)">' + escapeHtml(l.slotKey || "") + ' · ' + date + '</div>'
            + '</div>'
            + '<span style="background:' + labelBg + ';color:' + labelColor + ';border-radius:999px;padding:2px 8px;font-size:11px;font-weight:700">' + label + '</span>'
            + '</div>';
        }).join("");
      })
      .catch(function () {
        if (el) el.innerHTML = '<p style="color:var(--u-muted);font-size:13px">Could not load notification history.</p>';
      });
  }

  /* ── Save prefs ── */
  function savePrefs(auto) {
    var btn = document.getElementById("btnSaveNotif");
    var msgEl = document.getElementById("notifMsg");
    var ind = document.getElementById("autoSaveIndicator");
    if (!auto) { btn.setAttribute("aria-busy", "true"); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving…'; }
    var payload = {
      emailEnabled:    document.getElementById("notifEmail").checked,
      smsEnabled:      document.getElementById("notifSms").checked,
      quietHoursStart: document.getElementById("quietStart").value || "",
      quietHoursEnd:   document.getElementById("quietEnd").value   || ""
    };
    apiFetch(API.notifPrefs, { method: "PUT", body: JSON.stringify(payload) })
      .then(function () {
        if (auto) {
          if (ind) ind.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#16a34a;margin-right:3px"></i>Auto-saved';
          setTimeout(function () { if (ind) ind.textContent = ""; }, 2000);
        } else {
          showToast("Preferences saved!", "ok");
          msgEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> Saved.';
          msgEl.className = "user-msg user-msg--ok";
          setTimeout(function () { msgEl.innerHTML = ""; msgEl.className = "user-msg"; }, 3000);
        }
        renderStatusBar({ notifEmailEnabled: payload.emailEnabled, notifSmsEnabled: payload.smsEnabled });
      })
      .catch(function (e) {
        if (ind) ind.textContent = "";
        if (!auto) { msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark"></i> ' + (e.message || "Failed"); msgEl.className = "user-msg user-msg--err"; }
      })
      .finally(function () {
        if (!auto) { btn.removeAttribute("aria-busy"); btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save preferences'; }
      });
  }

  document.getElementById("btnSaveNotif").addEventListener("click", function () { savePrefs(false); });

  /* ── Load prefs ── */
  apiFetch(API.notifPrefs, { method: "GET" })
    .then(function (p) {
      document.getElementById("notifEmail").checked = Boolean(p.notifEmailEnabled);
      document.getElementById("notifSms").checked   = Boolean(p.notifSmsEnabled);
      document.getElementById("quietStart").value   = p.quietHoursStart || "";
      document.getElementById("quietEnd").value     = p.quietHoursEnd   || "";
      syncToggle("notifEmail", "emailLabel");
      syncToggle("notifSms", "smsLabel");
      updateQuietPreview();
      renderStatusBar(p);
    })
    .catch(function () {});

  updateBrowserBtn();
  loadUpcoming();
  loadNotifHistory();
})();
