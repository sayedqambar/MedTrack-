(function () {
  if (!getToken()) { redirectToLogin(); return; }

  var authStatus = document.getElementById("authStatus");
  if (authStatus) authStatus.textContent = "Signed in: " + decodeJwtUsername(getToken());
  var adminLink = document.getElementById("adminNavLink");
  if (adminLink && decodeJwtRole(getToken()) === "ADMIN") adminLink.hidden = false;
  document.getElementById("btnLogout").addEventListener("click", function () { clearToken(); redirectToLogin(); });

  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) { btn.setAttribute("aria-busy", "true"); btn.disabled = true; }
    else { btn.removeAttribute("aria-busy"); btn.disabled = false; }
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
        var w = [70, 40, 55, 65][c % 4];
        cells += '<td><span class="skeleton-cell" style="width:' + w + '%"></span></td>';
      }
      tr.innerHTML = cells;
      tb.appendChild(tr);
    }
  }

  function setError(text) {
    var el = document.getElementById("historyMsg");
    if (!el) return;
    el.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + text;
    el.className = "msg msg--err";
  }

  function setOk(text) {
    var el = document.getElementById("historyMsg");
    if (!el) return;
    el.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> ' + text;
    el.className = "msg msg--ok";
  }

  function loadStreak() {
    apiFetch(API.streak, { method: "GET" })
      .then(function (s) {
        var cur = document.getElementById("streakCurrent");
        var lon = document.getElementById("streakLongest");
        var tot = document.getElementById("streakTotal");
        if (cur) cur.textContent = s.currentStreak + (s.currentStreak === 1 ? " day" : " days");
        if (lon) lon.textContent = s.longestStreak + (s.longestStreak === 1 ? " day" : " days");
        if (tot) tot.textContent = s.totalTaken;
      })
      .catch(function () {});
  }

  function render(rows) {
    var tb = document.getElementById("historyBody");
    tb.innerHTML = "";
    if (!rows || rows.length === 0) {
      var emptyTr = document.createElement("tr");
      emptyTr.className = "empty-state-row";
      emptyTr.innerHTML = '<td colspan="4"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i>No medicines marked as taken yet.</td>';
      tb.appendChild(emptyTr);
      return;
    }

    rows.forEach(function (x) {
      var risk = x.isHighRisk
        ? '<span class="tag tag--risk"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> HIGH RISK</span>'
        : '<span class="tag tag--safe"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> SAFE</span>';

      var slotKey = x.slotKey || "—";
      var takenAt = x.takenAt ? escapeHtml(new Date(x.takenAt).toLocaleString()) : "—";

      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + escapeHtml(x.medicineName || "") + "</strong>" +
          "<div class='muted' style='font-size:12px'>" + escapeHtml(String(x.dosage || "")) + " " + escapeHtml(x.dosageUnit || "") + " · " + escapeHtml(x.frequency || "") + "</div></td>" +
        "<td>" + risk + "</td>" +
        "<td class=\"muted\">" + escapeHtml(slotKey) + "</td>" +
        "<td class=\"muted\">" + takenAt + "</td>";
      tb.appendChild(tr);
    });
  }

  function loadHistory() {
    var limitEl = document.getElementById("historyLimit");
    var limit = limitEl ? Number(limitEl.value || 50) : 50;
    if (!limit || limit < 1) limit = 50;
    if (limit > 200) limit = 200;

    var msgEl = document.getElementById("historyMsg");
    var loadBtn = document.getElementById("btnLoadHistory");
    if (msgEl) {
      msgEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Loading…';
      msgEl.className = "msg";
    }
    setBtnLoading(loadBtn, true);
    showSkeletonRows("historyBody", 4);

    apiFetch(API.takenHistory + "?limit=" + encodeURIComponent(limit), { method: "GET" })
      .then(function (rows) {
        render(rows);
        if (rows && rows.length > 0) {
          setOk("Showing " + rows.length + " record" + (rows.length === 1 ? "" : "s") + ".");
        } else {
          var el = document.getElementById("historyMsg");
          if (el) { el.innerHTML = ""; el.className = "msg"; }
        }
      })
      .catch(function (e) {
        var msg = e.message || "Failed to load history.";
        setError(msg + " (check console for details)");
        console.error("[MedTrack] taken-history fetch failed:", e);
        if (msg.indexOf("401") !== -1) redirectToLogin();
      })
      .finally(function () { setBtnLoading(loadBtn, false); });
  }

  document.getElementById("btnLoadHistory").addEventListener("click", loadHistory);

  var clearBtn = document.getElementById("btnClearHistory");
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      if (!confirm("Clear all taken history? This cannot be undone.")) return;
      setBtnLoading(clearBtn, true);
      apiFetch(API.takenHistory, { method: "DELETE" })
        .then(function () {
          loadHistory();
          loadStreak();
        })
        .catch(function (e) { setError(e.message || "Failed to clear history."); })
        .finally(function () { setBtnLoading(clearBtn, false); });
    });
  }

  loadStreak();
  loadHistory();
})();
