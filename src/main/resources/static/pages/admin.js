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

  function renderUsers(rows) {
    allUsers = rows || [];
    applyUserFilter();
  }

  function applyUserFilter() {
    var q = (document.getElementById("adminUserSearch") || {}).value || "";
    var rows = q.trim()
      ? allUsers.filter(function (u) {
          var lq = q.toLowerCase();
          return (u.username || "").toLowerCase().indexOf(lq) !== -1
              || (u.email || "").toLowerCase().indexOf(lq) !== -1
              || (u.role || "").toLowerCase().indexOf(lq) !== -1;
        })
      : allUsers;
    var tb = document.getElementById("adminUserBody");
    tb.innerHTML = "";
    if (!rows.length) {
      var tr = document.createElement("tr");
      tr.className = "empty-state-row";
      tr.innerHTML = '<td colspan="7"><i class="fa-solid fa-users" aria-hidden="true"></i>' + (allUsers.length ? 'No users match your search.' : 'No users found.') + '</td>';
      tb.appendChild(tr);
      return;
    }
    rows.forEach(function (u) {
      var tr = document.createElement("tr");
      var role = u.role || "PATIENT";
      var ver = u.emailVerified ? '<i class="fa-solid fa-check" style="color:#059669"></i> Yes' : '<i class="fa-solid fa-minus" style="color:#94a3b8"></i> No';
      tr.innerHTML =
        "<td>" + escapeHtml(String(u.userId)) + "</td>" +
        "<td><strong>" + escapeHtml(u.username || "") + "</strong></td>" +
        "<td>" + escapeHtml(u.email || "") + "</td>" +
        '<td><span class="' + roleBadgeClass(role) + '"><i class="fa-solid fa-key" aria-hidden="true"></i> ' + escapeHtml(role) + "</span></td>" +
        "<td>" + escapeHtml(String(u.medicineCount != null ? u.medicineCount : 0)) + "</td>" +
        "<td>" + ver + "</td>" +
        "<td>" + formatDate(u.createdAt) + "</td>";
      tb.appendChild(tr);
    });
  }

  var searchEl = document.getElementById("adminUserSearch");
  if (searchEl) searchEl.addEventListener("input", applyUserFilter);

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
      tr.innerHTML = '<td colspan="5"><i class="fa-solid fa-bell-slash" aria-hidden="true"></i>No logs found.</td>';
      tb.appendChild(tr);
      return;
    }

    rows.forEach(function (l) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + escapeHtml(String(l.id)) + "</td>" +
        "<td><strong>" + escapeHtml(l.username || "") + "</strong></td>" +
        "<td>" + escapeHtml(l.medicineName || "") + "</td>" +
        "<td class=\"muted\">" + escapeHtml(l.slotKey || "") + "</td>" +
        "<td class=\"muted\">" + formatDate(l.createdAt) + "</td>";
      tb.appendChild(tr);
    });
  }

  function loadLogs() {
    var limitEl = document.getElementById("adminLogLimit");
    var limit = limitEl ? Number(limitEl.value || 50) : 50;
    if (!limit || limit < 1) limit = 50;
    if (limit > 500) limit = 500;

    showSkeletonRows("adminLogBody", 5);
    return apiFetch(API.adminReminderLogs + "?limit=" + encodeURIComponent(limit), { method: "GET" })
      .then(renderLogs);
  }

  function refreshAll() {
    var refreshBtn = document.getElementById("btnRefreshAll");
    showMsg('<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Loading…', "ok");
    setBtnLoading(refreshBtn, true);
    Promise.all([loadStats(), loadUsers(), loadLogs()])
      .then(function () {
        showMsg('<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Data updated.', "ok");
        setTimeout(function () { showMsg(""); }, 2500);
      })
      .catch(function (err) {
        showMsg('<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + (err.message || "Request failed"), "err");
        if (String(err.message || "").indexOf("403") !== -1 || String(err.message || "").indexOf("401") !== -1) {
          clearToken();
          redirectToLogin();
        }
      })
      .finally(function () {
        setBtnLoading(refreshBtn, false);
      });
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
    loadLogs()
      .catch(function (err) { showMsg('<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message, "err"); })
      .finally(function () { setBtnLoading(btn, false); });
  });

  refreshAll();
})();
