(function () {
  var token = getToken();
  if (!token) {
    redirectToLogin();
    return;
  }
  if (decodeJwtRole(token) !== "ADMIN") {
    window.location.href = "/dashboard.html";
    return;
  }

  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) { btn.setAttribute("aria-busy", "true"); btn.disabled = true; }
    else { btn.removeAttribute("aria-busy"); btn.disabled = false; }
  }

  function showToast(msg, kind) {
    var c = document.getElementById("adminToast");
    if (!c) return;
    var t = document.createElement("div");
    t.style.cssText = "padding:10px 16px;border-radius:8px;font-size:13px;font-weight:700;box-shadow:0 4px 16px rgba(0,0,0,.15);opacity:0;transform:translateY(10px);transition:opacity .2s,transform .2s;pointer-events:auto;max-width:320px;"
      + (kind === "err" ? "background:#fef2f2;color:#991b1b;border:1px solid #fecaca" : "background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0");
    t.textContent = msg;
    c.appendChild(t);
    requestAnimationFrame(function () { t.style.opacity = "1"; t.style.transform = "translateY(0)"; });
    setTimeout(function () { t.style.opacity = "0"; setTimeout(function () { t.remove(); }, 300); }, 3000);
  }

  function showMsg(text, kind) {
    var el = document.getElementById("adminMsg");
    if (!el) return;
    if (!text) {
      el.hidden = true;
      el.innerHTML = "";
      el.className = "admin-msg";
      return;
    }
    el.hidden = false;
    el.innerHTML = text;
    el.className = "admin-msg admin-msg--" + (kind || "ok");
  }

  function showSkeletonRows(tbodyId, cols) {
    var tb = document.getElementById(tbodyId);
    if (!tb) return;
    tb.innerHTML = "";
    for (var i = 0; i < 4; i++) {
      var tr = document.createElement("tr");
      tr.className = "skeleton-row";
      var cells = "";
      for (var c = 0; c < cols; c++) {
        var w = [30, 60, 70, 40, 50, 35, 55][c % 7];
        cells += '<td><span class="skeleton-cell" style="width:' + w + '%"></span></td>';
      }
      tr.innerHTML = cells;
      tb.appendChild(tr);
    }
  }

  function setStatLoading() {
    ["statUsers","statMedicines","statPatients","statCaregivers","statAdmins","statVerified"].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.className = "admin-stat__value loading";
    });
  }

  function clearStatLoading() {
    ["statUsers","statMedicines","statPatients","statCaregivers","statAdmins","statVerified"].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.className = "admin-stat__value";
    });
  }

  function roleBadgeClass(role) {
    if (role === "ADMIN") return "admin-badge admin-badge--admin";
    if (role === "CAREGIVER") return "admin-badge admin-badge--caregiver";
    return "admin-badge admin-badge--patient";
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return escapeHtml(String(iso));
      return escapeHtml(d.toLocaleString());
    } catch (e) {
      return "—";
    }
  }

  function loadStats() {
    setStatLoading();
    return apiFetch(API.adminStats, { method: "GET" })
      .then(function (s) {
        clearStatLoading();
        document.getElementById("statUsers").textContent = s.totalUsers;
        document.getElementById("statMedicines").textContent = s.totalMedicines;
        document.getElementById("statPatients").textContent = s.patientCount;
        document.getElementById("statCaregivers").textContent = s.caregiverCount;
        document.getElementById("statAdmins").textContent = s.adminCount;
        document.getElementById("statVerified").textContent = s.verifiedEmailCount;
      });
  }

  var allUsers = [];
  var currentLogPage = 0;
  var currentLogs = [];

  /* ── System health ── */
  function loadHealth() {
    return apiFetch("/api/admin/health", { method: "GET" })
      .then(function (h) {
        var el = function(id) { return document.getElementById(id); };
        if (el("healthReminders")) el("healthReminders").textContent = h.remindersToday;
        if (el("healthTaken"))     el("healthTaken").textContent     = h.takenToday;
        if (el("healthAdherence")) el("healthAdherence").textContent = h.adherenceToday + "%";
        if (el("healthServerTime")) el("healthServerTime").textContent = "Server: " + (h.serverTime || "").slice(0,16).replace("T"," ");
      }).catch(function () {});
  }

  /* ── Announcement ── */
  function loadAnnouncement() {
    fetch("/api/admin/announcement")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var banner = document.getElementById("announcementBanner");
        var text   = document.getElementById("announcementText");
        var input  = document.getElementById("announcementInput");
        if (d.announcement && d.announcement.trim()) {
          if (text)   text.textContent = d.announcement;
          if (banner) { banner.style.display = "flex"; }
          if (input)  input.value = d.announcement;
        } else {
          if (banner) banner.style.display = "none";
          if (input && !input.value) input.value = "";
        }
      }).catch(function () {});
  }

  var sendAnnouncementBtn = document.getElementById("btnSendAnnouncement");
  if (sendAnnouncementBtn) {
    sendAnnouncementBtn.addEventListener("click", function () {
      var msg = (document.getElementById("announcementInput") || {}).value || "";
      apiFetch("/api/admin/announcement", { method: "POST", body: JSON.stringify({ message: msg }) })
        .then(function () { showToast("Announcement saved!", "ok"); loadAnnouncement(); })
        .catch(function (e) { showToast(e.message || "Failed", "err"); });
    });
  }
  var clearAnnouncementBtn = document.getElementById("btnClearAnnouncement");
  if (clearAnnouncementBtn) {
    clearAnnouncementBtn.addEventListener("click", function () {
      apiFetch("/api/admin/announcement", { method: "POST", body: JSON.stringify({ message: "" }) })
        .then(function () {
          showToast("Announcement cleared.", "ok");
          var banner = document.getElementById("announcementBanner");
          if (banner) banner.style.display = "none";
          var input = document.getElementById("announcementInput");
          if (input) input.value = "";
        }).catch(function (e) { showToast(e.message || "Failed", "err"); });
    });
  }

  /* ── User detail modal ── */
  function openUserDetail(userId) {
    var modal = document.getElementById("userDetailModal");
    var body  = document.getElementById("modalBody");
    var nameEl = document.getElementById("modalUsername");
    if (!modal || !body) return;
    modal.style.display = "flex";
    body.innerHTML = '<p style="color:#64748b;padding:20px 0;text-align:center"><i class="fa-solid fa-spinner fa-spin"></i> Loading…</p>';
    apiFetch("/api/admin/users/" + userId, { method: "GET" })
      .then(function (d) {
        if (nameEl) nameEl.textContent = d.username;
        var adh = Math.round(d.activeDaysLast7 / 7 * 100);
        var adhColor = adh >= 80 ? "#065f46" : adh >= 50 ? "#92400e" : "#991b1b";
        var medsHtml = (d.medicines || []).map(function (m) {
          return '<div style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px">'
            + '<strong>' + escapeHtml(m.name) + '</strong> — ' + escapeHtml(m.dosage)
            + ' <span style="color:#64748b">(' + escapeHtml(m.frequency) + ')</span>'
            + (m.isHighRisk ? ' <span style="background:#fef2f2;color:#b91c1c;border-radius:4px;padding:1px 6px;font-size:11px;font-weight:700">HIGH RISK</span>' : '')
            + '</div>';
        }).join("") || '<p style="color:#94a3b8;font-size:13px">No medicines.</p>';
        body.innerHTML =
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">'
          + stat("Email", escapeHtml(d.email))
          + stat("Role", escapeHtml(d.role))
          + stat("Medicines", d.medicineCount)
          + stat("Total doses taken", d.totalTaken)
          + stat("7-day adherence", '<span style="color:' + adhColor + ';font-weight:800">' + adh + '%</span>')
          + stat("Active days (7d)", d.activeDaysLast7 + " / 7")
          + stat("Email verified", d.emailVerified ? "✓ Yes" : "✗ No")
          + stat("Joined", formatDate(d.createdAt))
          + '</div>'
          + '<h3 style="font-size:13px;font-weight:800;color:#0f2744;margin:0 0 8px">Medicines</h3>'
          + medsHtml;
      })
      .catch(function (e) { body.innerHTML = '<p style="color:#991b1b">' + (e.message || "Failed") + '</p>'; });
  }

  function stat(label, value) {
    return '<div style="background:#f8fafc;border-radius:8px;padding:10px 12px">'
      + '<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">' + label + '</div>'
      + '<div style="font-size:14px;font-weight:700;color:#0f172a">' + value + '</div>'
      + '</div>';
  }

  var closeModalBtn = document.getElementById("btnCloseModal");
  if (closeModalBtn) closeModalBtn.addEventListener("click", function () {
    document.getElementById("userDetailModal").style.display = "none";
  });
  var modal = document.getElementById("userDetailModal");
  if (modal) modal.addEventListener("click", function (e) {
    if (e.target === modal) modal.style.display = "none";
  });

  /* ── Users table ── */
  function renderUsers(rows) {
    allUsers = rows || [];
    applyUserFilter();
  }

  function applyUserFilter() {
    var q    = (document.getElementById("adminUserSearch") || {}).value || "";
    var role = (document.getElementById("adminRoleFilter") || {}).value || "";
    var rows = allUsers.filter(function (u) {
      var matchQ = !q.trim() ||
        (u.username || "").toLowerCase().indexOf(q.toLowerCase()) !== -1 ||
        (u.email    || "").toLowerCase().indexOf(q.toLowerCase()) !== -1;
      var matchRole = !role || (u.role || "") === role;
      return matchQ && matchRole;
    });
    var tb = document.getElementById("adminUserBody");
    tb.innerHTML = "";
    if (!rows.length) {
      var tr = document.createElement("tr");
      tr.className = "empty-state-row";
      tr.innerHTML = '<td colspan="9"><i class="fa-solid fa-users" aria-hidden="true"></i>' + (allUsers.length ? 'No users match.' : 'No users found.') + '</td>';
      tb.appendChild(tr);
      return;
    }
    rows.forEach(function (u) {
      var tr = document.createElement("tr");
      var role = u.role || "PATIENT";
      var ver = u.emailVerified ? '<i class="fa-solid fa-check" style="color:#059669"></i>' : '<i class="fa-solid fa-minus" style="color:#94a3b8"></i>';
      var adh = u.adherence7d || 0;
      var adhColor = adh >= 80 ? "#065f46" : adh >= 50 ? "#92400e" : "#991b1b";
      var adhBg    = adh >= 80 ? "#ecfdf5" : adh >= 50 ? "#fffbeb" : "#fef2f2";

      var roleSelect = '<select class="admin-role-select" data-uid="' + u.userId + '">'
        + ['PATIENT','CAREGIVER','ADMIN'].map(function(r) {
            return '<option value="' + r + '"' + (r === role ? ' selected' : '') + '>' + r + '</option>';
          }).join('') + '</select>';

      var actions =
        '<button class="admin-btn admin-btn--sm admin-btn--ghost btn-view-user" data-uid="' + u.userId + '" title="View details"><i class="fa-solid fa-eye"></i></button> '
        + '<button class="admin-btn admin-btn--sm admin-btn--ghost btn-toggle-verify" data-uid="' + u.userId + '" title="Toggle verified"><i class="fa-solid fa-envelope"></i></button> '
        + '<button class="admin-btn admin-btn--sm admin-btn--danger btn-delete-user" data-uid="' + u.userId + '" data-name="' + escapeHtml(u.username) + '" title="Delete"><i class="fa-solid fa-trash"></i></button>';

      tr.innerHTML =
        "<td>" + escapeHtml(String(u.userId)) + "</td>" +
        "<td><strong style='cursor:pointer;color:#0891b2' class='btn-view-user' data-uid='" + u.userId + "'>" + escapeHtml(u.username || "") + "</strong></td>" +
        "<td>" + escapeHtml(u.email || "") + "</td>" +
        "<td>" + roleSelect + "</td>" +
        "<td>" + escapeHtml(String(u.medicineCount || 0)) + "</td>" +
        "<td>" + ver + "</td>" +
        "<td>" + formatDate(u.createdAt) + "</td>" +
        '<td><span style="background:' + adhBg + ';color:' + adhColor + ';border-radius:6px;padding:2px 8px;font-size:12px;font-weight:800">' + adh + '%</span></td>' +
        "<td class='table-actions'>" + actions + "</td>";
      tb.appendChild(tr);
    });

    tb.querySelectorAll(".admin-role-select").forEach(function (sel) {
      sel.addEventListener("change", function () {
        apiFetch("/api/admin/users/" + sel.dataset.uid + "/role", { method: "PUT", body: JSON.stringify({ role: sel.value }) })
          .then(function () { showToast("Role updated", "ok"); loadStats(); })
          .catch(function (e) { showToast(e.message || "Failed", "err"); });
      });
    });
    tb.querySelectorAll(".btn-view-user").forEach(function (btn) {
      btn.addEventListener("click", function () { openUserDetail(Number(btn.dataset.uid)); });
    });
    tb.querySelectorAll(".btn-toggle-verify").forEach(function (btn) {
      btn.addEventListener("click", function () {
        apiFetch("/api/admin/users/" + btn.dataset.uid + "/verify-email", { method: "PUT", body: "{}" })
          .then(function (r) { showToast("Verified: " + r.emailVerified, "ok"); loadUsers(); })
          .catch(function (e) { showToast(e.message || "Failed", "err"); });
      });
    });
    tb.querySelectorAll(".btn-delete-user").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!confirm("Delete \"" + btn.dataset.name + "\" and ALL their data?")) return;
        apiFetch("/api/admin/users/" + btn.dataset.uid, { method: "DELETE" })
          .then(function () { showToast("User deleted.", "ok"); loadUsers(); loadStats(); })
          .catch(function (e) { showToast(e.message || "Failed", "err"); });
      });
    });
  }

  var searchEl = document.getElementById("adminUserSearch");
  if (searchEl) searchEl.addEventListener("input", applyUserFilter);
  var roleFilterEl = document.getElementById("adminRoleFilter");
  if (roleFilterEl) roleFilterEl.addEventListener("change", applyUserFilter);

  function loadUsers() {
    showSkeletonRows("adminUserBody", 7);
    return apiFetch(API.adminUsers, { method: "GET" })
      .then(renderUsers);
  }

  function renderLogs(rows) {
    var tb = document.getElementById("adminLogBody");
    tb.innerHTML = "";
    if (!rows || rows.length === 0) {
      var tr = document.createElement("tr");
      tr.className = "empty-state-row";
      tr.innerHTML = '<td colspan="6"><i class="fa-solid fa-bell-slash" aria-hidden="true"></i>No logs found.</td>';
      tb.appendChild(tr);
      updateLogSummary(0, 0);
      return;
    }

    var takenCount = rows.filter(function (l) { return l.taken; }).length;
    updateLogSummary(takenCount, rows.length);

    rows.forEach(function (l) {
      var tr = document.createElement("tr");
      var statusBadge = l.taken
        ? '<span style="background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700"><i class="fa-solid fa-check" style="margin-right:3px"></i>Taken</span>'
        : '<span style="background:#fef2f2;color:#991b1b;border:1px solid #fecaca;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700"><i class="fa-solid fa-xmark" style="margin-right:3px"></i>Missed</span>';

      if (l.taken) tr.style.background = "rgba(22,163,74,.04)";
      else         tr.style.background = "rgba(220,38,38,.03)";

      tr.innerHTML =
        "<td>" + escapeHtml(String(l.id)) + "</td>" +
        "<td><strong>" + escapeHtml(l.username || "") + "</strong></td>" +
        "<td>" + escapeHtml(l.medicineName || "") + "</td>" +
        "<td class='muted'>" + escapeHtml(l.slotKey || "") + "</td>" +
        "<td>" + statusBadge + "</td>" +
        "<td class='muted'>" + formatDate(l.createdAt) + "</td>";
      tb.appendChild(tr);
    });
  }

  function updateLogSummary(taken, total) {
    var el = document.getElementById("logSummary");
    if (!el) return;
    var missed = total - taken;
    var pct = total === 0 ? 0 : Math.round(taken / total * 100);
    var color = pct >= 80 ? "#065f46" : pct >= 50 ? "#92400e" : "#991b1b";
    var bg    = pct >= 80 ? "#ecfdf5" : pct >= 50 ? "#fffbeb" : "#fef2f2";
    el.innerHTML =
      '<span style="background:' + bg + ';color:' + color + ';border-radius:8px;padding:6px 14px;font-size:13px;font-weight:700;margin-right:8px">'
      + '<i class="fa-solid fa-chart-pie" style="margin-right:5px"></i>' + pct + '% adherence</span>'
      + '<span style="color:#065f46;font-size:13px;font-weight:600;margin-right:8px"><i class="fa-solid fa-check" style="margin-right:3px"></i>' + taken + ' taken</span>'
      + '<span style="color:#991b1b;font-size:13px;font-weight:600"><i class="fa-solid fa-xmark" style="margin-right:3px"></i>' + missed + ' missed</span>';
  }

  function loadLogs(page) {
    currentLogPage = page !== undefined ? page : currentLogPage;
    var limitEl  = document.getElementById("adminLogLimit");
    var limit    = limitEl ? Number(limitEl.value || 50) : 50;
    var status   = (document.getElementById("logStatusFilter") || {}).value || "";
    var dateFrom = (document.getElementById("logDateFrom") || {}).value || "";
    var dateTo   = (document.getElementById("logDateTo")   || {}).value || "";
    if (!limit || limit < 1) limit = 50;
    if (limit > 500) limit = 500;

    var url = API.adminReminderLogs + "?limit=" + limit + "&page=" + currentLogPage;
    if (status)   url += "&status="   + encodeURIComponent(status);
    if (dateFrom) url += "&dateFrom=" + encodeURIComponent(dateFrom);
    if (dateTo)   url += "&dateTo="   + encodeURIComponent(dateTo);

    showSkeletonRows("adminLogBody", 6);
    return apiFetch(url, { method: "GET" })
      .then(function (rows) {
        currentLogs = rows || [];
        renderLogs(currentLogs);
        updatePagination();
      });
  }

  function updatePagination() {
    var label = document.getElementById("logPageLabel");
    if (label) label.textContent = "Page " + (currentLogPage + 1);
    var prev = document.getElementById("btnLogPrev");
    var next = document.getElementById("btnLogNext");
    if (prev) prev.disabled = currentLogPage === 0;
    var limitEl = document.getElementById("adminLogLimit");
    var limit = limitEl ? Number(limitEl.value || 50) : 50;
    if (next) next.disabled = currentLogs.length < limit;
  }

  /* ── CSV export ── */
  document.getElementById("btnExportCsv").addEventListener("click", function () {
    if (!currentLogs.length) { showToast("No logs to export.", "err"); return; }
    var rows = [["ID","User","Medicine","Slot","Status","Logged at"]];
    currentLogs.forEach(function (l) {
      rows.push([l.id, l.username, l.medicineName, l.slotKey, l.taken ? "Taken" : "Missed", l.createdAt || ""]);
    });
    var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g,'""') + '"'; }).join(","); }).join("\n");
    var blob = new Blob([csv], { type: "text/csv" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "reminder-logs-" + new Date().toISOString().slice(0,10) + ".csv";
    a.click();
    showToast("CSV downloaded!", "ok");
  });

  document.getElementById("btnLogPrev").addEventListener("click", function () { if (currentLogPage > 0) loadLogs(currentLogPage - 1); });
  document.getElementById("btnLogNext").addEventListener("click", function () { loadLogs(currentLogPage + 1); });

  var clearLogsBtn = document.getElementById("btnClearLogs");
  if (clearLogsBtn) {
    clearLogsBtn.addEventListener("click", function () {
      if (!confirm("Clear ALL reminder logs? This cannot be undone.")) return;
      apiFetch("/api/admin/reminder-logs", { method: "DELETE" })
        .then(function () { showToast("All logs cleared.", "ok"); loadLogs(0); })
        .catch(function (e) { showToast(e.message || "Failed", "err"); });
    });
  }

  function refreshAll() {
    var refreshBtn = document.getElementById("btnRefreshAll");
    showMsg('<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Loading…', "ok");
    setBtnLoading(refreshBtn, true);
    Promise.all([loadStats(), loadUsers(), loadLogs(0), loadHealth(), loadAnnouncement()])
      .then(function () {
        showMsg('<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Data updated.', "ok");
        setTimeout(function () { showMsg(""); }, 2500);
      })
      .catch(function (err) {
        showMsg('<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + (err.message || "Request failed"), "err");
        if (String(err.message || "").indexOf("403") !== -1 || String(err.message || "").indexOf("401") !== -1) {
          clearToken(); redirectToLogin();
        }
      })
      .finally(function () { setBtnLoading(refreshBtn, false); });
  }

  document.getElementById("btnLogout").addEventListener("click", function () {
    clearToken();
    redirectToLogin();
  });
  document.getElementById("btnRefreshAll").addEventListener("click", refreshAll);
  document.getElementById("btnRefreshUsers").addEventListener("click", function () {
    var btn = document.getElementById("btnRefreshUsers");
    setBtnLoading(btn, true);
    loadUsers()
      .catch(function (err) { showMsg('<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message, "err"); })
      .finally(function () { setBtnLoading(btn, false); });
  });
  document.getElementById("btnRefreshLogs").addEventListener("click", function () {
    var btn = document.getElementById("btnRefreshLogs");
    setBtnLoading(btn, true);
    loadLogs(0)
      .catch(function (err) { showMsg('<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message, "err"); })
      .finally(function () { setBtnLoading(btn, false); });
  });

  refreshAll();
})();
