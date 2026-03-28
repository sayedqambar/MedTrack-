(function () {
  if (!getToken()) {
    redirectToLogin();
    return;
  }

  var authStatus = document.getElementById("authStatus");
  if (authStatus) authStatus.textContent = "Signed in: " + decodeJwtUsername(getToken());

  document.getElementById("btnLogout").addEventListener("click", function () {
    clearToken();
    redirectToLogin();
  });

  document.getElementById("btnRefresh").addEventListener("click", refreshMedicines);

  var lastPlayedDueKey = "";
  var alarmIntervalId = null;
  var alarmAudioContext = null;

  function playAlarmBeep(ctx, startTime, duration, frequency) {
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency || 800;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.25, startTime);
    gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  function playAlarmSound() {
    try {
      var ctx = alarmAudioContext || (alarmAudioContext = new (window.AudioContext || window.webkitAudioContext)());
      if (ctx.state === "suspended") ctx.resume();
      var t = ctx.currentTime;
      for (var group = 0; group < 3; group++) {
        playAlarmBeep(ctx, t, 0.2, 880);
        playAlarmBeep(ctx, t + 0.35, 0.2, 880);
        playAlarmBeep(ctx, t + 0.7, 0.2, 880);
        t += 1.2;
      }
    } catch (e) { console.warn("Alarm sound failed", e); }
  }

  function showAlarmModal(dueAt, medicines) {
    var overlay = document.getElementById("alarmOverlay");
    var listEl = document.getElementById("alarmList");
    if (!overlay || !listEl) return;
    listEl.innerHTML = "";
    medicines.forEach(function (m) {
      var li = document.createElement("li");
      li.textContent = (m.name || "Medicine") + " — " + (m.dosage != null ? m.dosage : "") + " " + (m.dosageUnit || "") + " (" + (m.frequency || "") + ")";
      listEl.appendChild(li);
    });
    overlay.hidden = false;
    overlay.style.display = "flex";
    document.getElementById("alarmStopBtn").focus();
  }

  function hideAlarmModal() {
    var overlay = document.getElementById("alarmOverlay");
    if (overlay) {
      overlay.hidden = true;
      overlay.style.display = "none";
    }
  }

  document.getElementById("alarmStopBtn").addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();
    hideAlarmModal();
  });

  document.getElementById("alarmOverlay").addEventListener("click", function (e) {
    if (e.target === this) hideAlarmModal();
  });

  function checkDueNow() {
    apiFetch(API.remindersDueNow, { method: "GET" })
      .then(function (data) {
        var medicines = data.medicines || [];
        if (medicines.length === 0) return;
        var dueAt = data.dueAt || "";
        var key = dueAt + "-" + medicines.map(function (m) { return m.medicineId; }).sort().join(",");
        if (key === lastPlayedDueKey) return;
        lastPlayedDueKey = key;
        playAlarmSound();
        showAlarmModal(dueAt, medicines);
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("MedTrack – Medicine reminder", {
              body: "Time to take: " + medicines.map(function (m) { return m.name; }).join(", ")
            });
          } catch (e) {}
        }
      })
      .catch(function () {});
  }

  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
  checkDueNow();
  alarmIntervalId = setInterval(checkDueNow, 30000);

  document.getElementById("medicineForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.target;
    var msgEl = document.getElementById("medicineMsg");
    setMsg(msgEl, "Saving...");
    var fd = new FormData(form);
    var reminderTimes = parseTimes(fd.get("reminderTimes") || "");
    var payload = {
      name: fd.get("name"),
      dosage: Number(fd.get("dosage")),
      dosageUnit: fd.get("dosageUnit"),
      frequency: fd.get("frequency"),
      startDate: fd.get("startDate"),
      endDate: fd.get("endDate") || null,
      reminderTimes: reminderTimes,
      safeDosageMin: fd.get("safeDosageMin") ? Number(fd.get("safeDosageMin")) : null,
      safeDosageMax: fd.get("safeDosageMax") ? Number(fd.get("safeDosageMax")) : null,
      sideEffects: fd.get("sideEffects") || null,
    };
    apiFetch(API.medicines, { method: "POST", body: JSON.stringify(payload) })
      .then(function () {
        setMsg(msgEl, "Medicine saved.", "ok");
        form.reset();
        refreshMedicines();
      })
      .catch(function (err) {
        setMsg(msgEl, err.message, "err");
      });
  });

  function renderMedicines(items) {
    var tb = document.getElementById("medicineTableBody");
    tb.innerHTML = "";
    if (!items || items.length === 0) {
      tb.innerHTML = "<tr><td colspan=\"6\" class=\"muted\">No medicines yet.</td></tr>";
      return;
    }
    items.forEach(function (m) {
      var times = (m.reminderTimes || []).join(", ");
      var risk = m.isHighRisk
        ? "<span class=\"tag tag--risk\">HIGH RISK</span>"
        : "<span class=\"tag tag--safe\">SAFE</span>";
      var warn = m.warningMessage ? m.warningMessage : "";
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + escapeHtml(m.name || "") + "</strong><div class=\"muted\">" + escapeHtml(m.frequency || "") + "</div></td>" +
        "<td>" + escapeHtml(String(m.dosage != null ? m.dosage : "")) + " " + escapeHtml(m.dosageUnit || "") + "</td>" +
        "<td>" + escapeHtml(times) + "</td>" +
        "<td>" + risk + "</td>" +
        "<td class=\"muted\">" + escapeHtml(warn) + "</td>" +
        "<td><button class=\"smallBtn\" data-del=\"" + m.medicineId + "\">Delete</button></td>";
      tb.appendChild(tr);
    });
    tb.querySelectorAll("button[data-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del");
        if (!confirm("Delete this medicine?")) return;
        apiFetch(API.medicines + "/" + id, { method: "DELETE" })
          .then(refreshMedicines)
          .catch(function (e) { alert(e.message); });
      });
    });
  }

  function refreshMedicines() {
    var msgEl = document.getElementById("medicineMsg");
    setMsg(msgEl, "Loading medicines...");
    apiFetch(API.medicines, { method: "GET" })
      .then(function (items) {
        renderMedicines(items);
        setMsg(msgEl, "Medicines loaded.", "ok");
      })
      .catch(function (e) {
        setMsg(msgEl, e.message, "err");
        if (e.message && e.message.indexOf("401") !== -1) redirectToLogin();
      });
  }

  refreshMedicines();
})();
